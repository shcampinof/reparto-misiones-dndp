import {
  addTermDays,
  institutionalDate,
  validDate,
} from "../calendars/terms.js";
import { enqueueNotice } from "../notifications/outbox.js";
import { missionError } from "./policy.js";

const execution = ["EN_EJECUCION"];
const hearingStage = ["REMITIDA_PENDIENTE_ARCHIVO", "CERRADA"];
const travelStages = [...execution, ...hearingStage];

export const fieldworkActions = {
  "solicitar-prorroga": { role: "executor", states: execution },
  "registrar-decision-prorroga": {
    role: "owner",
    states: [...execution, "EN_SUBSANACION"],
  },
  "asentar-decision-prorroga": {
    role: "reviewer",
    states: [...execution, "EN_SUBSANACION"],
  },
  "solicitar-comision": { role: "executor", states: travelStages },
  "verificar-comision": { role: "reviewer", states: travelStages },
  "registrar-citacion": { role: "executor", states: hearingStage },
  "registrar-comparecencia": { role: "executor", states: hearingStage },
  "comunicar-falta-capacidad": {
    role: "reviewer",
    states: ["PENDIENTE_EXCEPCION"],
  },
};

const eventsOf = (item) => item.fieldworkEvents || [];
const latest = (item, subject) =>
  eventsOf(item).findLast((entry) => entry.subject === subject);
const pending = (entry) => entry?.decision === "SOLICITADA";
const awaitsRegionalRecord = (entry) =>
  ["CONCEDIDA_POR_OSNDP", "NEGADA_POR_OSNDP"].includes(entry?.decision);
const usesRegionalRecord = (request) =>
  request.area === "INVESTIGACION" &&
  request.missionPolicy.regionalExtensionRecord === true;

export function fieldworkAvailable(request, item, action, at) {
  if (request.missionPolicy.fieldwork !== "CONSTANCIAS") return false;
  const extension = latest(item, "PRORROGA");
  const travel = latest(item, "COMISION");
  const hearing = latest(item, "AUDIENCIA");
  const hearingOpen = hearing?.decision === "CITADA";
  switch (action) {
    case "solicitar-prorroga":
      return (
        !extension &&
        item.dueDate > institutionalDate(at) &&
        item.executionOutcome !== "INVIABLE"
      );
    case "registrar-decision-prorroga":
      return pending(extension);
    case "asentar-decision-prorroga":
      return usesRegionalRecord(request) && awaitsRegionalRecord(extension);
    case "solicitar-comision":
      return (
        !pending(travel) &&
        (item.status === "EN_EJECUCION"
          ? item.executionOutcome !== "INVIABLE"
          : hearingOpen &&
            hearing.travelRequired &&
            !(
              travel?.hearingId === hearing.id &&
              travel.decision === "VERIFICADA"
            ))
      );
    case "verificar-comision":
      return pending(travel);
    case "registrar-citacion":
      return Boolean(item.dispatch && !hearingOpen);
    case "registrar-comparecencia":
      return (
        hearingOpen &&
        hearing.date <= institutionalDate(at) &&
        (!hearing.travelRequired ||
          (travel?.hearingId === hearing.id &&
            travel.decision === "VERIFICADA"))
      );
    case "comunicar-falta-capacidad":
      return item.exception?.type === "FALTA_CANDIDATO";
    default:
      return false;
  }
}

function append(item, { auth, at, ...data }) {
  const events = (item.fieldworkEvents ||= []);
  events.push({ id: events.length + 1, actor: auth.sub, at, ...data });
}

export function closePendingExtension(item, auth, at) {
  const extension = latest(item, "PRORROGA");
  if (pending(extension) || awaitsRegionalRecord(extension))
    append(item, {
      auth,
      at,
      subject: "PRORROGA",
      decision: "TERMINADA_POR_ENTREGA",
      relatedId: extension.id,
    });
}

function choice(value, options, error) {
  if (!options.includes(value))
    throw missionError(400, "MISSION_FIELDWORK_VALUE", error);
  return value;
}

