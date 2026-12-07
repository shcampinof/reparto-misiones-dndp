import { createHash } from "node:crypto";
import { CAPABILITIES, hasCapability } from "../auth/capabilities.js";
import { institutionalDate } from "../calendars/terms.js";
import { enqueueNotice } from "../notifications/outbox.js";
import {
  actOnFieldwork,
  closePendingExtension,
  fieldworkActions,
  fieldworkAvailable,
} from "./fieldwork.js";
import {
  assignMissionNumber,
  missionDeadline,
  missionError,
} from "./policy.js";

const reviewStates = {
  verificar: ["PENDIENTE_VERIFICACION"],
  "devolver-informe": ["INFORME_ENTREGADO"],
  "verificar-informe": ["INFORME_ENTREGADO"],
};
const executorStates = {
  iniciar: ["ASIGNADA"],
  avance: ["EN_EJECUCION"],
  "requerir-documentos": ["ASIGNADA", "EN_EJECUCION"],
  "resolver-documentos": ["EN_SUBSANACION"],
  "entregar-informe": ["EN_EJECUCION", "INFORME_EN_AJUSTE"],
  remitir: ["APROBADO_PENDIENTE_ENVIO"],
  archivar: ["REMITIDA_PENDIENTE_ARCHIVO"],
};
const ownerStates = { "responder-documentos": ["EN_SUBSANACION"] };
const actionStates = {
  ...reviewStates,
  ...executorStates,
  ...ownerStates,
  ...Object.fromEntries(
    Object.entries(fieldworkActions).map(([action, { states }]) => [
      action,
      states,
    ]),
  ),
};

function context(request, item) {
  return {
    area: request.area,
    region: item.region,
    ownerUserId: request.ownerUserId,
    assigneeId: item.assigneeId,
  };
}

function isParty(auth, request, item) {
  return (
    (auth.sub === request.ownerUserId ||
      Boolean(auth.executorId && auth.executorId === item.assigneeId)) &&
    hasCapability(
      auth,
      CAPABILITIES.CONSULTAR_SOLICITUDES,
      context(request, item),
    )
  );
}

function canReview(auth, request, item) {
  const capability =
    request.area === "VICTIMAS"
      ? CAPABILITIES.AVALAR_SOLICITUD_VICTIMAS
      : CAPABILITIES.APROBAR_INFORME_INVESTIGACION;
  const regional = auth.region
    ? auth.region === item.region
    : request.missionPolicy.reviewerFallbackRegions.includes(item.region);
  return regional && hasCapability(auth, capability, context(request, item));
}

function authorized(auth, request, item, action) {
  const role = fieldworkActions[action]?.role;
  if (Object.hasOwn(reviewStates, action) || role === "reviewer")
    return canReview(auth, request, item);
  if (Object.hasOwn(ownerStates, action) || role === "owner")
    return auth.sub === request.ownerUserId && isParty(auth, request, item);
  const capability =
    request.area === "VICTIMAS"
      ? CAPABILITIES.EJECUTAR_ITEM_VICTIMAS
      : CAPABILITIES.EJECUTAR_ITEM_INVESTIGACION;
  return (
    Boolean(auth.executorId && auth.executorId === item.assigneeId) &&
    hasCapability(auth, capability, context(request, item))
  );
}

export function canReadMissionItem(auth, request, item) {
  return (
    !request.missionPolicy ||
    isParty(auth, request, item) ||
    canReview(auth, request, item)
  );
}

export function canReadReleasedMissionProduct(auth, request, item, product) {
  return (
    !request.missionPolicy ||
    auth.sub !== request.ownerUserId ||
    Boolean(auth.executorId && auth.executorId === item.assigneeId) ||
    Boolean(product && item.dispatch?.productId === product.id)
  );
}

export function canReadReservedMissionReport(auth, request, item, product) {
  return (
    request.missionPolicy?.victimsQuality === "REVISION_AUTORIZADA" &&
    request.missionPolicy.status === "APROBADA" &&
    Boolean(request.missionPolicy.approvalEvidence) &&
    item.status === "INFORME_ENTREGADO" &&
    item.products?.at(-1)?.id === product?.id &&
    Boolean(product) &&
    canReview(auth, request, item)
  );
}

