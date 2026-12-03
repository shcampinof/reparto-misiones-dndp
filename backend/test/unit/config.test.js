import assert from "node:assert/strict";
import test from "node:test";
import { ConfigurationError, createConfig } from "../../src/config/index.js";
const oracleEnv = {
  ORACLE_USER: "TEST",
  ORACLE_PASSWORD: "synthetic-test-only",
  ORACLE_CONNECT_STRING: "example.invalid/test",
};

test("desarrollo genera un secreto efimero cuando no se configura JWT", () => {
  const config = createConfig({ ...oracleEnv, NODE_ENV: "development" });
  assert.equal(config.environment, "development");
  assert.equal(config.auth.ephemeralJwtSecret, true);
  assert.equal(config.auth.demoEnabled, false);
  assert.ok(config.auth.jwtSecret.length >= 32);
});

test("produccion exige un secreto robusto", () => {
  assert.throws(
    () => createConfig({ NODE_ENV: "production" }),
    (error) =>
      error instanceof ConfigurationError &&
      error.issues.includes("JWT_SECRET es obligatorio en produccion"),
  );
});

test("produccion rechaza cuentas demo", () => {
  assert.throws(
    () =>
      createConfig({
        NODE_ENV: "production",
        JWT_SECRET: "x".repeat(32),
        ENABLE_DEMO_ACCOUNTS: "true",
        DEMO_ADMIN_PASSWORD: "solo-prueba",
      }),
    (error) =>
      error instanceof ConfigurationError &&
      error.issues.includes(
        "ENABLE_DEMO_ACCOUNTS no puede habilitarse en produccion",
      ),
  );
});

test("produccion permite exclusivamente el modo demo explícito para el Space", () => {
  const config = createConfig({
    NODE_ENV: "production",
    STORAGE_DRIVER: "memory",
    PORT: "7860",
    HOST: "0.0.0.0",
    DEMO_MODE: "true",
    DEMO_RESET_ON_START: "true",
    JWT_SECRET: "s".repeat(32),
    STATIC_DIR: "/app/public",
  });
  assert.equal(config.auth.demoEnabled, true);
  assert.equal(config.demoResetOnStart, true);
  assert.equal(config.port, 7860);
  assert.equal(config.host, "0.0.0.0");
  assert.equal(config.staticDir, "/app/public");
  assert.deepEqual(config.corsOrigins, []);
});

test("los perfiles conservadores de presentación pueden ocultarse por configuración", () => {
  const config = createConfig({
    ...oracleEnv,
    NODE_ENV: "development",
    ENABLE_ROLE_GESTOR_OPERATIVO_REGIONAL: "false",
    ENABLE_ROLE_GESTOR_CENTRAL_EXCEPCIONES: "false",
    ENABLE_ROLE_DEFENSOR_REGIONAL: "false",
  });
  assert.equal(config.auth.roleFlags.gestor_operativo_regional, false);
  assert.equal(config.auth.roleFlags.gestor_central_excepciones, false);
  assert.equal(config.auth.roleFlags.defensor_regional, false);
  assert.equal(config.auth.roleFlags.coordinador, undefined);
  assert.equal(config.auth.roleFlags.administrativo_delegado, undefined);
  assert.equal(config.auth.roleFlags.pag_unidad_operativa, undefined);
});

test("Oracle es el único motor del aplicativo y una caída no habilita SQLite", () => {
  assert.equal(createConfig({ ...oracleEnv }).storage.driver, "oracle");
  assert.throws(() => createConfig({}), ConfigurationError);
  assert.throws(
    () => createConfig({ STORAGE_DRIVER: "sqlite" }),
    (e) =>
      e.issues.includes(
        "SQLite sólo se admite en pruebas automatizadas; el aplicativo usa Oracle",
      ),
  );
  assert.equal(
    createConfig({ NODE_ENV: "test", STORAGE_DRIVER: "sqlite" }).storage.driver,
    "sqlite",
  );
});

test("Entra en producción no exige JWT_SECRET y valida sus tres identificadores", () => {
  const env = {
    ...oracleEnv,
    NODE_ENV: "production",
    AUTH_PROVIDER: "entra",
    ENTRA_TENANT_ID: "11111111-1111-4111-8111-111111111111",
    ENTRA_API_CLIENT_ID: "22222222-2222-4222-8222-222222222222",
    ENTRA_FRONTEND_CLIENT_ID: "33333333-3333-4333-8333-333333333333",
  };
  const config = createConfig(env);
  assert.equal(config.port, 7860);
  assert.equal(config.auth.jwtSecret, "");
  assert.equal(config.auth.ephemeralJwtSecret, false);
  assert.throws(
    () => createConfig({ ...env, ENTRA_API_CLIENT_ID: "" }),
    ConfigurationError,
  );
  assert.throws(
    () => createConfig({ ...env, DEMO_MODE: "true" }),
    ConfigurationError,
  );
});

test("TLS exige ambas rutas y confianza de proxy explícita", () => {
  for (const overrides of [
    { HTTPS_KEY_PATH: "/tmp/key" },
    { TRUST_PROXY: "true" },
    { TRUST_PROXY: "1" },
    { TRUST_PROXY: "0.0.0.0/0" },
    {
      HTTPS_KEY_PATH: "/tmp/key",
      HTTPS_CERT_PATH: "/tmp/cert",
      TRUST_PROXY: "127.0.0.1",
    },
  ])
    assert.throws(
      () => createConfig({ NODE_ENV: "test", ...overrides }),
      ConfigurationError,
    );
  assert.deepEqual(
    createConfig({ NODE_ENV: "test", TRUST_PROXY: "127.0.0.1/32,::1/128" })
      .trustProxy,
    ["127.0.0.1/32", "::1/128"],
  );
});
