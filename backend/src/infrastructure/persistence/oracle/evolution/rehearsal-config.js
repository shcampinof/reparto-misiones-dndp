import path from "node:path";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { loadEnvFile } from "../../../../config/load-env.js";
import { createConfig } from "../../../../config/index.js";
import { caseError } from "../relational/cases.js";

export function rehearsalConfig(file) {
  if (!file || [".env", ".env.oracle"].includes(path.basename(file)))
    throw caseError("REHEARSAL_SEPARATE_CONFIG_REQUIRED");
  const env = {};
  loadEnvFile(path.resolve(file), env); // Never inherit the service's secrets/config.
  const schema = env.ORACLE_REHEARSAL_SCHEMA;
  if (
    !schema ||
    !/^[A-Z][A-Z0-9_]{0,29}$/.test(schema) ||
    ["SYS", "SYSTEM", "USRADMINBD"].includes(schema) ||
    schema !== env.ORACLE_USER
  )
    throw caseError("REHEARSAL_SCHEMA_INVALID");
  for (const key of [
    "ORACLE_REHEARSAL_AUTHORIZATION",
    "ORACLE_REHEARSAL_BACKUP_EVIDENCE",
    "ORACLE_REHEARSAL_RESTORE_EVIDENCE",
  ])
    if (!env[key]?.trim()) throw caseError("REHEARSAL_EVIDENCE_REQUIRED");
  if (
    env.ORACLE_REHEARSAL_ISOLATED !== "true" ||
    env.ORACLE_REHEARSAL_WRITERS_STOPPED !== "true" ||
    env.ORACLE_ALLOW_EXISTING_SCHEMA !== "false" ||
    env.ORACLE_SEED_DEMO !== "false" ||
    env.ENABLE_DEMO_ACCOUNTS !== "false"
  )
    throw caseError("REHEARSAL_CONFIRMATIONS_REQUIRED");
  if (!/^[a-f0-9]{64}$/.test(env.ORACLE_REHEARSAL_SQL_SHA256 ?? ""))
    throw caseError("REHEARSAL_HASH_REQUIRED");
  const proofs = {};
  for (const [name, key] of Object.entries({
    authorization: "ORACLE_REHEARSAL_AUTHORIZATION",
    backup: "ORACLE_REHEARSAL_BACKUP_EVIDENCE",
    restore: "ORACLE_REHEARSAL_RESTORE_EVIDENCE",
  })) {
    if (
      !path.isAbsolute(env[key]) ||
      path.resolve(env[key]) === path.resolve(file)
    )
      throw caseError("REHEARSAL_EVIDENCE_FILE_REQUIRED");
    let content;
    try {
      content = readFileSync(env[key]);
    } catch {
      throw caseError("REHEARSAL_EVIDENCE_FILE_REQUIRED");
    }
    if (!content.length) throw caseError("REHEARSAL_EVIDENCE_FILE_REQUIRED");
    proofs[name] = {
      file: env[key],
      sha256: createHash("sha256").update(content).digest("hex"),
    };
  }
  const config = createConfig({
    ...env,
    NODE_ENV: "test",
    STORAGE_DRIVER: "oracle",
  });
  return {
    oracle: config.oracle,
    schema,
    hash: env.ORACLE_REHEARSAL_SQL_SHA256,
    evidence: proofs,
  };
}
