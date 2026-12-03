import { useState } from "react";
export function VictimsCaseFields({ form, update }) {
  return (
    <fieldset className="wizard-field-group">
      <legend>Datos complementarios del F163</legend>
      <p className="field-group-help">
        Diligencie estos datos según el caso; se conservan al cambiar de paso.
      </p>
      {[
        ["offenses", "Delito(s)"],
        ["judicialAuthority", "Autoridad judicial"],
        ["defendantName", "Procesado o postulado"],
        ["requestedMeasures", "Medidas solicitadas o pretensiones"],
      ].map(([field, label]) => (
        <label key={field}>
          {label}
          <input value={form[field] || ""} onChange={update(field)} />
        </label>
      ))}
      {(form.hearingApplies || form.hearingPlace) && (
        <label>
          Lugar de audiencia
          <input
            value={form.hearingPlace || ""}
            onChange={update("hearingPlace")}
          />
          {!form.hearingApplies && (
            <small>
              Se conserva el lugar registrado. Puede revisarlo aunque no haya
              una audiencia programada.
            </small>
          )}
        </label>
      )}
      <label>
        Fecha de sentencia
        <input
          type="date"
          value={form.sentenceDate || ""}
          onChange={update("sentenceDate")}
        />
      </label>
    </fieldset>
  );
}

export function VictimsPersonFields({ person, update }) {
  const financial = [
    "monthlyIncome",
    "emergingDamage",
    "displacementDays",
    "incomeSupportReference",
  ];
  const hasFinancial = financial.some(
    (field) =>
      person[field] !== undefined &&
      person[field] !== null &&
      person[field] !== "",
  );
  const [expanded, setExpanded] = useState(hasFinancial);
  return (
    <>
      <fieldset className="wizard-field-group">
        <legend>Identificación y datos del hecho</legend>
        {[
          ["identityDocument", "Documento de identidad"],
          ["factNumber", "Número del hecho"],
          ["factPlace", "Lugar del hecho"],
        ].map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              value={person[field] || ""}
              onChange={(event) => update(field, event.target.value)}
            />
          </label>
        ))}
        {[
          ["birthDate", "Fecha de nacimiento"],
          ["factDate", "Fecha del hecho"],
        ].map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              type="date"
              value={person[field] || ""}
              onChange={(event) => update(field, event.target.value)}
            />
          </label>
        ))}
      </fieldset>
      <details
        className="person-supplement"
        open={expanded}
        onToggle={(event) => setExpanded(event.currentTarget.open)}
      >
        <summary>
          Datos para anexos financieros
          {hasFinancial ? " · con información registrada" : ""}
        </summary>
        <p>
          Complete los datos que correspondan al caso. Al plegar este apartado
          se conservan los valores registrados. La liquidación corresponde al
          perito financiero.
        </p>
        <div className="supplement-fields">
          {[
            [
              "monthlyIncome",
              "Ingreso laboral mensual a la fecha del hecho (financiero)",
              "0.01",
            ],
            [
              "emergingDamage",
              "Daño emergente documentado por el RJV (financiero)",
              "0.01",
            ],
            ["displacementDays", "Días de desplazamiento (financiero)", "1"],
          ].map(([field, label, step]) => (
            <label key={field}>
              {label}
              <input
                type="number"
                min="0"
                step={step}
                value={person[field] ?? ""}
                onChange={(event) => update(field, event.target.value)}
              />
            </label>
          ))}
          <label>
            Soporte del ingreso a la fecha del hecho
            <input
              value={person.incomeSupportReference || ""}
              onChange={(event) =>
                update("incomeSupportReference", event.target.value)
              }
            />
          </label>
        </div>
      </details>
    </>
  );
}

export function VictimsContactFields({ person, update }) {
  return (
    <fieldset className="wizard-field-group">
      <legend>Contacto y ubicación actual</legend>
      <label>
        Teléfono
        <input
          value={person.phone || ""}
          onChange={(event) => update("phone", event.target.value)}
        />
      </label>
      <label>
        Correo
        <input
          type="email"
          value={person.email || ""}
          onChange={(event) => update("email", event.target.value)}
        />
      </label>
      <label>
        Canal preferido
        <select
          value={person.preferredChannel || ""}
          onChange={(event) => update("preferredChannel", event.target.value)}
        >
          <option>Correo</option>
          <option>Teléfono</option>
        </select>
      </label>
      {[
        ["address", "Dirección actual"],
        ["municipality", "Municipio actual"],
        ["department", "Departamento actual"],
      ].map(([field, label]) => (
        <label key={field}>
          {label}
          <input
            value={person[field] || ""}
            onChange={(event) => update(field, event.target.value)}
          />
        </label>
      ))}
      {(person.type === "DIRECTA" || person.contactUnavailableReason) && (
        <label>
          Motivo de ausencia de contacto directo (solo víctima directa)
          <input
            value={person.contactUnavailableReason || ""}
            onChange={(event) =>
              update("contactUnavailableReason", event.target.value)
            }
          />
        </label>
      )}
      <small className="field-group-help">
        Si la víctima directa no puede ser contactada, registre la razón y un
        familiar localizable en el mismo núcleo.
      </small>
    </fieldset>
  );
}

