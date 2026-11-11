import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { queryOptions, withOracleConnection } from "../connection.js";
import { caseError } from "../relational/cases.js";

export const sqlFile = new URL(
  "./001-caso-solicitud-item.sql",
  import.meta.url,
);
const boundary =
  "  DBMS_OUTPUT.PUT_LINE('Preverificaciones completadas. Comienza DDL no atomico.');";
const footer = "\n/\nEXIT SUCCESS";

// This is a strict adapter for THIS versioned SQL*Plus file, not a generic SQL parser.
// The single PL/SQL block is never split on semicolons or slash inside SQL strings.
export function prepareRehearsal(bytes, config) {
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (hash !== config.hash) throw caseError("REHEARSAL_HASH_MISMATCH");
  const source = bytes.toString("utf8").replace(/\r\n/g, "\n");
  const start = source.indexOf("\nDECLARE\n");
  const end = source.indexOf(footer);
  if (
    start < 0 ||
    end < start ||
    source.indexOf(boundary) < start ||
    !source
      .slice(end + footer.length)
      .trim()
      .match(/^$/)
  )
    throw caseError("REHEARSAL_SQL_LAYOUT_INVALID");
  const allowed = new Set([
    "WHENEVER OSERROR EXIT FAILURE ROLLBACK",
    "WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK",
    "SET ECHO OFF",
    "SET VERIFY OFF",
    "SET SERVEROUTPUT ON",
    "SET DEFINE ON",
  ]);
  for (const line of source.slice(0, start).split("\n"))
    if (
      line.trim() &&
      !line.trim().startsWith("--") &&
      !allowed.has(line.trim())
    )
      throw caseError("REHEARSAL_SQLPLUS_UNSUPPORTED");
  let block = source.slice(start + 1, end);
  for (let i = 1; i <= 5; i++) {
    if (block.split(`'&${i}'`).length !== 2)
      throw caseError("REHEARSAL_PARAMETERS_INVALID");
    block = block.replace(`'&${i}'`, `:arg${i}`);
  }
  if (block.includes("&") || !block.trimEnd().endsWith("END;"))
    throw caseError("REHEARSAL_PARAMETERS_INVALID");
  const cut = block.indexOf(boundary);
  // Keep all declarations and every precondition, then return before the first DDL.
  const pre = block.slice(0, cut) + "  RETURN;\nEND;";
  if (pre.includes("ddl(q'~CREATE"))
    throw caseError("REHEARSAL_PREFLIGHT_UNSAFE");
  return {
    hash,
    block,
    pre,
    binds: {
      arg1: config.schema,
      arg2:
        config.mode === "development"
          ? "DESARROLLO_AUTORIZADO_USUARIO"
          : "COPIA_DESARROLLO_AISLADA_REVISADA",
      arg3:
        config.mode === "development"
          ? "RESPALDO_DIFERIDO_USUARIO"
          : "RESPALDO_RESTAURADO_VERIFICADO",
      arg4:
        config.mode === "development"
          ? "SIN_ACTIVIDAD_TRANSACCIONAL_OBSERVADA"
          : "ESCRITORES_DETENIDOS",
      arg5: hash,
    },
  };
}

