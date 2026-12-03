export function DraftPanel({ draft, busy = false }) {
  return (
    <div className="draft-tools">
      <div className="draft-current">
        <p role="status">
          {draft.status || "Borrador privado · guardado automático."}
        </p>
        <button type="button" disabled={busy} onClick={draft.save}>
          Guardar borrador ahora
        </button>
      </div>
      {draft.error && (
        <p className="wizard-draft-error" role="alert">
          No se pudo guardar el borrador: {draft.error}. Puede volver a intentar
          con «Guardar borrador ahora»; el contenido sigue en pantalla.
        </p>
      )}
      <details className="draft-panel">
        <summary>Borradores guardados · {draft.list.length}</summary>
        <ul>
          {draft.list.map((d) => (
            <li key={d.id}>
              <span>
                {d.title} ·{" "}
                {new Date(d.updatedAt).toLocaleString("es-CO", {
                  timeZone: "America/Bogota",
                })}
              </span>
              <button type="button" onClick={() => draft.load(d.id)}>
                Recuperar borrador
              </button>
              <button
                type="button"
                onClick={() => draft.archive(d.id, d.revision)}
              >
                Archivar borrador
              </button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