export function F171Guidance({ item, metadata, setMetadata }) {
  const financial = item.assignedDiscipline === "DISC_VIC_FINANCIERA";
  return (
    <fieldset className="documents-editor">
      <legend>
        Informe SD-P06-F171 · {financial ? "Financiero" : "Psicológico"}
      </legend>
      <label>
        Número del informe
        <input
          aria-label="Número del informe F171"
          value={metadata.reportNumber}
          onChange={(event) =>
            setMetadata((current) => ({
              ...current,
              reportNumber: event.target.value,
            }))
          }
        />
      </label>
      <label>
        Fecha de valoración o actividad
        <input
          type="date"
          value={metadata.assessmentDate}
          onChange={(event) =>
            setMetadata((current) => ({
              ...current,
              assessmentDate: event.target.value,
            }))
          }
        />
      </label>
      <p>
        El archivo debe incluir motivo, hechos, metodología, documentos
        examinados, actividades, conclusiones, referencias y firma del perito.
      </p>
      <p>
        {financial
          ? "Desarrollo financiero: instrumentos y fórmulas de daño emergente, lucro cesante, IPC, salario y renta; resultados y análisis. Conserve los anexos F168/F169 sin modificar sus fórmulas."
          : "Desarrollo psicológico: aproximación psicobiográfica, cambios posteriores al hecho, examen mental, interpretación de resultados, discusión forense y recomendaciones. Documente el consentimiento informado."}
      </p>
      <small>
        El autor y la fecha de entrega se registran automáticamente. El
        contenido del F171 queda reservado al RJV titular y al perito asignado.
      </small>
    </fieldset>
  );
}

export function VictimsFormatSummary({ data }) {
  if (!data) return null;
  const caseLabels = {
    offenses: "Delito(s)",
    judicialAuthority: "Autoridad judicial",
    defendantName: "Procesado o postulado",
    requestedMeasures: "Pretensiones",
    hearingPlace: "Lugar de audiencia",
    sentenceDate: "Fecha de sentencia",
  };
  const personLabels = {
    identityDocument: "Documento",
    birthDate: "Nacimiento",
    factNumber: "Número del hecho",
    factDate: "Fecha del hecho",
    factPlace: "Lugar del hecho",
    monthlyIncome: "Ingreso a la fecha del hecho",
    incomeSupportReference: "Soporte del ingreso",
    emergingDamage: "Daño emergente documentado",
    displacementDays: "Días de desplazamiento",
    contactUnavailableReason: "Motivo sin contacto directo",
  };
  return (
    <section className="detail-section">
      <h3>Datos complementarios del F163 y anexos financieros</h3>
      <dl className="detail-facts">
        {Object.entries(caseLabels)
          .filter(([field]) => data.caseData?.[field])
          .map(([field, label]) => (
            <div key={field}>
              <dt>{label}</dt>
              <dd>{data.caseData[field]}</dd>
            </div>
          ))}
      </dl>
      {(data.persons || []).map((person, index) => (
        <article key={index}>
          <strong>{person.alias}</strong>
          <dl className="detail-facts">
            {Object.entries(personLabels)
              .filter(
                ([field]) =>
                  person[field] !== undefined &&
                  person[field] !== null &&
                  person[field] !== "",
              )
              .map(([field, label]) => (
                <div key={field}>
                  <dt>{label}</dt>
                  <dd>{String(person[field])}</dd>
                </div>
              ))}
            {["address", "municipality", "department"].some(
              (field) => person.contact?.[field],
            ) && (
              <div>
                <dt>Ubicación actual</dt>
                <dd>
                  {[
                    person.contact?.address,
                    person.contact?.municipality,
                    person.contact?.department,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </dd>
              </div>
            )}
          </dl>
        </article>
      ))}
    </section>
  );
}
