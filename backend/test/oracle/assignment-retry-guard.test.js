import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { retryOracleConfiguration } from "../../test-support/assignment-retry-live.js";

test("suite real de reintento: rechaza configuración del servicio y destino compartido sin conectar", (t) => {
  for (const file of [undefined, "/tmp/.env", "/tmp/.env.oracle"])
    assert.throws(
      () => retryOracleConfiguration(file),
      /RETRY_ISOLATED_CONFIG_REQUIRED/,
    );
  const dir = mkdtempSync(path.join(tmpdir(), "sigip-retry-guard-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "isolated-test.env");
  const env = {
    ORACLE_RETRY_TEST_ISOLATED: "true",
    ORACLE_RETRY_TEST_EXCLUSIVE: "true",
    ORACLE_RETRY_TEST_SCHEMA: "RETRY_TEST",
    ORACLE_USER: "RETRY_TEST",
    ORACLE_PASSWORD: "synthetic-test-only",
    ORACLE_CONNECT_STRING: "example.invalid/test",
  };
  const write = (values) =>
    writeFileSync(
      file,
      Object.entries(values)
        .map(([k, v]) => `${k}=${v}`)
        .join("\n"),
      { mode: 0o600 },
    );
  for (const changes of [
    { ORACLE_RETRY_TEST_SCHEMA: "USRADMINBD", ORACLE_USER: "USRADMINBD" },
    { ORACLE_RETRY_TEST_SCHEMA: "SYS", ORACLE_USER: "SYS" },
    { ORACLE_RETRY_TEST_SCHEMA: "OTHER" },
    { ORACLE_RETRY_TEST_ISOLATED: "false" },
    { ORACLE_RETRY_TEST_EXCLUSIVE: "false" },
  ]) {
    write({ ...env, ...changes });
    assert.throws(
      () => retryOracleConfiguration(file),
      /RETRY_ISOLATED_TARGET_REQUIRED/,
    );
  }
  write(env);
  const { config, schema } = retryOracleConfiguration(file);
  assert.equal(schema, "RETRY_TEST");
  assert.equal(config.storage.driver, "oracle");
  assert.equal(config.oracle.poolMax, 4);
});