export async function evolutionState(connection, hash, increment = "001") {
  if (increment === "002") {
    const objects = (
      await connection.execute(
        "SELECT TABLE_NAME FROM USER_TABLES WHERE TABLE_NAME IN ('SERVICIOS','SERVICIO_VERSIONES','CONSECUTIVOS_SOL','ENVIOS_SOL','REGISTRO_PERSISTENCIA')",
        {},
        queryOptions,
      )
    ).rows;
    const columns = (
      await connection.execute(
        "SELECT COLUMN_NAME FROM USER_TAB_COLUMNS WHERE (TABLE_NAME='DEFENSORES' AND COLUMN_NAME='CLAVE_PUBLICA') OR (TABLE_NAME='ITEMS_SOLICITUD' AND COLUMN_NAME='FASE_REGISTRO')",
        {},
        queryOptions,
      )
    ).rows;
    const ledger = (
      await connection.execute(
        "SELECT SCRIPT_SHA256 FROM EVOLUCIONES_NUCLEO WHERE ID=:id",
        { id: "002-solicitudes-items" },
        queryOptions,
      )
    ).rows;
    const altered = (
      await connection.execute(
        "SELECT COUNT(*) AS N FROM USER_TAB_COLUMNS WHERE (TABLE_NAME='SOLICITUDES' AND COLUMN_NAME IN ('ESPECIALIDAD_ID','ESTADO_ID') AND NULLABLE='Y') OR (TABLE_NAME='SOLICITUDES' AND COLUMN_NAME IN ('CASO_ID','CLAVE_PUBLICA','REVISION') AND NULLABLE='N') OR (TABLE_NAME='ITEMS_SOLICITUD' AND COLUMN_NAME='ESTADO_ID' AND NULLABLE='Y')",
        {},
        queryOptions,
      )
    ).rows[0].N;
    if (!objects.length && !columns.length && !ledger.length && altered === 0)
      return "BASELINE";
    if (
      altered === 6 &&
      objects.length === 5 &&
      columns.length === 2 &&
      ledger.length === 1 &&
      ledger[0].SCRIPT_SHA256 === hash
    )
      return "APPLIED";
    return "PARTIAL_OR_DIFFERENT";
  }
  const objects = (
    await connection.execute(
      "SELECT OBJECT_NAME FROM USER_OBJECTS WHERE OBJECT_TYPE='TABLE' AND OBJECT_NAME IN ('CASOS','ITEMS_SOLICITUD','EVOLUCIONES_NUCLEO')",
      {},
      queryOptions,
    )
  ).rows;
  const columns = (
    await connection.execute(
      "SELECT COLUMN_NAME FROM USER_TAB_COLUMNS WHERE TABLE_NAME='SOLICITUDES' AND COLUMN_NAME IN ('CASO_ID','CLAVE_PUBLICA','REVISION')",
      {},
      queryOptions,
    )
  ).rows;
  if (!objects.length && !columns.length) return "BASELINE";
  if (objects.length === 3 && columns.length === 3) {
    const rows = (
      await connection.execute(
        "SELECT SCRIPT_SHA256 FROM EVOLUCIONES_NUCLEO WHERE ID=:id",
        { id: "001-caso-solicitud-item" },
        queryOptions,
      )
    ).rows;
    if (rows.length === 1 && rows[0].SCRIPT_SHA256 === hash) return "APPLIED";
  }
  return "PARTIAL_OR_DIFFERENT";
}

export async function verifyTarget(connection, schema, mode = "isolated-copy") {
  const row = (
    await connection.execute(
      "SELECT SYS_CONTEXT('USERENV','SESSION_USER') AS ACTOR, SYS_CONTEXT('USERENV','CURRENT_SCHEMA') AS SCHEMA FROM DUAL",
      {},
      queryOptions,
    )
  ).rows[0];
  if (
    row.ACTOR !== schema ||
    row.SCHEMA !== schema ||
    ["SYS", "SYSTEM"].includes(schema) ||
    (schema === "USRADMINBD" && mode !== "development")
  )
    throw caseError("REHEARSAL_IDENTITY_MISMATCH");
  const privileges = (
    await connection.execute(
      "SELECT PRIVILEGE FROM SESSION_PRIVS",
      {},
      queryOptions,
    )
  ).rows.map((r) => r.PRIVILEGE);
  if (
    !privileges.includes("CREATE TABLE") &&
    !privileges.includes("CREATE ANY TABLE")
  )
    throw caseError("REHEARSAL_PRIVILEGES_REQUIRED");
  const quota = (
    await connection.execute(
      "SELECT Q.MAX_BYTES,Q.BYTES FROM USER_TS_QUOTAS Q JOIN USER_USERS U ON U.DEFAULT_TABLESPACE=Q.TABLESPACE_NAME",
      {},
      queryOptions,
    )
  ).rows;
  if (
    !privileges.includes("UNLIMITED TABLESPACE") &&
    !quota.some((q) => q.MAX_BYTES === -1 || q.MAX_BYTES > q.BYTES)
  )
    throw caseError("REHEARSAL_QUOTA_REQUIRED");
  const deps = (
    await connection.execute(
      "SELECT COUNT(*) AS N FROM ALL_DEPENDENCIES WHERE OWNER=USER AND REFERENCED_OWNER='USRADMINBD'",
      {},
      queryOptions,
    )
  ).rows[0].N;
  if (deps && schema !== "USRADMINBD")
    throw caseError("REHEARSAL_SOURCE_DEPENDENCY");
}