function requirementStatus(item) {
  const events = item.subsanationEvents || [];
  const current = events.findLast((event) => event.kind === "REQUERIDA");
  if (!current) return null;
  const response = events.findLast(
    (event) => event.cycle === current.cycle && event.kind === "RESPUESTA",
  );
  const decision = events.findLast(
    (event) => event.cycle === current.cycle && event.kind === "DECISION",
  );
  return {
    current,
    response,
    decision,
    pendingResponse: Boolean(response && response.id !== decision?.responseId),
  };
}

export function projectMissionItem(target, request, item, auth, at) {
  const policy = request.missionPolicy;
  const party = isParty(auth, request, item);
  const reviewer = canReview(auth, request, item);
  const requirement = requirementStatus(item);
  const pastDeadline =
    requirement && institutionalDate(at) > requirement.current.dueDate;
  const canRespond =
    requirement &&
    !requirement.pendingResponse &&
    (!pastDeadline || policy.terms.allowLateResponses);
  const visible = (action) => {
    if (Object.hasOwn(fieldworkActions, action))
      return fieldworkAvailable(request, item, action, at);
    if (action === "responder-documentos") return canRespond;
    if (action === "resolver-documentos")
      return requirement?.pendingResponse || pastDeadline;
    if (Object.hasOwn(reviewStates, action) && action !== "verificar")
      return (
        request.area !== "VICTIMAS" || policy.victimsQuality !== "PENDIENTE"
      );
    return true;
  };
  target.missionActions = Object.keys(actionStates).filter(
    (action) =>
      actionStates[action].includes(item.status) &&
      authorized(auth, request, item, action) &&
      visible(action),
  );
  target.missionPolicyInfo = {
    qualityRequiresExternalEvidence:
      request.area === "VICTIMAS" &&
      policy.victimsQuality === "CONSTANCIA_EXTERNA",
    requiresSgdeaRadication:
      !request.missionNumber &&
      (policy.requireSgdeaForAssignment || policy.numbering.source === "SGDEA"),
    requiresSgdeaNumber:
      policy.numbering.source === "SGDEA" && !request.missionNumber,
    causes: reviewer ? policy.causes : [],
  };
  target.assignmentDueDate = request.assignmentDueDate;
  target.assignmentPriority = request.missionUrgency?.type || null;
  target.assignmentDueAt = request.assignmentDueAt || null;
  if (reviewer && request.missionUrgency)
    target.assignmentPriorityReference = request.missionUrgency.reference;
  target.fieldworkEvents = (item.fieldworkEvents || []).map((entry) => {
    if (party || request.area !== "VICTIMAS" || entry.subject === "CAPACIDAD")
      return entry;
    const { detail, evidence, ...summary } = entry;
    return summary;
  });
  target.maxExtensionDays = item.termSnapshot?.value;
  if (item.dueDate && item.assigneeId) {
    const hearingDate =
      request.caseData?.hearingApplies && request.caseData.hearingDate;
    target.missionTerm = {
      dueDate: item.dueDate,
      dayType: item.termSnapshot.dayType,
      policyVersion: item.termSnapshot.version,
      source: item.termSnapshot.source || "TERMINO_GENERAL",
      standardDueDate: item.termSnapshot.standardDueDate || null,
      hearingConflict:
        !item.firstSubmittedAt &&
        hearingDate >= institutionalDate(at) &&
        hearingDate < item.dueDate
          ? hearingDate
          : null,
    };
  }
  target.requirement = requirement
    ? {
        cycle: requirement.current.cycle,
        dueDate: requirement.current.dueDate,
        overdue: pastDeadline,
        pendingResponse: requirement.pendingResponse,
      }
    : null;
  if (!party && (request.area === "VICTIMAS" || !reviewer))
    delete target.subsanationEvents;
  if (!party && request.area === "VICTIMAS") {
    delete target.executionEvidence;
    target.activities = [];
    target.timeline = target.timeline.map((event) =>
      event.message?.startsWith("Actuación registrada · ")
        ? { ...event, message: "Actuación registrada" }
        : event,
    );
  }
  if (!party && !reviewer) delete target.reportReviews;
  delete target.missionSubmissions;
}

