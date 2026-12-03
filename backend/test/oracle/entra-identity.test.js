import test from "node:test";
import assert from "node:assert/strict";
import { OracleEntraIdentityRepository } from "../../src/infrastructure/persistence/oracle/entra-identity-repository.js";
import {
  entraMigrationDefinition,
  migrateEntraIdentity,
} from "../../src/infrastructure/persistence/oracle/entra-migration.js";
import { grantsForRole } from "../../src/modules/core/auth/capabilities.js";

function repository(userChanges = {}, profileChanges = {}) {
  const state = { closed: 0, rolledBack: 0, binds: null };
  const user = {
    id: "staff-01",
    enabled: true,
    fullName: "Persona de prueba",
    ...userChanges,
  };
  const account = {
    id: "profile-01",
    enabled: true,
    role: "rjv",
    area: "VICTIMAS",
    region: null,
    roleLabel: "Representante judicial",
    grants: grantsForRole("rjv", "VICTIMAS"),
    ...profileChanges,
  };
  const connection = {
    async execute(sql, binds) {
      if (sql.includes("JOIN APP_USUARIO")) {
        state.binds = binds;
        return {
          rows: [
            {
              ID: user.id,
              DATOS: JSON.stringify({ payload: { value: user } }),
            },
          ],
        };
      }
      if (sql.includes("FROM APP_PERFIL"))
        return {
          rows: [
            {
              ID: account.id,
              DATOS: JSON.stringify({ payload: account }),
              AREA: "VICTIMAS",
              ROL: "rjv",
              REGIONAL: null,
            },
          ],
        };
      return { rows: [] };
    },
    async rollback() {
      state.rolledBack++;
    },
    async close() {
      state.closed++;
    },
  };
  const pool = {
    async getConnection() {
      return connection;
    },
  };
  return {
    state,
    repo: new OracleEntraIdentityRepository(
      { pool, config: { callTimeout: 1000 } },
      { roleFlags: { rjv: true } },
    ),
  };
}

test("identidad Oracle usa tenant/oid enlazados y permisos del perfil local", async () => {
  const { repo, state } = repository();
  const result = await repo.resolve({
    tenantId: "tenant-test",
    objectId: "object-test",
  });
  assert.deepEqual(state.binds, {
    tenant: "tenant-test",
    subject: "object-test",
  });
  assert.equal(result.auth.sub, "staff-01");
  assert.equal(result.auth.role, "rjv");
  assert.equal(result.auth.area, "VICTIMAS");
  assert.equal(state.closed, 1);
  assert.equal(state.rolledBack, 1);
});

test("identidad Oracle rechaza usuario deshabilitado, perfil ajeno e incoherencia física/JSON y libera conexión", async () => {
  for (const [user, account, selected, expected] of [
    [{ enabled: false }, {}, undefined, "USER_NOT_AUTHORIZED"],
    [{ id: "demo-admin" }, {}, undefined, "USER_NOT_AUTHORIZED"],
    [{}, {}, "other-profile", "PROFILE_NOT_AUTHORIZED"],
    [{}, { enabled: false }, undefined, "PROFILE_NOT_AUTHORIZED"],
    [
      {},
      {
        grants: [
          {
            capability: "CONSULTAR_SOLICITUDES",
            validTo: "2020-01-01T00:00:00Z",
          },
        ],
      },
      undefined,
      "PROFILE_NOT_AUTHORIZED",
    ],
    [{}, { role: "administrador" }, undefined, undefined],
  ]) {
    const { repo, state } = repository(user, account);
    await assert.rejects(
      repo.resolve({ tenantId: "test", objectId: "test" }, selected),
      (e) =>
        expected ? e.code === expected : /integrity mismatch/.test(e.message),
    );
    assert.equal(state.closed, 1);
  }
});

test("004 requiere destino y hash explícitos antes de obtener conexión Oracle", async () => {
  const { hash } = await entraMigrationDefinition();
  const pool = {
    getConnection() {
      throw new Error("No debe conectar");
    },
  };
  for (const target of [
    { schema: "SYS", hash },
    { schema: "OTRO", hash },
    { schema: "APP", hash: "incorrect" },
  ])
    await assert.rejects(
      migrateEntraIdentity(pool, { user: "APP" }, target),
      /Indique --schema y --hash/,
    );
});
