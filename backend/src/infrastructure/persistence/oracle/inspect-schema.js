import { queryOptions, withOracleConnection } from "./connection.js";

// Only dictionary metadata: never fetch application rows, defaults or trigger bodies.
const queries = {
  tables: "SELECT TABLE_NAME FROM USER_TABLES ORDER BY TABLE_NAME",
  columns:
    "SELECT TABLE_NAME, COLUMN_NAME, COLUMN_ID, DATA_TYPE, DATA_LENGTH, CHAR_LENGTH, CHAR_USED, DATA_PRECISION, DATA_SCALE, NULLABLE FROM USER_TAB_COLUMNS ORDER BY TABLE_NAME, COLUMN_ID",
  constraints:
    "SELECT C.TABLE_NAME, C.CONSTRAINT_NAME, C.CONSTRAINT_TYPE, C.STATUS, C.VALIDATED, C.R_OWNER, C.R_CONSTRAINT_NAME, C.DELETE_RULE, CC.COLUMN_NAME, CC.POSITION FROM USER_CONSTRAINTS C LEFT JOIN USER_CONS_COLUMNS CC ON CC.CONSTRAINT_NAME = C.CONSTRAINT_NAME AND CC.TABLE_NAME = C.TABLE_NAME ORDER BY C.TABLE_NAME, C.CONSTRAINT_NAME, CC.POSITION",
  indexes:
    "SELECT I.TABLE_NAME, I.INDEX_NAME, I.UNIQUENESS, I.STATUS, IC.COLUMN_NAME, IC.COLUMN_POSITION FROM USER_INDEXES I LEFT JOIN USER_IND_COLUMNS IC ON IC.INDEX_NAME = I.INDEX_NAME AND IC.TABLE_NAME = I.TABLE_NAME ORDER BY I.TABLE_NAME, I.INDEX_NAME, IC.COLUMN_POSITION",
  triggers:
    "SELECT TABLE_NAME, TRIGGER_NAME, STATUS, TRIGGER_TYPE, TRIGGERING_EVENT FROM USER_TRIGGERS ORDER BY TABLE_NAME, TRIGGER_NAME",
};

export async function inspectOracleSchema(pool, config) {
  return withOracleConnection(pool, config, async (connection) => {
    await connection.execute("SET TRANSACTION READ ONLY");
    const identity = await connection.execute(
      "SELECT SYS_CONTEXT('USERENV','SESSION_USER') AS SESSION_USER, SYS_CONTEXT('USERENV','CURRENT_SCHEMA') AS CURRENT_SCHEMA FROM DUAL",
      {},
      queryOptions,
    );
    const metadata = {};
    for (const [name, sql] of Object.entries(queries)) {
      const result = await connection.execute(sql, {}, queryOptions);
      metadata[name] = result.rows;
    }
    return {
      status: "INSPECCIONADO",
      inspectedAt: new Date().toISOString(),
      version: connection.oracleServerVersionString,
      identity: identity.rows[0],
      scope:
        "USER_*: objetos del usuario conectado; no inventaría otros esquemas",
      ...metadata,
    };
  });
}
