import path from "node:path";
import { createConfig } from "../../../config/index.js";
import { loadEnvFile } from "../../../config/load-env.js";
import {
  createOraclePool,
  queryOptions,
  withOracleConnection,
} from "./connection.js";
import { verifyRuntimeEvolution } from "./relational/runtime-migrations.js";
import { inspectOracleSchema } from "./inspect-schema.js";

if (process.env.SIGIP_ENV_FILE)
  loadEnvFile(path.resolve(process.env.SIGIP_ENV_FILE));
else {
  loadEnvFile(path.resolve(process.cwd(), "../.env"));
  loadEnvFile(path.resolve(process.cwd(), ".env"));
}

let pool;
try {
  const config = createConfig({ ...process.env, STORAGE_DRIVER: "oracle" });
  const command = process.argv[2] || "check";
  if (!["check", "inspect", "migrate", "init"].includes(command))
    throw new Error("ORACLE_COMMAND_INVALID");
  if (["migrate", "init"].includes(command)) {
    const error = new Error(
      "Use oracle:runtime; el aplicativo usa el núcleo relacional 001/002/003",
    );
    error.code = "ORACLE_RUNTIME_COMMAND_REQUIRED";
    throw error;
  }
  pool = await createOraclePool(config.oracle);
  const result =
    command === "inspect"
      ? await inspectOracleSchema(pool, config.oracle)
      : await withOracleConnection(pool, config.oracle, async (connection) => {
          await verifyRuntimeEvolution(connection);
          const state = await connection.execute(
            "SELECT REVISION,INICIALIZADO FROM APP_CONTROL WHERE ID=1",
            {},
            queryOptions,
          );
          if (!state.rows[0]?.INICIALIZADO)
            throw new Error("RUNTIME_IMPORT_REQUIRED");
          return {
            status: "CONECTADO",
            persistence: "oracle-relacional-003",
            thin: connection.thin,
            version: connection.oracleServerVersionString,
            ...state.rows[0],
          };
        });
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  // Driver error messages may contain connection details. Never print credentials.
  console.error(
    JSON.stringify({
      status: "PENDIENTE",
      code: error.code || error.name,
      ...(error.issues ? { missingConfiguration: error.issues } : {}),
    }),
  );
  process.exitCode = 1;
} finally {
  if (pool) await pool.close(0);
}
