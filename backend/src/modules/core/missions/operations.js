import { readFileSync } from "node:fs";
import {
  addTermDays,
  institutionalDate,
  subtractTermDays,
  validDate,
} from "../calendars/terms.js";
import { missionDeadline, missionError } from "./policy.js";

export function loadAssignmentNovelties(filename) {
  if (!filename) return { version: null, entries: [] };
  const { version, entries } = JSON.parse(readFileSync(filename, "utf8"));
  if (
    typeof version !== "string" ||
    !version.trim() ||
    !Array.isArray(entries) ||
    entries.some(
      (entry) =>
        typeof entry?.professionalId !== "string" ||
        !entry.professionalId.trim() ||
        typeof entry.reference !== "string" ||
        !entry.reference.trim() ||
        !validDate(entry.startsOn) ||
        (entry.endsOn !== null &&
          (!validDate(entry.endsOn) || entry.endsOn < entry.startsOn)),
    )
  )
    throw new Error(
      "Revise la versión, las fechas, el profesional y el soporte de las novedades AAJ-PXX",
    );
  return { version, entries };
}

export function missionAssignmentTerms(policy, payload, at) {
  const urgency = payload.missionUrgency;
  if (
    !policy.operationalTiming ||
    !urgency ||
    ([undefined, "ORDINARIA"].includes(urgency.type) &&
      !urgency.deadline &&
      !urgency.reference)
  )
    return { assignmentDueDate: missionDeadline(policy, at, "assignment") };
  if (
    !["DERECHOS_HUMANOS", "ORDEN_JUDICIAL"].includes(urgency.type) ||
    typeof urgency.reference !== "string" ||
    !urgency.reference.trim() ||
    urgency.reference.length > 200 ||
    (urgency.deadline &&
      (urgency.type !== "ORDEN_JUDICIAL" || !validDate(urgency.deadline)))
  )
    throw missionError(
      400,
      "MISSION_PRIORITY_EVIDENCE",
      "Indique la causa de atención inmediata, su referencia oficial y, cuando aplique, el vencimiento judicial",
    );
  return {
    assignmentDueDate: institutionalDate(at),
    assignmentDueAt: at,
    missionUrgency: {
      type: urgency.type,
      reference: urgency.reference.trim(),
      deadline: urgency.deadline || null,
    },
  };
}

export function missionExecutionDays(request, item) {
  const policy = request.missionPolicy;
  const field =
    item.specialtyIds.some((id) => policy.fieldSpecialties.includes(id)) ||
    (policy.operationalTiming && request.priority?.type === "UTILIDAD_PUBLICA");
  return policy.terms[field ? "field" : "expert"];
}

export function missionExecutionTerm(request, at, term) {
  const policy = request.missionPolicy;
  const standardDueDate = addTermDays(
    institutionalDate(at),
    term,
    policy.terms.dayType,
    policy.calendar,
  );
  const judicial = request.missionUrgency?.deadline;
  const judicialPrecedence = Boolean(judicial && judicial < standardDueDate);
  return {
    term,
    standardDueDate,
    judicialPrecedence,
    dueDate: judicialPrecedence ? judicial : standardDueDate,
  };
}

export function noveltyExclusions(
  policy,
  schedule,
  candidateId,
  noticeDays,
  date,
  horizon,
) {
  if (!policy.operationalTiming) return [];
  const novelty = schedule.entries.find(
    (entry) =>
      entry.professionalId === candidateId &&
      (!entry.endsOn || date <= entry.endsOn) &&
      (entry.startsOn <= date ||
        (entry.startsOn <= horizon &&
          date >=
            subtractTermDays(
              entry.startsOn,
              noticeDays,
              "HABILES",
              policy.calendar,
            ))),
  );
  if (!novelty) return [];
  return [
    novelty.startsOn <= date
      ? "Novedad administrativa vigente"
      : `Suspensión anticipada de asignaciones por novedad administrativa (${noticeDays} días hábiles)`,
  ];
}
