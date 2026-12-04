import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { AppError } from "../../../shared/errors.js";
import {
  addTermDays,
  institutionalDate,
  operationalPolicy,
  validDate,
} from "../calendars/terms.js";
import { DEMO_CALENDAR } from "../policies/provisional.js";
import defaults from "./policy.default.json" with { type: "json" };

export function loadMissionPolicy(filename) {
  const policy = filename
    ? JSON.parse(readFileSync(filename, "utf8"))
    : structuredClone(defaults);
  const areas = ["INVESTIGACION", "VICTIMAS"];
  const terms = policy.terms || {};
  const numbering = policy.numbering || {};
  const entriesValid = (entries) =>
    Array.isArray(entries) &&
    entries.length > 0 &&
    entries.every(
      (entry) =>
        typeof entry.id === "string" &&
        /^[A-Z0-9_]{1,60}$/.test(entry.id) &&
        typeof entry.label === "string" &&
        entry.label.trim(),
    ) &&
    new Set(entries.map((entry) => entry.id)).size === entries.length;
  if (
    typeof policy.version !== "string" ||
    !policy.version.trim() ||
    !["PROVISIONAL", "APROBADA"].includes(policy.status) ||
    !operationalPolicy({ ...policy, operationalEnabled: true }) ||
    !validDate(policy.validFrom) ||
    (policy.validTo &&
      (!validDate(policy.validTo) || policy.validTo <= policy.validFrom)) ||
    !entriesValid(policy.matters) ||
    !entriesValid(policy.lines) ||
    !entriesValid(policy.causes) ||
    policy.matters.some(
      (matter) => !["SPOA", "RADICADO"].includes(matter.identifier),
    ) ||
    policy.lines.some(
      (line) =>
        !areas.includes(line.profile) ||
        !Array.isArray(line.matters) ||
        !line.matters.length ||
        line.matters.some(
          (id) => !policy.matters.some((matter) => matter.id === id),
        ),
    ) ||
    !["INTERNA", "SGDEA"].includes(numbering.source) ||
    !/^[A-Z]{0,10}$/.test(numbering.prefix) ||
    !["", " ", "-"].includes(numbering.separator) ||
    !Number.isInteger(numbering.digits) ||
    numbering.digits < 4 ||
    numbering.digits > 9 ||
    !["PENDIENTE", "CONSTANCIA_EXTERNA", "REVISION_AUTORIZADA"].includes(
      policy.victimsQuality,
    ) ||
    (policy.victimsQuality === "REVISION_AUTORIZADA" &&
      policy.status !== "APROBADA") ||
    !Array.isArray(policy.reviewerFallbackRegions) ||
    (policy.status === "APROBADA" && policy.reviewerFallbackRegions.length) ||
    !Array.isArray(policy.fieldSpecialties) ||
    (policy.fieldwork !== undefined &&
      !["PENDIENTE", "CONSTANCIAS"].includes(policy.fieldwork)) ||
    (policy.operationalTiming !== undefined &&
      typeof policy.operationalTiming !== "boolean") ||
    (policy.operationalTiming && terms.dayType !== "HABILES") ||
    (policy.regionalExtensionRecord !== undefined &&
      typeof policy.regionalExtensionRecord !== "boolean") ||
    (policy.victimIntakeTerritories !== undefined &&
      (!Array.isArray(policy.victimIntakeTerritories) ||
        policy.victimIntakeTerritories.some(
          (entry) => !/^[A-Z0-9_]+$/.test(entry),
        ))) ||
    !["CALENDARIO", "HABILES"].includes(terms.dayType) ||
    !["assignment", "documents", "adjustment", "field", "expert"].every(
      (key) =>
        Number.isSafeInteger(terms[key]) &&
        terms[key] >= 1 &&
        terms[key] <= 365,
    ) ||
    typeof terms.allowLateResponses !== "boolean" ||
    typeof policy.requireSgdeaForAssignment !== "boolean"
  )
    throw new Error(
      "Revise vigencia, clasificación, numeración, permisos y términos de la política AAJ-PXX",
    );
  const calendar = policy.calendar || DEMO_CALENDAR;
  addTermDays(policy.validFrom, 1, terms.dayType, calendar);
  return { ...policy, calendar, operationalEnabled: true };
}

export function missionPolicyAt(policy, at) {
  const date = institutionalDate(at);
  return policy &&
    date >= policy.validFrom &&
    (!policy.validTo || date < policy.validTo)
    ? policy
    : null;
}

export function missionError(status, code, message) {
  return new AppError(status, code, message);
}

