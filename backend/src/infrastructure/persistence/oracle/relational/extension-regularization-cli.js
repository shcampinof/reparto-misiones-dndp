import path from "node:path";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { loadEnvFile } from "../../../../config/load-env.js";
import { createConfig } from "../../../../config/index.js";
import {
  createOraclePool,
  withOracleConnection,
  queryOptions,
} from "../connection.js";
import { verifyRuntimeEvolution } from "./runtime-migrations.js";
import { RelationalRuntimeRepository } from "./runtime-repository.js";
import {
  planExtensionRegularization,
  applyExtensionRegularization,
} from "../../../../modules/investigacion/extension-regularization.js";

// Explicit QA maintenance only. No migration, import, seed or auto-configuration.
let pool;
try {
  const [command, configFile, planFile, operationId, actor] =
    process.argv.slice(2);
  if (!["plan", "apply"].includes(command) || !configFile)
    throw new Error("EXTENSION_REGULARIZATION_ARGUMENTS_REQUIRED");
  if ([".env", ".env.oracle"].includes(path.basename(configFile)))
    throw new Error("EXTENSION_REGULARIZATION_SEPARATE_CONFIG_REQUIRED");
  const env = {};
  loadEnvFile(path.resolve(configFile), env);
  const config = createConfig({ ...env, STORAGE_DRIVER: "oracle" });
  if (
    !env.ORACLE_REGULARIZATION_SCHEMA ||
    env.ORACLE_REGULARIZATION_SCHEMA !== config.oracle.user.toUpperCase() ||
    ["SYS", "SYSTEM"].includes(env.ORACLE_REGULARIZATION_SCHEMA)
  )
    throw new Error("EXTENSION_REGULARIZATION_TARGET_REQUIRED");
  if (command === "apply" && (!planFile || !operationId || !actor))
    throw new Error("EXTENSION_REGULARIZATION_APPLY_CONTEXT_REQUIRED");
  pool = await createOraclePool(config.oracle);
  const targetHash = await withOracleConnection(
    pool,
    config.oracle,
    async (connection) => {
      await verifyRuntimeEvolution(connection);
      const { rows } = await connection.execute(
        "SELECT SYS_CONTEXT('USERENV','SESSION_USER') U,SYS_CONTEXT('USERENV','CURRENT_SCHEMA') S,SYS_CONTEXT('USERENV','DB_UNIQUE_NAME') D,SYS_CONTEXT('USERENV','SERVICE_NAME') V FROM DUAL",
        {},
        queryOptions,
      );
      if (
        rows[0].U !== env.ORACLE_REGULARIZATION_SCHEMA ||
        rows[0].S !== rows[0].U
      )
        throw new Error("EXTENSION_REGULARIZATION_TARGET_MISMATCH");
      return createHash("sha256").update(JSON.stringify(rows[0])).digest("hex");
    },
  );
  const repository = new RelationalRuntimeRepository(pool, config.oracle);
  if (command === "plan") {
    console.log(
      JSON.stringify(
        {
          targetHash,
          plan: planExtensionRegularization(
            await repository.snapshot(),
            "INV-2026-00106",
          ),
        },
        null,
        2,
      ),
    );
  } else {
    const reviewed = JSON.parse(await readFile(path.resolve(planFile), "utf8"));
    if (
      reviewed.targetHash !== targetHash ||
      reviewed.plan.requestId !== "INV-2026-00106"
    )
      throw new Error("EXTENSION_REGULARIZATION_TARGET_MISMATCH");
    console.log(
      JSON.stringify(
        await applyExtensionRegularization(repository, reviewed.plan, {
          operationId,
          actor,
          at: new Date().toISOString(),
        }),
      ),
    );
  }
} catch (error) {
  console.error(
    JSON.stringify({
      status: "ERROR",
      code:
        error.code ||
        (/^[A-Z_]+$/.test(error.message) ? error.message : error.name),
    }),
  );
  process.exitCode = 1;
} finally {
  if (pool) await pool.close(0);
}
