import path from "node:path";
import { loadEnvFile } from "../src/config/load-env.js";
import { createConfig } from "../src/config/index.js";

export function retryOracleConfiguration(file) {
  if (!file || [".env", ".env.oracle"].includes(path.basename(file)))
    throw new Error("RETRY_ISOLATED_CONFIG_REQUIRED");
  const env = {};
  loadEnvFile(path.resolve(file), env); // Do not inherit service credentials.
  const schema = env.ORACLE_RETRY_TEST_SCHEMA;
  if (
    env.ORACLE_RETRY_TEST_ISOLATED !== "true" ||
    env.ORACLE_RETRY_TEST_EXCLUSIVE !== "true" ||
    !schema ||
    !/^[A-Z][A-Z0-9_]{0,29}$/.test(schema) ||
    ["SYS", "SYSTEM", "USRADMINBD"].includes(schema) ||
    schema !== env.ORACLE_USER
  )
    throw new Error("RETRY_ISOLATED_TARGET_REQUIRED");
  const config = createConfig({
    ...env,
    NODE_ENV: "test",
    STORAGE_DRIVER: "oracle",
    AUTH_PROVIDER: "demo",
    JWT_SECRET: "isolated-oracle-retry-test-secret-at-least-32-characters",
    ENABLE_DEMO_ACCOUNTS: "true",
    ENABLE_PROVISIONAL_RULES: "true",
    ORACLE_SEED_DEMO: "true",
    ORACLE_POOL_MIN: "0",
    ORACLE_POOL_MAX: "4",
  });
  return { config, schema };
}
