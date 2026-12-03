import { createHash } from "node:crypto";
import { CAPABILITIES, hasCapability } from "../core/auth/capabilities.js";

const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const sorted = (values = []) => [...values].sort();
export const attemptsFor = (item) =>
  (item.timeline || [])
    .filter((event) => event.assignmentAttempt)
    .map((event) => structuredClone(event.assignmentAttempt));

export function sameEligibilityOutcome(previous, current) {
  if (
    !Array.isArray(previous?.evaluated) ||
    previous.evaluated.some(
      (entry) =>
        typeof entry.candidateId !== "string" ||
        typeof entry.eligible !== "boolean" ||
        !Array.isArray(entry.exclusions),
    )
  )
    return null;
  const normalize = (explanation) =>
    explanation.evaluated
      .filter((entry) => !entry.exclusions.includes("Área incompatible"))
      .map(({ candidateId, eligible, exclusions }) => ({
        candidateId,
        eligible,
        exclusions: sorted(exclusions),
      }))
      .sort((a, b) => a.candidateId.localeCompare(b.candidateId));
  return hash(normalize(previous)) === hash(normalize(current));
}

// Eligibility changes, not client assertions, permit another calculation.
// Load is deliberately excluded: it ranks eligible candidates, not eligibility.
export function eligibilityFingerprint(state, item, area) {
  return hash({
    area,
    service: item.service,
    serviceVersion: item.serviceVersion,
    specialties: sorted(item.specialtyIds),
    region: item.region,
    law: item.law || null,
    continuity: item.continuationAssigneeId || null,
    professionals: state.professionals
      .filter((p) => p.area === area)
      .map((p) => ({
        id: p.id,
        area: p.area,
        available: p.available,
        specialties: sorted(p.specialties),
        coverages: sorted(p.coverages),
        laws: area === "VICTIMAS" ? sorted(p.laws) : [],
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  });
}

export function preservePreviousExplanation(item, at, actor) {
  const attempts = attemptsFor(item);
  if (
    !item.assignment ||
    (attempts.length &&
      hash(attempts.at(-1).explanation) === hash(item.assignment))
  )
    return;
  item.timeline.push({
    at,
    from: item.status,
    to: item.status,
    actor,
    type: "EXPLICACION_REPARTO_CONSERVADA",
    message: "Explicación anterior conservada; no constituye un nuevo cálculo",
    assignmentAttempt: {
      id: `INTENTO-${item.id}-${attempts.length + 1}`,
      kind: "HISTORICO_CONSERVADO",
      actor: null,
      at: item.assignment.createdAt || null,
      eligibilityHash: null,
      explanation: structuredClone(item.assignment),
    },
  });
}

export function recordAssignmentAttempt(
  state,
  item,
  area,
  at,
  {
    actor = "motor-reparto",
    kind = "INICIAL",
    reason = null,
    supportReference = null,
  } = {},
) {
  const attemptId = `INTENTO-${item.id}-${attemptsFor(item).length + 1}`;
  item.assignment.attemptId = attemptId;
  const attempt = {
    id: attemptId,
    kind,
    actor,
    at,
    reason,
    supportReference,
    eligibilityHash: eligibilityFingerprint(state, item, area),
    input: {
      area,
      service: item.service,
      serviceVersion: item.serviceVersion,
      specialtyIds: structuredClone(item.specialtyIds),
      region: item.region,
      law: item.law || null,
      continuationAssigneeId: item.continuationAssigneeId || null,
    },
    explanation: structuredClone(item.assignment),
  };
  // The new transition is persisted in APP_TRANSICION, protected by its
  // immutable-history trigger. Never overwrite a previous transition.
  Object.assign(item.timeline.at(-1), {
    type: "INTENTO_REPARTO",
    assignmentAttempt: attempt,
  });
  state.audit.push({
    type: "REPARTO_EVALUADO",
    at,
    actor,
    area,
    itemId: item.id,
    attemptId: attempt.id,
    result: item.assignment.selectedId ? "ASIGNADA" : "SIN_CANDIDATO",
    policyVersion: item.assignment.policyVersion,
  });
}

export function initialCandidateQueue(request, item, auth) {
  if (item.status !== "PENDIENTE_EXCEPCION") return null;
  const initial =
    !item.assigneeId &&
    !(item.timeline || []).some((event) => event.to === "ASIGNADA");
  const context = {
    area: request.area,
    region: item.region,
    ownerUserId: request.ownerUserId,
    assigneeId: item.assigneeId,
  };
  return {
    id: `SIN-CANDIDATO:${request.area}:${item.id}`,
    area: request.area,
    requestId: request.id,
    itemId: item.id,
    type: initial
      ? "FALTA_CANDIDATO_INICIAL"
      : "REQUIERE_REVISION_REASIGNACION",
    reason:
      item.exception?.reason ||
      item.assignment?.selectedReason ||
      "Explicación histórica no disponible",
    exclusions: structuredClone(item.assignment?.evaluated || []),
    attempts: attemptsFor(item),
    responsible: null,
    responsibilityStatus: "PENDIENTE_DEFINICION",
    decisionCode:
      request.area === "INVESTIGACION"
        ? "DEC-REINTENTO-INICIAL-INV"
        : "DEC-REINTENTO-INICIAL-VIC",
    manualExceptionDecisionCode: "DEC-ASG-EXC",
    reassignmentDecisionCode: "DEC-RACI-OPERACIONES",
    canRetry:
      initial &&
      request.area === "INVESTIGACION" &&
      hasCapability(auth, CAPABILITIES.REINTENTAR_REPARTO_EXCEPCION, context) &&
      hasCapability(auth, CAPABILITIES.CONSULTAR_SOLICITUDES, context),
    manualExceptionEnabled: false,
    reassignmentEnabled: false,
  };
}