export async function postcheck(connection, hash, increment = "001") {
  if ((await evolutionState(connection, hash, increment)) !== "APPLIED")
    throw caseError("REHEARSAL_PARTIAL");
  const invalid = (
    await connection.execute(
      "SELECT COUNT(*) AS N FROM USER_OBJECTS WHERE STATUS<>'VALID'",
      {},
      queryOptions,
    )
  ).rows[0].N;
  const badConstraints = (
    await connection.execute(
      "SELECT COUNT(*) AS N FROM USER_CONSTRAINTS WHERE STATUS<>'ENABLED' OR VALIDATED<>'VALIDATED'",
      {},
      queryOptions,
    )
  ).rows[0].N;
  const badIndexes = (
    await connection.execute(
      "SELECT COUNT(*) AS N FROM USER_INDEXES WHERE STATUS<>'VALID'",
      {},
      queryOptions,
    )
  ).rows[0].N;
  const relationNames =
    increment === "002"
      ? "'FK_SOL_DEF_AREA_REG','FK_ITEM_SVC_VER','FK_ENVIO_SOL','FK_REG_SOL'"
      : "'FK_SOL_CASO_AREA','FK_ITEMS_SOL_AREA','FK_ITEMS_ESTADO_AREA'";
  const relations = (
    await connection.execute(
      `SELECT COUNT(*) AS N FROM USER_CONSTRAINTS WHERE CONSTRAINT_TYPE='R' AND CONSTRAINT_NAME IN (${relationNames})`,
      {},
      queryOptions,
    )
  ).rows[0].N;
  if (
    invalid ||
    badConstraints ||
    badIndexes ||
    relations !== (increment === "002" ? 4 : 3)
  )
    throw caseError("REHEARSAL_POSTCHECK_FAILED");
  return { state: "APPLIED", hash };
}

export async function runRehearsal(pool, config, mode, prepared) {
  if (!["preflight", "apply", "postcheck"].includes(mode))
    throw caseError("REHEARSAL_MODE_INVALID");
  return withOracleConnection(pool, config.oracle, async (connection) => {
    await verifyTarget(connection, config.schema, config.mode);
    if (mode === "postcheck")
      return postcheck(connection, prepared.hash, prepared.increment);
    const state = await evolutionState(
      connection,
      prepared.hash,
      prepared.increment,
    );
    if (state !== "BASELINE")
      throw caseError(
        state === "APPLIED" ? "REHEARSAL_ALREADY_APPLIED" : "REHEARSAL_PARTIAL",
      );
    await connection.execute(prepared.pre, prepared.binds, queryOptions);
    if (mode === "preflight")
      return { state: "PREFLIGHT_OK", hash: prepared.hash };
    // The original block repeats prechecks and performs its own preservation checks
    // BEFORE writing the ledger. Oracle DDL commits cannot be undone by this helper.
    await connection.execute(prepared.block, prepared.binds, queryOptions);
    return postcheck(connection, prepared.hash, prepared.increment);
  });
}

export async function loadRehearsal(config, increment = "001") {
  if (!["001", "002"].includes(increment))
    throw caseError("REHEARSAL_INCREMENT_INVALID");
  if (
    increment === "002" &&
    config.mode === "development" &&
    config.evidence?.decision?.authorization !==
      "USER_AUTHORIZED_DEVELOPMENT_002"
  )
    throw caseError("DEVELOPMENT_AUTHORIZATION_REQUIRED");
  const file =
    increment === "001"
      ? sqlFile
      : new URL("./002-solicitudes-items.sql", import.meta.url);
  const prepared = prepareRehearsal(await readFile(file), config);
  return { ...prepared, increment };
}
