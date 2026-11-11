import test from "node:test";
import assert from "node:assert/strict";
import {
  oracleUnitOfWork,
  validateCase,
} from "../../src/infrastructure/persistence/oracle/relational/cases.js";
import { relationalPool } from "../../test-support/relational-oracle.js";
const config = { callTimeout: 1000 };
const input = {
  areaCode: "INV",
  identifierType: "SPOA",
  identifier: "000000000000000000001",
  publicKey: "SIGIP_TEST_case",
};
const uow = (pool, work) => oracleUnitOfWork(pool, config, work);

test("CASOS contrato: commit, nueva conexión, claves y ceros preservados", async () => {
  const pool = relationalPool();
  const row = await uow(pool, (r) => r.create(input));
  assert.equal(row.IDENTIFIER, input.identifier);
  assert.equal(row.ID, "1");
  assert.deepEqual(
    await uow(pool, (r) => r.findByPublicKey(input.publicKey)),
    row,
  );
  assert.deepEqual(await uow(pool, (r) => r.findByIdentity(input)), row);
  assert.equal(pool.connections.length, 3);
  for (const c of pool.connections)
    assert.deepEqual(c.events.slice(-3), ["COMMIT", "ROLLBACK", "CLOSE"]);
});
test("CASOS contrato: reintento y dos conexiones concurrentes conservan una clave estable", async () => {
  const pool = relationalPool();
  const [a, b] = await Promise.all([
    uow(pool, (r) => r.createOrReuse(input)),
    uow(pool, (r) =>
      r.createOrReuse({ ...input, publicKey: "SIGIP_TEST_other" }),
    ),
  ]);
  assert.deepEqual(a, b);
  assert.equal(pool.rows.length, 1);
  assert.deepEqual(await uow(pool, (r) => r.createOrReuse(input)), a);
});
test("CASOS contrato: áreas separadas y conflicto de clave pública explícito", async () => {
  const pool = relationalPool();
  await uow(pool, (r) => r.create(input));
  const vic = await uow(pool, (r) =>
    r.create({ ...input, areaCode: "VIC", publicKey: "SIGIP_TEST_vic" }),
  );
  assert.equal(vic.AREA_CODE, "VIC");
  await assert.rejects(
    uow(pool, (r) =>
      r.createOrReuse({ ...input, identifier: "000000000000000000002" }),
    ),
    { code: "CASE_PUBLIC_KEY_CONFLICT" },
  );
  await assert.rejects(
    uow(pool, (r) => r.create(input)),
    { code: "CASE_IDENTITY_CONFLICT" },
  );
  assert.equal(pool.rows.length, 2);
});
test("CASOS contrato: rollback de unidad completa y de fallo al confirmar, libera conexión", async () => {
  const pool = relationalPool();
  await assert.rejects(
    uow(pool, async (r) => {
      await r.create(input);
      throw new Error("ABORT");
    }),
    /ABORT/,
  );
  assert.equal(pool.rows.length, 0);
  assert.deepEqual(pool.connections[0].events.slice(-2), ["ROLLBACK", "CLOSE"]);
  pool.failCommit = true;
  await assert.rejects(
    uow(pool, (r) => r.create(input)),
    /COMMIT_FAILED/,
  );
  assert.equal(pool.rows.length, 0);
  assert.equal(pool.connections[1].events.at(-1), "CLOSE");
});
test("CASOS contrato: valida texto SPOA, tipo, área y no consume INSERT ante error", async () => {
  for (const identifier of [
    123,
    "1",
    "00000000000000000000a",
    " 000000000000000000001",
  ])
    assert.throws(() => validateCase({ ...input, identifier }));
  assert.throws(() => validateCase({ ...input, identifierType: "OTRO" }));
  const pool = relationalPool();
  await assert.rejects(
    uow(pool, (r) => r.create({ ...input, areaCode: "UNKNOWN" })),
    { code: "CASE_AREA_UNAVAILABLE" },
  );
  assert.equal(pool.rows.length, 0);
  assert.equal(pool.connections[0].events.at(-1), "CLOSE");
});
