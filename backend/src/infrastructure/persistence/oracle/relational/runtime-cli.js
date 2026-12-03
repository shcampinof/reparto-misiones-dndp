import path from "node:path";
import { loadEnvFile } from "../../../../config/load-env.js";
import { createConfig } from "../../../../config/index.js";
import { createOraclePool, withOracleConnection } from "../connection.js";
import { RelationalRuntimeRepository } from "./runtime-repository.js";
import {
  migrateRuntime,
  verifyRuntimeEvolution,
} from "./runtime-migrations.js";
import {
  readSqliteTransfer,
  importRuntimeState,
  stateManifest,
} from "./runtime-transfer.js";

let pool;
try {
  if (!process.env.SIGIP_ENV_FILE) throw new Error("SIGIP_ENV_FILE_REQUIRED");
  const env = {};
  loadEnvFile(path.resolve(process.env.SIGIP_ENV_FILE), env);
  const config = createConfig({ ...env, STORAGE_DRIVER: "oracle" });
  const [command, source] = process.argv.slice(2);
  if (!["preflight", "migrate", "import", "verify"].includes(command))
    throw new Error("RUNTIME_COMMAND_INVALID");
  pool = await createOraclePool(config.oracle);
  const repository = new RelationalRuntimeRepository(pool, config.oracle);
  let result;
  if (["preflight", "migrate"].includes(command)) {
    result = await migrateRuntime(pool, config.oracle, {
      expectedSchema: process.env.ORACLE_RUNTIME_SCHEMA,
      expectedHash: process.env.ORACLE_RUNTIME_SQL_SHA256,
      apply: command === "migrate",
    });
  } else if (command === "import") {
    if (!source) throw new Error("SQLITE_SOURCE_REQUIRED");
    const transfer = await readSqliteTransfer(path.resolve(source));
    result = await importRuntimeState(repository, transfer.state, {
      demoFixtures: config.oracle.seedDemo && config.auth.demoEnabled,
    });
  } else {
    await withOracleConnection(pool, config.oracle, verifyRuntimeEvolution);
    await repository.check();
    result = {
      status: "VERIFICADO",
      current: stateManifest(await repository.snapshot()),
    };
    if (source) {
      const transfer = await readSqliteTransfer(path.resolve(source));
      if (transfer.manifest.sha256 !== result.current.sha256)
        throw new Error("TRANSFER_SOURCE_CHANGED_OR_DIFFERENT");
      result.sourceMatches = true;
    }
  }
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(
    JSON.stringify({
      status: "ERROR",
      code:
        error.code ||
        (/^[A-Z][A-Z0-9_]+$/.test(error.message) ? error.message : error.name),
      ...(error.issues ? { configuration: error.issues } : {}),
    }),
  );
  process.exitCode = 1;
} finally {
  if (pool) await pool.close(0);
}