function required(value, label, max = 2000) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw missionError(
      400,
      "MISSION_FIELD_REQUIRED",
      `${label} es obligatorio (máximo ${max} caracteres)`,
    );
  return value.trim();
}

function executorRecipient(state, item) {
  return state.users.find((user) =>
    user.accounts?.some((account) => account.executorId === item.assigneeId),
  )?.id;
}

export function createMissionWorkflow({
  repository,
  clock,
  findItem,
  present,
  transition,
  assign,
  submitReport,
  addProgress,
  fileDelivery,
}) {
  function verify({ state, request, item, payload, auth, at }) {
    if (payload.confirmed !== true)
      throw missionError(
        400,
        "MISSION_CHECK_REQUIRED",
        "Confirme línea, servicio, territorio y condiciones del reparto",
      );
    assignMissionNumber(state, request, payload, at);
    const version = item.submissionVersion || request.versions.at(-1).version;
    item.intakeVerification = {
      at,
      actor: auth.sub,
      version,
      number: request.missionNumber.canonical,
    };
    if (request.area === "VICTIMAS") {
      item.approvedSubmissionVersion = version;
      item.completeSubmissionAt = at;
    }
    transition(
      item,
      "VERIFICADA_REPARTO",
      auth.sub,
      "Verificación regional registrada. Se confirma el reparto por criterios de elegibilidad",
      at,
    );
    assign(state, request, item, at);
    if (item.assigneeId)
      enqueueNotice(
        state,
        request,
        item,
        "MISION_ASIGNADA_OSNDP",
        request.ownerUserId,
        at,
      );
  }

  function requireDocuments({ state, request, item, payload, auth, at }) {
    if (item.executionOutcome === "INVIABLE")
      throw missionError(
        409,
        "MISSION_NOT_VIABLE",
        "El ítem debe continuar a informe con constancia",
      );
    const events = (item.subsanationEvents ||= []);
    const cycle = (requirementStatus(item)?.current.cycle || 0) + 1;
    events.push({
      kind: "REQUERIDA",
      cycle,
      at,
      actor: auth.sub,
      detail: required(
        payload.detail,
        "Detalle de información o documentos requeridos",
      ),
      communication: payload.communication
        ? required(payload.communication, "Referencia de comunicación", 200)
        : null,
      dueDate: missionDeadline(request.missionPolicy, at, "documents"),
      policyVersion: request.missionPolicy.version,
    });
    transition(
      item,
      "EN_SUBSANACION",
      auth.sub,
      "Documentos o aclaraciones requeridos al solicitante",
      at,
    );
    enqueueNotice(
      state,
      request,
      item,
      `DOCUMENTOS_REQUERIDOS_${cycle}`,
      request.ownerUserId,
      at,
    );
  }

  function respond({ state, request, item, payload, auth, at }) {
    const { current, pendingResponse } = requirementStatus(item);
    if (current.cycle !== payload.cycle || pendingResponse)
      throw missionError(
        409,
        "SUBSANATION_CHANGED",
        "El requerimiento cambió o ya tiene respuesta pendiente de verificación",
      );
    if (
      institutionalDate(at) > current.dueDate &&
      !request.missionPolicy.terms.allowLateResponses
    )
      throw missionError(
        409,
        "SUBSANATION_OVERDUE",
        "Venció el plazo de respuesta. El ejecutor debe registrar la viabilidad",
      );
    const attachment = payload.file
      ? fileDelivery({ deliveryMode: "PDF", file: payload.file })
      : null;
    if (payload.detail || payload.reference || attachment) {
      item.subsanationEvents.push({
        kind: "RESPUESTA",
        id: payload.submissionId,
        cycle: current.cycle,
        at,
        actor: auth.sub,
        detail: payload.detail ? required(payload.detail, "Aclaración") : null,
        reference: payload.reference
          ? required(payload.reference, "Referencia documental", 200)
          : null,
        attachment: attachment?.attachment || null,
      });
    } else
      throw missionError(
        400,
        "SUBSANATION_EMPTY",
        "Aporte una aclaración, referencia documental o PDF",
      );
    transition(
      item,
      "EN_SUBSANACION",
      auth.sub,
      "Respuesta recibida. El ejecutor debe verificar su suficiencia",
      at,
    );
    enqueueNotice(
      state,
      request,
      item,
      `DOCUMENTOS_RESPONDIDOS_${current.cycle}_${item.subsanationEvents.length}`,
      executorRecipient(state, item),
      at,
    );
  }

  function resolveDocuments({ state, request, item, payload, auth, at }) {
    const { current, response, pendingResponse } = requirementStatus(item);
    if (
      current.cycle !== payload.cycle ||
      (response?.id || null) !== (payload.responseId || null)
    )
      throw missionError(
        409,
        "SUBSANATION_CHANGED",
        "Revise la última respuesta antes de resolver el requerimiento",
      );
    const { decision } = payload;
    const outcome = {
      CONTINUAR_TOTAL: "COMPLETA",
      CONTINUAR_PARCIAL: "PARCIAL",
      NO_VIABLE: "INVIABLE",
    };
    const evaluatesResponse = ["SUFICIENTE", "INSUFICIENTE"].includes(decision);
    if (
      evaluatesResponse
        ? !pendingResponse
        : !Object.hasOwn(outcome, decision) ||
          institutionalDate(at) <= current.dueDate
    )
      throw missionError(
        409,
        "SUBSANATION_DECISION_NOT_AVAILABLE",
        "Evalúe la respuesta presentada o registre viabilidad una vez vencido el término",
      );
    item.subsanationEvents.push({
      kind: "DECISION",
      cycle: current.cycle,
      at,
      actor: auth.sub,
      responseId: response?.id || null,
      decision,
      detail: required(payload.detail, "Fundamento de la decisión"),
    });
    if (Object.hasOwn(outcome, decision))
      item.executionOutcome = outcome[decision];
    transition(
      item,
      decision === "INSUFICIENTE" ? "EN_SUBSANACION" : "EN_EJECUCION",
      auth.sub,
      decision === "INSUFICIENTE"
        ? "La respuesta requiere completar información"
        : "Requerimiento resuelto y decisión de ejecución registrada",
      at,
    );
    enqueueNotice(
      state,
      request,
      item,
      `SUBSANACION_RESUELTA_${current.cycle}_${item.subsanationEvents.length}`,
      request.ownerUserId,
      at,
    );
  }

  function review({ state, request, item, payload, auth, at, action }) {
    if (
      request.area === "VICTIMAS" &&
      request.missionPolicy.victimsQuality === "PENDIENTE"
    )
      throw missionError(
        409,
        "MISSION_QUALITY_POLICY_PENDING",
        "Está pendiente la modalidad de verificación del informe pericial",
      );
    const product = item.products.at(-1);
    if (!product || product.id !== payload.productId)
      throw missionError(
        409,
        "MISSION_REPORT_CHANGED",
        "Seleccione la versión vigente del informe",
      );
    const evidence = required(
      payload.evidence,
      "Constancia de verificación",
      200,
    );
    if (action === "devolver-informe") {
      const cause = request.missionPolicy.causes.find(
        (entry) => entry.id === payload.cause,
      );
      if (!cause)
        throw missionError(
          400,
          "MISSION_RETURN_CAUSE",
          "Seleccione una causal del catálogo vigente para la misión",
        );
      item.reportReviews ||= [];
      item.reportReviews.push({
        decision: "DEVUELTO",
        productId: product.id,
        cause,
        evidence,
        detail: required(payload.detail, "Indique qué debe ajustar el autor"),
        at,
        actor: auth.sub,
        dueDate: missionDeadline(request.missionPolicy, at, "adjustment"),
        policyVersion: request.missionPolicy.version,
      });
      product.status = "DEVUELTO";
      transition(
        item,
        "INFORME_EN_AJUSTE",
        auth.sub,
        "Informe devuelto para ajustes; se conserva la versión revisada",
        at,
      );
      enqueueNotice(
        state,
        request,
        item,
        `INFORME_DEVUELTO_V${product.version}`,
        executorRecipient(state, item),
        at,
      );
      return;
    }
    if (payload.confirmed !== true)
      throw missionError(
        400,
        "MISSION_QUALITY_REQUIRED",
        "Confirme la verificación de esta versión del informe",
      );
    item.reportReviews ||= [];
    item.reportReviews.push({
      decision: "VERIFICADO",
      productId: product.id,
      evidence,
      at,
      actor: auth.sub,
    });
    item.verification = {
      productId: product.id,
      reference: evidence,
      confirmedAt: at,
      confirmedBy: auth.sub,
    };
    product.status = "APROBADO";
    transition(
      item,
      "APROBADO_PENDIENTE_ENVIO",
      auth.sub,
      "Informe verificado; pendiente de remisión oficial al OSNDP",
      at,
    );
    enqueueNotice(
      state,
      request,
      item,
      `INFORME_VERIFICADO_V${product.version}`,
      executorRecipient(state, item),
      at,
    );
  }

  const operations = {
    verificar: verify,
    iniciar: ({ item, auth, at }) =>
      transition(
        item,
        "EN_EJECUCION",
        auth.sub,
        "El ejecutor analizó el encargo e inició la ejecución",
        at,
      ),
    avance: ({ item, auth, at, payload }) => {
      if (item.executionOutcome === "INVIABLE")
        throw missionError(
          409,
          "MISSION_NOT_VIABLE",
          "Registre el informe con constancia de imposibilidad",
        );
      addProgress(item, payload, auth.sub, at);
    },
    "requerir-documentos": requireDocuments,
    "responder-documentos": respond,
    "resolver-documentos": resolveDocuments,
    "entregar-informe": ({ item, request, auth, at, payload }) => {
      const outcome = item.executionOutcome || payload.outcome || "COMPLETA";
      if (!["COMPLETA", "PARCIAL", "INVIABLE"].includes(outcome))
        throw missionError(
          400,
          "MISSION_REPORT_OUTCOME",
          "Seleccione el resultado del encargo",
        );
      item.executionOutcome = outcome;
      if (outcome !== "COMPLETA")
        item.executionEvidence = required(
          payload.outcomeDetail,
          "Gestiones, labores pendientes y motivo",
        );
      item.firstSubmittedAt ||= at;
      const review =
        item.status === "INFORME_EN_AJUSTE" ? item.reportReviews.at(-1) : null;
      if (review && review.productId !== payload.previousProductId)
        throw missionError(
          409,
          "MISSION_REPORT_CHANGED",
          "La corrección debe referirse al informe que se devolvió",
        );
      submitReport(request, item, payload, auth, at);
      closePendingExtension(item, auth, at);
      if (review) {
        item.reportReviews.push({
          decision: "AJUSTE_ENTREGADO",
          previousProductId: review.productId,
          productId: item.products.at(-1).id,
          at,
          actor: auth.sub,
          dueDate: review.dueDate,
          late: institutionalDate(at) > review.dueDate,
        });
      }
      transition(
        item,
        "INFORME_ENTREGADO",
        auth.sub,
        "Versión del informe enviada a verificación regional",
        at,
      );
    },
    "devolver-informe": review,
    "verificar-informe": review,
    remitir: ({ state, request, item, auth, at, payload }) => {
      item.dispatch = {
        recipientUserId: request.ownerUserId,
        evidence: required(payload.evidence, "Comunicación oficial SGDEA", 200),
        recordedAt: at,
        recordedBy: auth.sub,
        productId: item.verification.productId,
        confirmation: "CONSTANCIA_REGISTRADA",
      };
      transition(
        item,
        "REMITIDA_PENDIENTE_ARCHIVO",
        auth.sub,
        "Constancia de remisión registrada; pendiente de archivo",
        at,
      );
      enqueueNotice(
        state,
        request,
        item,
        "INFORME_REMITIDO",
        request.ownerUserId,
        at,
      );
    },
    archivar: ({ item, auth, at, payload }) => {
      item.archive = {
        reference: required(
          payload.evidence,
          "Expediente y constancia de archivo SGDEA",
          200,
        ),
        at,
        actor: auth.sub,
        confirmation: "CONSTANCIA_REGISTRADA",
      };
      transition(
        item,
        "CERRADA",
        auth.sub,
        "Constancia de conformación del expediente registrada",
        at,
      );
    },
  };

  function act(auth, area, itemId, action, payload) {
    const isFieldwork = Object.hasOwn(fieldworkActions, action);
    if (!isFieldwork && !Object.hasOwn(operations, action))
      throw missionError(
        404,
        "MISSION_ACTION_UNKNOWN",
        "Acción de misión no encontrada",
      );
    return repository.transaction((state) => {
      const { request, item } = findItem(state, itemId, area);
      if (!request.missionPolicy)
        throw missionError(
          409,
          "MISSION_LEGACY",
          "El registro pertenece a un régimen anterior",
        );
      if (!authorized(auth, request, item, action))
        throw missionError(
          403,
          "MISSION_ACTION_FORBIDDEN",
          "La acción está fuera de su alcance",
        );
      const id = required(payload.submissionId, "Identificador de envío", 100);
      const fingerprint = createHash("sha256")
        .update(JSON.stringify({ action, payload }))
        .digest("hex");
      item.missionSubmissions ||= [];
      const prior = item.missionSubmissions.find(
        (entry) => entry.id === id && entry.actor === auth.sub,
      );
      if (prior) {
        if (prior.fingerprint !== fingerprint)
          throw missionError(
            409,
            "MISSION_SUBMISSION_CONFLICT",
            "El envío corresponde a una operación diferente",
          );
        return present(state, request, auth);
      }
      if (!actionStates[action].includes(item.status))
        throw missionError(
          409,
          "MISSION_INVALID_TRANSITION",
          "La etapa actual no permite la acción solicitada",
        );
      const at = clock();
      const context = { state, request, item, at, auth, payload, action };
      if (isFieldwork)
        actOnFieldwork(context, { required, transition, executorRecipient });
      else operations[action](context);
      item.missionSubmissions.push({ id, actor: auth.sub, fingerprint });
      state.audit.push({
        type: `AAJ_${action}`,
        at,
        actor: auth.sub,
        requestId: request.id,
        itemId: item.id,
        policyVersion: request.missionPolicy.version,
      });
      return present(state, request, auth);
    });
  }

  function readResponse(auth, area, itemId, responseId) {
    return repository.transaction((state) => {
      const { request, item } = findItem(state, itemId, area);
      if (!request.missionPolicy || !isParty(auth, request, item))
        throw missionError(
          403,
          "SUBSANATION_DOCUMENT_FORBIDDEN",
          "El adjunto está reservado al titular y al ejecutor asignado",
        );
      const attachment = item.subsanationEvents?.find(
        (event) => event.kind === "RESPUESTA" && event.id === responseId,
      )?.attachment;
      if (!attachment?.contentBase64)
        throw missionError(
          404,
          "SUBSANATION_DOCUMENT_NOT_FOUND",
          "Adjunto no encontrado",
        );
      state.audit.push({
        type: "AAJ_SUBSANACION_DESCARGA",
        at: clock(),
        actor: auth.sub,
        requestId: request.id,
        itemId,
        responseId,
      });
      return { name: attachment.name, contentBase64: attachment.contentBase64 };
    });
  }

  return { act, readResponse };
}
