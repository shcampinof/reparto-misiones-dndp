export function RequestFilters({
  requests,
  filters,
  setFilters,
  statusLabels = {},
}) {
  const items = requests.flatMap((r) => r.items);
  const update = (key) => (event) =>
    setFilters((current) => ({
      ...current,
      [key]:
        event.target.type === "checkbox"
          ? event.target.checked
          : event.target.value,
    }));
  const advancedCount = [
    "line",
    "region",
    "service",
    "assignee",
    "status",
    "overdue",
  ].filter((key) => filters[key]).length;
  const hasFilters = Boolean(filters.search || advancedCount);
  const lines = new Map(
    requests
      .filter((request) => request.mission)
      .map(({ mission }) => [mission.line, mission.lineLabel]),
  );
  function options(key, label) {
    return [
      ...new Map(
        items.filter((i) => i[key]).map((i) => [i[key], i[label] || i[key]]),
      ).entries(),
    ].sort((a, b) => String(a[1]).localeCompare(String(b[1]), "es"));
  }
  const appliedLabels = [
    ...[
      ["region", "region", "regionLabel"],
      ["service", "service", "serviceLabel"],
      ["assignee", "assigneeId", "assigneeName"],
    ]
      .filter(([filter]) => filters[filter])
      .map(
        ([filter, key, label]) =>
          options(key, label).find(
            ([value]) => value === filters[filter],
          )?.[1] || filters[filter],
      ),
    ...(filters.status ? [statusLabels[filters.status] || filters.status] : []),
    ...(filters.overdue ? ["Solo vencidos"] : []),
  ];
  return (
    <fieldset className="request-filters">
      <legend className="visually-hidden">Buscar y filtrar encargos</legend>
      <div className="filter-search-row">
        <label className="request-search">
          Buscar misión, SPOA, radicado o responsable
          <input
            type="search"
            value={filters.search || ""}
            onChange={update("search")}
            placeholder="Escriba un identificador o nombre"
          />
        </label>
        <button
          type="button"
          disabled={!hasFilters}
          onClick={() => setFilters({})}
        >
          Limpiar filtros
        </button>
      </div>
      {appliedLabels.length > 0 && (
        <p className="applied-filter-summary">
          Filtros: {appliedLabels.join(" · ")}
        </p>
      )}
      <details className="advanced-filters">
        <summary>
          Más filtros{advancedCount ? ` · ${advancedCount} activos` : ""}
        </summary>
        <div className="filter-fields">
          {lines.size > 0 && (
            <label>
              Línea de trabajo
              <select value={filters.line || ""} onChange={update("line")}>
                <option value="">Todas</option>
                {[...lines].map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {[
            ["region", "Regional", "regionLabel"],
            ["service", "Servicio", "serviceLabel"],
            ["assignee", "Responsable", "assigneeName"],
            ["status", "Estado", "status"],
          ].map(([key, label, text]) => (
            <label key={key}>
              {label}
              <select
                aria-label={label}
                value={filters[key] || ""}
                onChange={update(key)}
              >
                <option value="">Todos</option>
                {options(key === "assignee" ? "assigneeId" : key, text).map(
                  ([value, name]) => (
                    <option key={value} value={value}>
                      {key === "status" ? statusLabels[value] || name : name}
                    </option>
                  ),
                )}
              </select>
            </label>
          ))}
          <label className="overdue-filter">
            <input
              type="checkbox"
              checked={Boolean(filters.overdue)}
              onChange={update("overdue")}
            />
            Solo vencidos
          </label>
        </div>
      </details>
    </fieldset>
  );
}