export function classifyMission(policy, payload) {
  const { line, matter, program, stage } = payload?.mission || {};
  const lineEntry = policy.lines.find((entry) => entry.id === line);
  const matterEntry = policy.matters.find((entry) => entry.id === matter);
  const identifier = payload.externalId ?? payload.spoa;
  if (!lineEntry?.matters.includes(matter) || !matterEntry)
    throw missionError(
      400,
      "MISSION_CLASSIFICATION",
      "Seleccione una línea y materia compatibles",
    );
  for (const value of [program, stage])
    if (typeof value !== "string" || !value.trim() || value.length > 160)
      throw missionError(
        400,
        "MISSION_CLASSIFICATION",
        "Indique el área o programa y la etapa procesal (máximo 160 caracteres)",
      );
  if (
    typeof identifier !== "string" ||
    !identifier.trim() ||
    identifier.length > 120 ||
    (matterEntry.identifier === "SPOA" && !/^\d{21}$/.test(identifier))
  )
    throw missionError(
      400,
      "MISSION_IDENTIFIER",
      matterEntry.identifier === "SPOA"
        ? "El SPOA debe tener 21 dígitos, sin puntos ni espacios"
        : "Ingrese el radicado judicial como texto",
    );
  if (
    typeof payload.submissionId !== "string" ||
    !payload.submissionId.trim() ||
    payload.submissionId.length > 100
  )
    throw missionError(
      400,
      "MISSION_SUBMISSION",
      "Falta el identificador de envío de la misión",
    );
  return {
    line,
    lineLabel: lineEntry.label,
    matter,
    matterLabel: matterEntry.label,
    program: program.trim(),
    stage: stage.trim(),
    identifierType: matterEntry.identifier === "SPOA" ? "SPOA" : "OTRO",
    profile: lineEntry.profile,
  };
}

export function prepareMission(policy, payload, area, at) {
  if (!policy && !payload.mission) return null;
  const active = missionPolicyAt(policy, at);
  if (!active)
    throw missionError(
      409,
      "MISSION_POLICY_INACTIVE",
      "El régimen AAJ-PXX no está habilitado o vigente para nuevas misiones",
    );
  const classification = classifyMission(active, payload);
  if (classification.profile !== area)
    throw missionError(
      400,
      "MISSION_PROFILE_MISMATCH",
      "El servicio debe corresponder a la línea seleccionada",
    );
  return {
    // Oracle también conserva esta clave interna en CONSECUTIVO (30 caracteres).
    id: `SOL-AAJ-${randomBytes(12).toString("base64url")}`,
    mission: classification,
    missionPolicy: active,
  };
}

export function missionDeadline(policy, at, term) {
  return addTermDays(
    institutionalDate(at),
    policy.terms[term],
    policy.terms.dayType,
    policy.calendar,
  );
}

export function assignMissionNumber(state, request, payload, at) {
  const policy = request.missionPolicy;
  const { source, prefix, separator, digits } = policy.numbering;
  const year = institutionalDate(at).slice(0, 4);
  const reference = payload.radiationReference;
  if (
    reference !== undefined &&
    (typeof reference !== "string" || reference.length > 200)
  )
    throw missionError(
      400,
      "SGDEA_REFERENCE_INVALID",
      "La referencia de radicación admite hasta 200 caracteres",
    );
  if (request.missionNumber) return;
  if (source === "SGDEA" || policy.requireSgdeaForAssignment) {
    if (!reference?.trim())
      throw missionError(
        400,
        "SGDEA_REFERENCE_REQUIRED",
        "Registre la referencia de radicación SGDEA",
      );
  }
  let canonical;
  if (source === "SGDEA") {
    canonical = payload.officialNumber;
    if (
      typeof canonical !== "string" ||
      !new RegExp(`^\\d{4}-\\d{${digits}}$`).test(canonical)
    )
      throw missionError(
        400,
        "MISSION_NUMBER_FORMAT",
        "El número SGDEA debe tener año y consecutivo en el formato configurado",
      );
  } else {
    state.counters.missionsByYear ||= {};
    const existing = state.requests
      .map((entry) => entry.missionNumber?.canonical)
      .filter((entry) => entry?.startsWith(`${year}-`))
      .map((entry) => Number(entry.slice(5)));
    const sequence =
      Math.max(state.counters.missionsByYear[year] || 0, ...existing) + 1;
    if (String(sequence).length > digits)
      throw missionError(
        409,
        "MISSION_SEQUENCE_EXHAUSTED",
        "La serie anual alcanzó el máximo configurado",
      );
    state.counters.missionsByYear[year] = sequence;
    canonical = `${year}-${String(sequence).padStart(digits, "0")}`;
  }
  if (
    state.requests.some((entry) => entry.missionNumber?.canonical === canonical)
  )
    throw missionError(
      409,
      "MISSION_NUMBER_TAKEN",
      "El número de misión ya se encuentra registrado",
    );
  request.missionNumber = {
    canonical,
    display: prefix ? `${prefix}${separator}${canonical}` : canonical,
    source,
    policyVersion: policy.version,
    at,
    radiationReference: reference?.trim() || null,
  };
}
