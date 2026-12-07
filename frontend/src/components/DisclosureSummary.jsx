export function DisclosureSummary({ children }) {
  return (
    <summary className="disclosure-summary">
      <span>{children}</span>
      <span className="disclosure-action" aria-hidden="true">
        <span className="disclosure-show">Mostrar</span>
        <span className="disclosure-hide">Ocultar</span>
      </span>
    </summary>
  );
}
