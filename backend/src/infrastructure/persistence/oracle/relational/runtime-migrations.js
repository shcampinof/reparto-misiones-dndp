import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { queryOptions, withOracleConnection } from "../connection.js";
import { caseError } from "./cases.js";
import { runtimeModel } from "./runtime-model.js";

export const runtimeEvolutionId = "003-aplicativo-oracle";
const prerequisites = [
  ["001-caso-solicitud-item", "001-caso-solicitud-item.sql"],
  ["002-solicitudes-items", "002-solicitudes-items.sql"],
];
export async function runtimeMigrationDefinition() {
  const sql = await readFile(
    new URL("../evolution/003-aplicativo-oracle.sql", import.meta.url),
    "utf8",
  );
  return {
    hash: createHash("sha256").update(sql).digest("hex"),
    statements: sql
      .split(/^\/\s*$/m)
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

async function verifyPrerequisites(connection) {
  for (const [id, file] of prerequisites) {
    const content = await readFile(
      new URL(`../evolution/${file}`, import.meta.url),
    );
    const hash = createHash("sha256").update(content).digest("hex");
    const result = await connection.execute(
      "SELECT SCRIPT_SHA256 FROM EVOLUCIONES_NUCLEO WHERE ID=:id",
      { id },
      queryOptions,
    );
    if (result.rows[0]?.SCRIPT_SHA256 !== hash)
      throw caseError("RUNTIME_PREREQUISITE_MISMATCH");
  }
}

export async function verifyRuntimeEvolution(connection) {
  await verifyPrerequisites(connection);
  const definition = await runtimeMigrationDefinition();
  const result = await connection.execute(
    "SELECT SCRIPT_SHA256 FROM EVOLUCIONES_NUCLEO WHERE ID=:id",
    { id: runtimeEvolutionId },
    queryOptions,
  );
  if (result.rows[0]?.SCRIPT_SHA256 !== definition.hash)
    throw caseError("RUNTIME_EVOLUTION_REQUIRED");
}

export async function migrateRuntime(
  pool,
  config,
  { expectedSchema, expectedHash, apply = false } = {},
) {
  const definition = await runtimeMigrationDefinition();
  if (
    !expectedSchema ||
    expectedSchema !== config.user.toUpperCase() ||
    ["SYS", "SYSTEM"].includes(expectedSchema)
  )
    throw caseError("RUNTIME_TARGET_REQUIRED");
  if (expectedHash !== definition.hash)
    throw caseError("RUNTIME_HASH_REQUIRED");
  return withOracleConnection(pool, config, async (connection) => {
    const identity = await connection.execute(
      "SELECT SYS_CONTEXT('USERENV','SESSION_USER') AS U,SYS_CONTEXT('USERENV','CURRENT_SCHEMA') AS S FROM DUAL",
      {},
      queryOptions,
    );
    if (
      identity.rows[0].U !== expectedSchema ||
      identity.rows[0].S !== expectedSchema
    )
      throw caseError("RUNTIME_TARGET_MISMATCH");
    await verifyPrerequisites(connection);
    const existing = await connection.execute(
      "SELECT SCRIPT_SHA256 FROM EVOLUCIONES_NUCLEO WHERE ID=:id",
      { id: runtimeEvolutionId },
      queryOptions,
    );
    if (existing.rows.length) {
      if (existing.rows[0].SCRIPT_SHA256 !== definition.hash)
        throw caseError("RUNTIME_EVOLUTION_MISMATCH");
      return { status: "YA_APLICADA", hash: definition.hash };
    }
    const partial = await connection.execute(
      "SELECT OBJECT_NAME FROM USER_OBJECTS WHERE OBJECT_NAME LIKE 'APP\\_%' ESCAPE '\\'",
      {},
      queryOptions,
    );
    const columns = await connection.execute(
      "SELECT COLUMN_NAME FROM USER_TAB_COLUMNS WHERE TABLE_NAME IN ('SOLICITUDES','ITEMS_SOLICITUD') AND COLUMN_NAME LIKE 'APP\\_%' ESCAPE '\\'",
      {},
      queryOptions,
    );
    if (partial.rows.length || columns.rows.length)
      throw caseError("RUNTIME_PARTIAL_EVOLUTION_REVIEW_REQUIRED");
    const invalid = await connection.execute(
      "SELECT OBJECT_NAME FROM USER_OBJECTS WHERE STATUS<>'VALID'",
      {},
      queryOptions,
    );
    if (invalid.rows.length) throw caseError("RUNTIME_INVALID_OBJECTS");
    if (!apply)
      return {
        status: "PREVERIFICADO",
        hash: definition.hash,
        statements: definition.statements.length,
      };
    // DDL commits implicitly. Never retry a partially applied evolution or
    // swallow ORA-00955. No DROP/TRUNCATE or changes to frozen 001/002.
    for (const statement of definition.statements)
      await connection.execute(statement);
    const post = await connection.execute(
      "SELECT OBJECT_NAME FROM USER_OBJECTS WHERE STATUS<>'VALID'",
      {},
      queryOptions,
    );
    if (post.rows.length) throw caseError("RUNTIME_POSTCHECK_INVALID_OBJECTS");
    const tables = await connection.execute(
      "SELECT TABLE_NAME FROM USER_TABLES WHERE TABLE_NAME LIKE 'APP\\_%' ESCAPE '\\'",
      {},
      queryOptions,
    );
    if (tables.rows.length !== runtimeModel.length + 1)
      throw caseError("RUNTIME_POSTCHECK_TABLE_COUNT");
    await connection.execute(
      "INSERT INTO EVOLUCIONES_NUCLEO (ID,SCRIPT_SHA256) VALUES (:id,:hash)",
      { id: runtimeEvolutionId, hash: definition.hash },
      queryOptions,
    );
    await connection.commit();
    return {
      status: "APLICADA",
      hash: definition.hash,
      tables: tables.rows.length,
    };
  });
}
