import { useState } from "react";
import { submissionId as newSubmissionId } from "../utils/submission-id.js";
import { apiMissionAction, apiMissionResponseDocument } from "../api";
import { readPdf, useFilePolicy } from "./file-policy";
import { DisclosureSummary } from "./DisclosureSummary.jsx";

const actions = {
  verificar: "Verificar y confirmar reparto",
  iniciar: "Iniciar ejecución",
  avance: "Registrar actuación",
  "requerir-documentos": "Solicitar aclaración o documentos",
  "responder-documentos": "Responder requerimiento",
  "resolver-documentos": "Resolver requerimiento",
  "entregar-informe": "Enviar informe a revisión",
  "devolver-informe": "Devolver informe para ajuste",
  "verificar-informe": "Dar visto bueno al informe",
  remitir: "Registrar remisión al solicitante",
  archivar: "Registrar archivo y cerrar",
  "solicitar-prorroga": "Registrar solicitud de prórroga",
  "registrar-decision-prorroga": "Registrar decisión de prórroga",
  "asentar-decision-prorroga": "Asentar decisión en el Control de Misiones",
  "solicitar-comision": "Registrar solicitud de comisión",
  "verificar-comision": "Registrar verificación de comisión",
  "registrar-citacion": "Registrar citación a audiencia",
  "registrar-comparecencia": "Registrar resultado de audiencia",
  "comunicar-falta-capacidad": "Registrar respuesta por falta de capacidad",
};

const fieldworkForms = {
  "solicitar-prorroga": {
    detail: "Justificación",
    evidence: "Comunicación SGDEA al solicitante con copia al PAG regional",
    days: true,
  },
  "registrar-decision-prorroga": {
    detail: "Fundamento de la decisión",
    evidence: "Constancia de decisión del OSNDP",
    decisions: { CONCEDIDA: "Concedida", NEGADA: "Negada" },
  },
  "asentar-decision-prorroga": {
    evidence: "Referencia del Control de Misiones de Trabajo",
  },
  "solicitar-comision": {
    detail: "Objeto, agenda, itinerario y coordinación previa",
    evidence: "Referencia de la solicitud en la herramienta institucional",
  },
  "verificar-comision": {
    detail: "Resultado de la verificación",
    evidence: "Constancia de verificación de requisitos",
    decisions: {
      VERIFICADA: "Cumple requisitos",
      OBSERVADA: "Requiere corrección",
    },
  },
  "registrar-citacion": { evidence: "Referencia de la citación" },
  "registrar-comparecencia": {
    detail: "Resultado y soporte incorporado al expediente",
    evidence: "Constancia en el expediente SGDEA",
    decisions: { REALIZADA: "Se realizó", NO_REALIZADA: "No se realizó" },
  },
  "comunicar-falta-capacidad": {
    detail: "Motivo y alternativas comunicadas",
    evidence: "Comunicación oficial al solicitante",
  },
};

const fieldworkLabels = {
  PRORROGA: "Prórroga",
  COMISION: "Comisión",
  AUDIENCIA: "Audiencia",
  CAPACIDAD: "Capacidad",
  SOLICITADA: "Solicitada",
  CONCEDIDA: "Concedida",
  NEGADA: "Negada",
  CONCEDIDA_POR_OSNDP:
    "Concedida por el OSNDP · Pendiente de registro regional",
  NEGADA_POR_OSNDP: "Negada por el OSNDP · Pendiente de registro regional",
  DECISION_ASENTADA: "Decisión asentada",
  TERMINADA_POR_ENTREGA: "Terminada por entrega de informe",
  VERIFICADA: "Requisitos verificados",
  OBSERVADA: "Requiere corrección",
  CITADA: "Citación registrada",
  REALIZADA: "Realizada",
  NO_REALIZADA: "No realizada",
  COMUNICADA: "Respuesta comunicada",
};

const documentDecisions = {
  SUFICIENTE: "Información suficiente",
  INSUFICIENTE: "Información insuficiente",
  CONTINUAR_TOTAL: "Continuar totalmente",
  CONTINUAR_PARCIAL: "Continuar parcialmente",
  NO_VIABLE: "Elaborar informe con constancia de imposibilidad",
};