export function actOnFieldwork(
  { state, request, item, at, auth, payload, action },
  { required, transition, executorRecipient },
) {
  if (!fieldworkAvailable(request, item, action, at))
    throw missionError(
      409,
      "MISSION_FIELDWORK_UNAVAILABLE",
      "La regla vigente o los registros del encargo no permiten esta actuación",
    );
  const evidence = required(
    payload.evidence,
    "Constancia o referencia oficial",
    200,
  );
  const event = { auth, at, evidence };
  const notify = (kind, recipient) =>
    enqueueNotice(state, request, item, kind, recipient, at);

  switch (action) {
    case "solicitar-prorroga": {
      const days = Number(payload.days);
      if (
        !Number.isSafeInteger(days) ||
        days < 1 ||
        days > item.termSnapshot.value
      )
        throw missionError(
          400,
          "MISSION_EXTENSION_DAYS",
          "La solicitud debe estar dentro del término original",
        );
      append(item, {
        ...event,
        subject: "PRORROGA",
        decision: "SOLICITADA",
        days,
        originalDueDate: item.dueDate,
        detail: required(payload.detail, "Justificación"),
      });
      notify("AAJ_PRORROGA_SOLICITADA", request.ownerUserId);
      return;
    }
    case "registrar-decision-prorroga": {
      const extension = latest(item, "PRORROGA");
      const decision = choice(
        payload.decision,
        ["CONCEDIDA", "NEGADA"],
        "Seleccione la decisión comunicada por el OSNDP",
      );
      const detail = required(payload.detail, "Fundamento de la decisión");
      let dueDate = item.dueDate;
      if (decision === "CONCEDIDA") {
        const days = Number(payload.days);
        if (!Number.isSafeInteger(days) || days < 1 || days > extension.days)
          throw missionError(
            400,
            "MISSION_EXTENSION_DAYS",
            "Indique el número de días autorizados, dentro de lo solicitado",
          );
        const extendedDueDate = addTermDays(
          extension.originalDueDate,
          days,
          item.termSnapshot.dayType,
          item.calendarSnapshot,
        );
        if (
          request.missionUrgency?.deadline &&
          extendedDueDate > request.missionUrgency.deadline
        )
          throw missionError(
            409,
            "MISSION_JUDICIAL_DEADLINE",
            "La prórroga superaría el vencimiento registrado de la orden judicial",
          );
        dueDate = extendedDueDate;
      }
      if (usesRegionalRecord(request)) {
        append(item, {
          ...event,
          subject: "PRORROGA",
          decision: `${decision}_POR_OSNDP`,
          relatedId: extension.id,
          detail,
          proposedDueDate: dueDate,
        });
        return;
      }
      item.dueDate = dueDate;
      append(item, {
        ...event,
        subject: "PRORROGA",
        decision,
        relatedId: extension.id,
        detail,
        dueDate,
      });
      notify("AAJ_PRORROGA_DECIDIDA", executorRecipient(state, item));
      return;
    }
    case "asentar-decision-prorroga": {
      const decision = latest(item, "PRORROGA");
      if (payload.decisionId !== decision.id)
        throw missionError(
          409,
          "MISSION_EXTENSION_CHANGED",
          "La decisión de prórroga cambió",
        );
      item.dueDate = decision.proposedDueDate;
      append(item, {
        ...event,
        subject: "PRORROGA",
        decision: "DECISION_ASENTADA",
        relatedId: decision.id,
        dueDate: item.dueDate,
      });
      notify("AAJ_PRORROGA_DECIDIDA", executorRecipient(state, item));
      return;
    }
    case "solicitar-comision": {
      const hearingId =
        item.status === "EN_EJECUCION" ? null : latest(item, "AUDIENCIA").id;
      append(item, {
        ...event,
        subject: "COMISION",
        decision: "SOLICITADA",
        hearingId,
        detail: required(payload.detail, "Objeto, agenda e itinerario"),
      });
      return;
    }
    case "verificar-comision": {
      const travel = latest(item, "COMISION");
      const decision = choice(
        payload.decision,
        ["VERIFICADA", "OBSERVADA"],
        "Seleccione el resultado de la verificación",
      );
      append(item, {
        ...event,
        subject: "COMISION",
        decision,
        hearingId: travel.hearingId,
        relatedId: travel.id,
        detail: required(payload.detail, "Resultado de la verificación"),
      });
      notify(`AAJ_COMISION_${travel.id}`, executorRecipient(state, item));
      return;
    }
    case "registrar-citacion": {
      const modality = choice(
        payload.modality,
        ["VIRTUAL", "PRESENCIAL"],
        "Seleccione la modalidad de la audiencia",
      );
      if (!validDate(payload.date))
        throw missionError(
          400,
          "MISSION_HEARING_DATE",
          "Registre una fecha de audiencia válida",
        );
      append(item, {
        ...event,
        subject: "AUDIENCIA",
        decision: "CITADA",
        date: payload.date,
        modality,
        travelRequired:
          modality === "PRESENCIAL" && payload.travelRequired === true,
        productId: item.dispatch.productId,
      });
      return;
    }
    case "registrar-comparecencia": {
      const hearing = latest(item, "AUDIENCIA");
      const decision = choice(
        payload.decision,
        ["REALIZADA", "NO_REALIZADA"],
        "Seleccione el resultado de la audiencia",
      );
      append(item, {
        ...event,
        subject: "AUDIENCIA",
        decision,
        relatedId: hearing.id,
        detail: required(
          payload.detail,
          "Resultado y soporte incorporado al expediente",
        ),
      });
      return;
    }
    case "comunicar-falta-capacidad": {
      append(item, {
        ...event,
        subject: "CAPACIDAD",
        decision: "COMUNICADA",
        detail: required(
          payload.detail,
          "Motivo y alternativas comunicadas al solicitante",
        ),
      });
      transition(
        item,
        "CERRADA",
        auth.sub,
        "Respuesta institucional por falta de capacidad registrada",
        at,
      );
      notify("AAJ_FALTA_CAPACIDAD_COMUNICADA", request.ownerUserId);
    }
  }
}
