import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createOraclePool } from "../connection.js";
import { rehearsalConfig } from "./rehearsal-config.js";
import { loadRehearsal, runRehearsal, evolutionState } from "./rehearsal.js";
import { withOracleConnection } from "../connection.js";

let pool, fd, config, prepared;
const report = {
  at: new Date().toISOString(),
  mode: process.argv[2],
  status: "STARTED",
};
try {
  // Evidence is append-only JSONL: an interrupted process leaves STARTED as evidence.
  const target = path.resolve(process.argv[3] || "");
  if (
    !process.argv[3] ||
    !path.isAbsolute(process.argv[3]) ||
    target.startsWith(
      fileURLToPath(new URL("../../../../../../", import.meta.url)),
    )
  )
    throw Object.assign(new Error(), {
      code: "REHEARSAL_EXTERNAL_REPORT_REQUIRED",
    });
  fd = fs.openSync(target, "wx", 0o600);
  fs.writeSync(fd, JSON.stringify(report) + "\n");
  fs.fsyncSync(fd);
  if (!["preflight", "apply", "postcheck"].includes(report.mode))
    throw Object.assign(new Error(), { code: "REHEARSAL_MODE_INVALID" });
  config = rehearsalConfig(process.env.SIGIP_ORACLE_REHEARSAL_ENV);
  prepared = await loadRehearsal(config, process.argv[4] || "001");
  report.increment = prepared.increment;
  report.schema = config.schema;
  report.executionMode = config.mode;
  report.hash = prepared.hash;
  report.evidence = config.evidence;
  pool = await createOraclePool(config.oracle);
  report.result = await runRehearsal(pool, config, report.mode, prepared);
  report.status = "OK";
} catch (error) {
  report.status = "FAILED";
  report.code = error.code || error.name;
  if (pool && prepared) {
    try {
      report.observedState = await withOracleConnection(
        pool,
        config.oracle,
        (c) => evolutionState(c, prepared.hash, prepared.increment),
      );
    } catch {
      report.observedState = "UNKNOWN_REQUIRES_REVIEW";
    }
  }
  process.exitCode = 1;
} finally {
  if (pool) {
    try {
      await pool.close(0);
    } catch {
      report.status = "FAILED";
      report.closeFailed = true;
      process.exitCode = 1;
    }
  }
  if (fd !== undefined) {
    fs.writeSync(fd, JSON.stringify(report) + "\n");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
  }
  console.log(
    JSON.stringify({
      status: report.status,
      code: report.code,
      result: report.result,
      observedState: report.observedState,
    }),
  );
}
