import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { AppError } from "../../../shared/errors.js";
import { queryOptions, withOracleConnection } from "./connection.js";
import { verifyRuntimeEvolution } from "./relational/runtime-migrations.js";

export const entraEvolutionId = "004-identidad-entra";

export async function entraMigrationDefinition() {
  const sql = await readFile(
    new URL("./evolution/004-identidad-entra.sql", import.meta.url),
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

export async function verifyEntraEvolution(connection) {
  const definition = await entraMigrationDefinition();
  const result = await connection.execute(
    "SELECT SCRIPT_SHA256 FROM EVOLUCIONES_NUCLEO WHERE ID=:id",
    { id: entraEvolutionId },
    queryOptions,
  );
  if (result.rows[0]?.SCRIPT_SHA256 !== definition.hash)
    throw new AppError(
      503,
      "ENTRA_IDENTITY_MIGRATION_REQUIRED",
      "Falta aplicar o verificar la evolución 004 de identidad institucional",
    );
}

export async function migrateEntraIdentity(
  pool,
  config,
  { schema, hash, apply = false },
) {
  const definition = await entraMigrationDefinition();
  if (
    !schema ||
    schema !== config.user.toUpperCase() ||
    ["SYS", "SYSTEM"].includes(schema) ||
    hash !== definition.hash
  )
    throw new Error(
      "Indique --schema y --hash verificados para la evolución 004",
    );
  return withOracleConnection(pool, config, async (connection) => {
    const identity = await connection.execute(
      "SELECT SYS_CONTEXT('USERENV','SESSION_USER') AS U,SYS_CONTEXT('USERENV','CURRENT_SCHEMA') AS S FROM DUAL",
      {},
      queryOptions,
    );
    if (identity.rows[0].U !== schema || identity.rows[0].S !== schema)
      throw new Error("El esquema no corresponde al destino solicitado");
    await verifyRuntimeEvolution(connection);
    const existing = await connection.execute(
      "SELECT SCRIPT_SHA256 FROM EVOLUCIONES_NUCLEO WHERE ID=:id",
      { id: entraEvolutionId },
      queryOptions,
    );
    if (existing.rows.length) {
      await verifyEntraEvolution(connection);
      return { status: "YA_APLICADA", hash: definition.hash };
    }
    const partial = await connection.execute(
      "SELECT TABLE_NAME FROM USER_TABLES WHERE TABLE_NAME='APP_IDENTIDAD_ENTRA'",
      {},
      queryOptions,
    );
    if (partial.rows.length)
      throw new Error(
        "Existe una evolución parcial; revisar con DBA antes de continuar",
      );
    if (!apply) return { status: "PREVERIFICADA", hash: definition.hash };
    for (const statement of definition.statements)
      await connection.execute(statement);
    await connection.execute(
      "INSERT INTO EVOLUCIONES_NUCLEO (ID,SCRIPT_SHA256) VALUES (:id,:hash)",
      { id: entraEvolutionId, hash: definition.hash },
      queryOptions,
    );
    await connection.commit();
    return { status: "APLICADA", hash: definition.hash };
  });
}