const intakeLabels = {
  DEFENSA_TECNICA: "Penal · Defensa técnica",
  ASUNTOS_PRIVADOS: "Civil · Asuntos privados",
  ASUNTOS_PUBLICOS: "Asuntos públicos",
  VICTIMAS: "Víctimas",
};

export function MissionUrgency({ value = {}, onChange }) {
  const type = value.type || "ORDINARIA";
  return (
    <fieldset className="wizard-fields mission-classification">
      <legend>Prioridad de asignación</legend>
      <label>
        Motivo de atención inmediata
        <select
          value={type}
          onChange={(event) => onChange({ type: event.target.value })}
        >
          <option value="ORDINARIA">Trámite ordinario</option>
          <option value="DERECHOS_HUMANOS">
            Protección de derechos humanos
          </option>
          <option value="ORDEN_JUDICIAL">Orden judicial</option>
        </select>
      </label>
      {type !== "ORDINARIA" && (
        <label>
          Referencia del soporte oficial
          <input
            value={value.reference || ""}
            onChange={(event) =>
              onChange({ ...value, reference: event.target.value })
            }
            required
            maxLength={200}
          />
        </label>
      )}
      {type === "ORDEN_JUDICIAL" && (
        <label>
          Vencimiento fijado por la orden, si aplica
          <input
            type="date"
            value={value.deadline || ""}
            onChange={(event) =>
              onChange({ ...value, deadline: event.target.value })
            }
          />
        </label>
      )}
    </fieldset>
  );
}

