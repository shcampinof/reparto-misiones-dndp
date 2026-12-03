import { model } from "../model.js";

// The codec is shared with the archived adapter, but these are the physical
// tables of evolution 003. Cases/requests/items use the existing 001/002 core.
export const runtimeTables = Object.fromEntries(
  model.map(({ table }) => [table, table.replace(/^SIGIP_/, "APP_")]),
);
Object.assign(runtimeTables, {
  SIGIP_CASO: "CASOS",
  SIGIP_SOLICITUD: "SOLICITUDES",
  SIGIP_ITEM_SOLICITUD: "ITEMS_SOLICITUD",
});
const core = new Set(["SIGIP_CASO", "SIGIP_SOLICITUD", "SIGIP_ITEM_SOLICITUD"]);
function references(definition) {
  return definition.replace(
    /REFERENCES (SIGIP_\w+)\(ID\)/g,
    (_all, name) =>
      `REFERENCES ${runtimeTables[name]}(${core.has(name) ? "CLAVE_PUBLICA" : "ID"})`,
  );
}
export const runtimeModel = model
  .filter(({ table }) => !core.has(table))
  .map((entry) => ({
    ...entry,
    logical: entry.table,
    table: runtimeTables[entry.table],
    columns: Object.fromEntries(
      Object.entries(entry.columns).map(([key, value]) => [
        key,
        references(value),
      ]),
    ),
  }));

export function runtimeSchemaStatements() {
  const statements = [
    "CREATE TABLE APP_CONTROL (ID NUMBER PRIMARY KEY CHECK (ID=1), REVISION NUMBER DEFAULT 0 NOT NULL, INICIALIZADO NUMBER DEFAULT 0 NOT NULL CHECK (INICIALIZADO IN (0,1)), ORIGEN_SHA256 VARCHAR2(64), IMPORTADO_EN TIMESTAMP(6) WITH TIME ZONE)",
    "ALTER TABLE SOLICITUDES ADD (APP_ORDEN NUMBER, APP_DATOS CLOB CHECK (APP_DATOS IS JSON), APP_TITULAR VARCHAR2(256))",
    "ALTER TABLE ITEMS_SOLICITUD ADD (APP_ORDEN NUMBER, APP_DATOS CLOB CHECK (APP_DATOS IS JSON), APP_ESTADO VARCHAR2(80), APP_EJECUTOR VARCHAR2(256), APP_ASIGNACION VARCHAR2(256))",
  ];
  // Executor must exist before the core item FK is installed.
  for (const entry of runtimeModel) {
    const columns = [
      "ID VARCHAR2(256) PRIMARY KEY",
      "ORDEN NUMBER NOT NULL",
      "DATOS CLOB NOT NULL CHECK (DATOS IS JSON)",
      "REGISTRADO_EN TIMESTAMP(6) WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL",
      ...Object.entries(entry.columns).map(([key, value]) => `${key} ${value}`),
      ...(entry.constraints || []),
    ];
    statements.push(`CREATE TABLE ${entry.table} (${columns.join(", ")})`);
    if (entry.immutable)
      statements.push(
        `CREATE OR REPLACE TRIGGER ${entry.table}_INM BEFORE UPDATE OR DELETE ON ${entry.table} BEGIN RAISE_APPLICATION_ERROR(-20001, 'Historial inmutable'); END;`,
      );
    if (entry.contentImmutable)
      statements.push(
        `CREATE OR REPLACE TRIGGER ${entry.table}_INM BEFORE UPDATE OR DELETE ON ${entry.table} FOR EACH ROW BEGIN IF DELETING THEN RAISE_APPLICATION_ERROR(-20001, 'Version inmutable'); ELSIF DBMS_LOB.COMPARE(:OLD.CONTENIDO, :NEW.CONTENIDO) <> 0 THEN RAISE_APPLICATION_ERROR(-20001, 'Contenido inmutable'); END IF; END;`,
      );
  }
  statements.push(
    "ALTER TABLE SOLICITUDES ADD CONSTRAINT FK_APP_SOL_TITULAR FOREIGN KEY (APP_TITULAR) REFERENCES APP_USUARIO(ID)",
    "ALTER TABLE ITEMS_SOLICITUD ADD CONSTRAINT FK_APP_ITEM_EJEC FOREIGN KEY (APP_EJECUTOR) REFERENCES APP_EJECUTOR(ID)",
    "ALTER TABLE SOLICITUDES ADD CONSTRAINT CK_APP_SOL_COMPLETA CHECK ((APP_DATOS IS NULL AND APP_ORDEN IS NULL AND APP_TITULAR IS NULL) OR (APP_DATOS IS NOT NULL AND APP_ORDEN IS NOT NULL AND APP_TITULAR IS NOT NULL))",
    "ALTER TABLE ITEMS_SOLICITUD ADD CONSTRAINT CK_APP_ITEM_COMPLETO CHECK ((APP_DATOS IS NULL AND APP_ORDEN IS NULL AND APP_ESTADO IS NULL AND APP_EJECUTOR IS NULL AND APP_ASIGNACION IS NULL) OR (APP_DATOS IS NOT NULL AND APP_ORDEN IS NOT NULL AND APP_ESTADO IS NOT NULL))",
    "CREATE INDEX IX_APP_ITEM_EJEC_EST ON ITEMS_SOLICITUD(APP_EJECUTOR,APP_ESTADO)",
    "CREATE INDEX IX_APP_SOL_TITULAR ON SOLICITUDES(APP_TITULAR,AREA_ID)",
    "CREATE INDEX IX_APP_OUT_ESTADO ON APP_OUTBOX(ESTADO)",
    "CREATE INDEX IX_APP_DOC_ITEM ON APP_DOCUMENTO(ITEM_ID)",
    "ALTER VIEW V_CARGA_FUNCIONARIOS COMPILE",
    "INSERT INTO APP_CONTROL (ID) VALUES (1)",
  );
  return statements;
}