export function MissionClassification({ config, profile, value, onChange }) {
  const lines = config.lines.filter((line) => line.profile === profile);
  const line = lines.find((entry) => entry.id === value.line);
  return (
    <fieldset className="wizard-fields mission-classification">
      <legend>Clasificación de la misión</legend>
      <label>
        Tipo de misión
        <select
          required
          value={value.line || ""}
          onChange={({ target }) =>
            onChange({ ...value, line: target.value, matter: "" })
          }
        >
          <option value="">Seleccione</option>
          {lines.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {intakeLabels[entry.id] || entry.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Materia de la actuación
        <select
          required
          value={value.matter || ""}
          onChange={({ target }) =>
            onChange({ ...value, matter: target.value })
          }
        >
          <option value="">Seleccione</option>
          {config.matters
            .filter(({ id }) => line?.matters.includes(id))
            .map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
        </select>
      </label>
      <label>
        Área o programa
        <input
          required
          maxLength={160}
          value={value.program || ""}
          onChange={({ target }) =>
            onChange({ ...value, program: target.value })
          }
        />
      </label>
      <label>
        Etapa procesal
        <input
          required
          maxLength={160}
          value={value.stage || ""}
          onChange={({ target }) => onChange({ ...value, stage: target.value })}
        />
      </label>
    </fieldset>
  );
}

export function MissionActions({ item, area, token, busy, run }) {
  const [action, setAction] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const available = item.missionActions || [];
  const events = item.subsanationEvents || [];
  const review = item.reportReviews?.at(-1);
  const selected = available.includes(action) ? action : "";

  async function download(response) {
    setDownloadError("");
    try {
      const blob = await apiMissionResponseDocument(
        token,
        area,
        item.id,
        response.id,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = response.attachment.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDownloadError(error.message);
    }
  }

  return (
    <div className="mission-actions">
      {item.assignmentDueDate && !item.assigneeId && (
        <p>
          {item.assignmentDueAt
            ? item.assignmentPriority === "ORDEN_JUDICIAL"
              ? "Asignación inmediata por orden judicial."
              : "Asignación inmediata por protección de derechos humanos."
            : `Fecha límite de reparto ${item.assignmentDueDate}`}
        </p>
      )}
      {item.missionTerm && (
        <p>
          Vencimiento de ejecución {item.missionTerm.dueDate} ·{" "}
          {item.missionTerm.source === "ORDEN_JUDICIAL"
            ? `Fecha fijada por orden judicial (término general hasta ${item.missionTerm.standardDueDate})`
            : item.missionTerm.dayType === "HABILES"
              ? "Días hábiles desde la asignación"
              : "Días calendario desde la asignación"}{" "}
          · Política {item.missionTerm.policyVersion}
        </p>
      )}
      {item.missionTerm?.hearingConflict && (
        <p role="status" className="local-confirmation">
          La audiencia del {item.missionTerm.hearingConflict} está prevista
          antes del vencimiento de ejecución.
        </p>
      )}
      {item.requirement && item.status === "EN_SUBSANACION" && (
        <p>
          <strong>Vencimiento de subsanación:</strong>{" "}
          {item.requirement.dueDate}
          {item.requirement.overdue ? " · Vencido" : ""}
        </p>
      )}
      {events.length > 0 && (
        <details open={item.status === "EN_SUBSANACION"}>
          <DisclosureSummary>Requerimientos y respuestas</DisclosureSummary>
          <ul>
            {events.map((entry, index) => (
              <li key={`${entry.cycle}-${index}`}>
                <strong>
                  {entry.kind === "REQUERIDA"
                    ? "Solicitud de documentos"
                    : entry.kind === "RESPUESTA"
                      ? "Respuesta del solicitante"
                      : documentDecisions[entry.decision]}
                </strong>
                {entry.detail && <p>{entry.detail}</p>}
                {entry.reference && (
                  <p>Referencia documental: {entry.reference}</p>
                )}
                {entry.attachment?.name && (
                  <button type="button" onClick={() => download(entry)}>
                    Descargar {entry.attachment.name}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {downloadError && <p role="alert">{downloadError}</p>}
        </details>
      )}
      {item.status === "INFORME_EN_AJUSTE" &&
        review?.decision === "DEVUELTO" && (
          <div className="local-confirmation">
            <strong>{review.cause.label}</strong>
            <p>{review.detail}</p>
            <p>
              Ajuste hasta {review.dueDate} · Constancia {review.evidence}
            </p>
          </div>
        )}
      {item.reportReviews?.length > 0 && (
        <details>
          <DisclosureSummary>Historial de verificación</DisclosureSummary>
          <ul>
            {item.reportReviews.map((entry, index) => (
              <li key={`${entry.productId}-${index}`}>
                <strong>
                  {entry.decision === "DEVUELTO"
                    ? entry.cause.label
                    : entry.decision === "VERIFICADO"
                      ? "Visto bueno"
                      : "Corrección recibida"}
                </strong>
                {entry.detail && <p>{entry.detail}</p>}
                {entry.evidence && <p>Constancia: {entry.evidence}</p>}
                {entry.dueDate && (
                  <p>
                    Vencimiento de ajuste: {entry.dueDate}
                    {entry.late ? " · Entregada fuera de plazo" : ""}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {item.dispatch && <p>Remisión registrada: {item.dispatch.evidence}</p>}
      {item.archive && <p>Archivo registrado: {item.archive.reference}</p>}
      {item.fieldworkEvents?.length > 0 && (
        <details>
          <DisclosureSummary>
            Historial de actuaciones complementarias
          </DisclosureSummary>
          <ul>
            {item.fieldworkEvents.map((entry) => (
              <li key={entry.id}>
                <strong>
                  {fieldworkLabels[entry.subject]} ·{" "}
                  {fieldworkLabels[entry.decision]}
                </strong>
                {entry.date && (
                  <p>
                    {entry.date} ·{" "}
                    {entry.modality === "VIRTUAL" ? "Virtual" : "Presencial"}
                    {entry.travelRequired && " · Requiere comisión"}
                  </p>
                )}
                {entry.days && <p>Días solicitados: {entry.days}</p>}
                {entry.originalDueDate && (
                  <p>Vencimiento original: {entry.originalDueDate}</p>
                )}
                {entry.dueDate && (
                  <p>Vencimiento registrado: {entry.dueDate}</p>
                )}
                {entry.proposedDueDate && (
                  <p>Vencimiento según la decisión: {entry.proposedDueDate}</p>
                )}
                {entry.detail && <p>{entry.detail}</p>}
                {entry.evidence && <p>Constancia: {entry.evidence}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
      {available.length > 0 && (
        <>
          <div
            className="mission-action-options"
            role="group"
            aria-label="Acciones del encargo"
          >
            {available.map((name) => (
              <button
                type="button"
                key={name}
                disabled={busy}
                aria-pressed={selected === name}
                onClick={() => setAction(selected === name ? "" : name)}
              >
                {actions[name]}
              </button>
            ))}
          </div>
          {selected && (
            <MissionActionForm
              key={selected}
              action={selected}
              item={item}
              busy={busy}
              onCommit={(payload) =>
                run(
                  item.id,
                  () =>
                    apiMissionAction(token, area, item.id, selected, payload),
                  "Actuación de la misión registrada",
                  () => setAction(""),
                )
              }
            />
          )}
        </>
      )}
    </div>
  );
}

function MissionActionForm({ action, item, busy, onCommit }) {
  const [submissionId, setSubmissionId] = useState(() => newSubmissionId());
  const [outcome, setOutcome] = useState(item.executionOutcome || "COMPLETA");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [decision, setDecision] = useState("");
  const policy = item.missionPolicyInfo;
  const filePolicy = useFilePolicy();
  const product = item.products?.at(-1);
  const response = item.subsanationEvents?.findLast(
    (entry) =>
      entry.kind === "RESPUESTA" && entry.cycle === item.requirement?.cycle,
  );
  const reviewing = ["verificar-informe", "devolver-informe"].includes(action);
  const fieldwork = fieldworkForms[action];
  const extension = item.fieldworkEvents?.findLast(
    ({ subject }) => subject === "PRORROGA",
  );
  const attaching = ["responder-documentos", "entregar-informe"].includes(
    action,
  );

  async function submit(event) {
    event.preventDefault();
    if (reading || busy) return;
    const contents = new FormData(event.currentTarget);
    const file = contents.get("file");
    contents.delete("file");
    const payload = { ...Object.fromEntries(contents), submissionId };
    if (contents.has("confirmed")) payload.confirmed = true;
    if (action === "asentar-decision-prorroga")
      payload.decisionId = extension.id;
    if (action === "registrar-citacion")
      payload.travelRequired = contents.has("travelRequired");
    if (reviewing) payload.productId = product?.id;
    if (action === "entregar-informe") {
      payload.outcome = outcome;
      if (item.status === "INFORME_EN_AJUSTE")
        payload.previousProductId = item.reportReviews.at(-1).productId;
    }
    if (["responder-documentos", "resolver-documentos"].includes(action)) {
      payload.cycle = item.requirement.cycle;
      if (action === "resolver-documentos")
        payload.responseId = response?.id || null;
    }
    setError("");
    setReading(true);
    try {
      if (file?.size) {
        payload.file = await readPdf(file, filePolicy.maxFileBytes);
        if (action === "entregar-informe") payload.deliveryMode = "PDF";
      }
      onCommit(payload);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setReading(false);
    }
  }

  return (
    <form
      className="mission-action-form"
      aria-label={actions[action]}
      onSubmit={submit}
      onChange={() => setSubmissionId(newSubmissionId())}
    >
      {action === "verificar" && (
        <>
          {item.assignmentPriorityReference && (
            <p>
              Referencia oficial de prioridad {item.assignmentPriorityReference}
            </p>
          )}
          <label className="check-field">
            <input name="confirmed" type="checkbox" required />
            Verifiqué línea, servicio, territorio y condiciones de reparto
          </label>
          <label>
            Referencia de radicación SGDEA
            <input
              name="radiationReference"
              maxLength={200}
              required={policy.requiresSgdeaRadication}
            />
          </label>
          {policy.requiresSgdeaNumber && (
            <label>
              Número de misión en SGDEA
              <input name="officialNumber" required />
            </label>
          )}
        </>
      )}
      {action === "avance" && (
        <label>
          Actuación realizada
          <textarea name="observation" required maxLength={10000} />
        </label>
      )}
      {action === "requerir-documentos" && (
        <>
          <label>
            Información o documentos requeridos
            <textarea name="detail" required maxLength={2000} />
          </label>
          <label>
            Referencia de la comunicación, si existe
            <input name="communication" maxLength={200} />
          </label>
        </>
      )}
      {action === "responder-documentos" && (
        <label>
          Aclaración
          <textarea name="detail" maxLength={2000} />
        </label>
      )}
      {attaching && (
        <>
          <label>
            Referencia documental
            <input name="reference" maxLength={200} />
          </label>
          <label>
            Adjuntar PDF
            <input type="file" name="file" accept="application/pdf,.pdf" />
          </label>
        </>
      )}
      {action === "resolver-documentos" && (
        <>
          <label>
            Decisión
            <select name="decision" defaultValue="" required>
              <option value="">Seleccione</option>
              {Object.entries(documentDecisions)
                .filter(([id]) =>
                  ["SUFICIENTE", "INSUFICIENTE"].includes(id)
                    ? item.requirement.pendingResponse
                    : item.requirement.overdue,
                )
                .map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Fundamento
            <textarea name="detail" required maxLength={2000} />
          </label>
        </>
      )}
      {action === "entregar-informe" && (
        <>
          <label>
            Resultado del encargo
            <select
              value={outcome}
              disabled={Boolean(item.executionOutcome)}
              onChange={(event) => setOutcome(event.target.value)}
            >
              <option value="COMPLETA">Completo</option>
              <option value="PARCIAL">Parcial</option>
              <option value="INVIABLE">Inviable</option>
            </select>
          </label>
          {outcome !== "COMPLETA" && (
            <label>
              Gestiones, labores pendientes y motivo
              <textarea
                name="outcomeDetail"
                required
                maxLength={2000}
                defaultValue={item.executionEvidence || ""}
              />
            </label>
          )}
        </>
      )}
      {reviewing && (
        <>
          <p>
            Versión {product?.version}
            {policy.qualityRequiresExternalEvidence
              ? " · Verificación mediante constancia externa"
              : ""}
          </p>
          <label>
            Constancia de verificación
            <input name="evidence" required maxLength={200} />
          </label>
          {action === "verificar-informe" ? (
            <label className="check-field">
              <input type="checkbox" name="confirmed" required />
              Confirmo el visto bueno de esta versión
            </label>
          ) : (
            <>
              <label>
                Causal de devolución
                <select required name="cause" defaultValue="">
                  <option value="">Seleccione</option>
                  {policy.causes.map((cause) => (
                    <option key={cause.id} value={cause.id}>
                      {cause.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Ajustes solicitados
                <textarea name="detail" required maxLength={2000} />
              </label>
            </>
          )}
        </>
      )}
      {action === "remitir" && (
        <label>
          Comunicación oficial SGDEA
          <input name="evidence" required maxLength={200} />
        </label>
      )}
      {action === "archivar" && (
        <label>
          Expediente y constancia de archivo SGDEA
          <input name="evidence" required maxLength={200} />
        </label>
      )}
      {fieldwork && (
        <>
          {fieldwork.decisions && (
            <label>
              Decisión
              <select
                name="decision"
                value={decision}
                onChange={(event) => setDecision(event.target.value)}
                required
              >
                <option value="">Seleccione</option>
                {Object.entries(fieldwork.decisions).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(fieldwork.days || decision === "CONCEDIDA") && (
            <label>
              {fieldwork.days ? "Días solicitados" : "Días autorizados"}
              <input
                name="days"
                type="number"
                min="1"
                max={fieldwork.days ? item.maxExtensionDays : extension?.days}
                required
              />
            </label>
          )}
          {action === "registrar-citacion" && (
            <>
              <label>
                Fecha de audiencia
                <input name="date" type="date" required />
              </label>
              <label>
                Modalidad
                <select name="modality" required defaultValue="">
                  <option value="">Seleccione</option>
                  <option value="VIRTUAL">Virtual</option>
                  <option value="PRESENCIAL">Presencial</option>
                </select>
              </label>
              <label className="check-field">
                <input name="travelRequired" type="checkbox" />
                La audiencia presencial requiere desplazamiento fuera de la
                ciudad
              </label>
            </>
          )}
          {fieldwork.detail && (
            <label>
              {fieldwork.detail}
              <textarea name="detail" required maxLength={2000} />
            </label>
          )}
          <label>
            {fieldwork.evidence}
            <input name="evidence" required maxLength={200} />
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="primary-demo" type="submit" disabled={busy || reading}>
        Confirmar
      </button>
    </form>
  );
}
