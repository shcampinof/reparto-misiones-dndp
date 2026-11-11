import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  normalizeSubmission,
  submissionFingerprint,
  RelationalRequests,
  writeSubmission,
} from "../../src/infrastructure/persistence/oracle/relational/requests.js";
import {
  prepareRehearsal,
  loadRehearsal,
  evolutionState,
} from "../../src/infrastructure/persistence/oracle/evolution/rehearsal.js";
const input = {
  areaCode: "INV",
  actor: "SIGIP_TEST_ACTOR",
  submissionKey: "SIGIP_TEST_ENVIO",
  case: { identifierType: "SPOA", identifier: "000000000000000000001" },
  requesterKey: "SIGIP_TEST_DEF",
  items: [
    { number: 1, serviceCode: "SIGIP_TEST_SVC", serviceVersion: 1 },
    { number: 2, serviceCode: "SIGIP_TEST_SVC", serviceVersion: 1 },
  ],
};
test("solicitudes: huella determinista sin clave de envio ni UUIDs aleatorios", () => {
  assert.deepEqual(normalizeSubmission(input), input);
  assert.equal(
    submissionFingerprint(input),
    submissionFingerprint({ ...input, submissionKey: "OTHER" }),
  );
  assert.notEqual(
    submissionFingerprint(input),
    submissionFingerprint({ ...input, requesterKey: "OTHER" }),
  );
  assert.notEqual(
    submissionFingerprint(input),
    submissionFingerprint({ ...input, items: input.items.slice(0, 1) }),
  );
});
test("solicitudes: no permite estados, ejecutor, items vacios, orden invalido o SPOA numerico", () => {
  for (const value of [
    { ...input, status: "ASIGNADA" },
    { ...input, items: [] },
    { ...input, items: [{ ...input.items[0], number: 2 }] },
    { ...input, items: [{ ...input.items[0], assignee: "x" }] },
    { ...input, case: { identifierType: "SPOA", identifier: 123 } },
  ])
    assert.throws(() => normalizeSubmission(value));
});
test("solicitudes contrato: reintento devuelve original; contenido distinto es conflicto", async () => {
  const calls = [];
  const c = {
    async execute(sql) {
      calls.push(sql);
      if (sql.startsWith("SELECT AREA_ID")) return { rows: [{ AREA_ID: 12 }] };
      if (sql.startsWith("INSERT INTO ENVIOS_SOL"))
        throw Object.assign(new Error(), { errorNum: 1 });
      if (sql.startsWith("SELECT HUELLA"))
        return {
          rows: [
            { HUELLA: submissionFingerprint(input), CLAVE_SOL: "original" },
          ],
        };
      throw Error("unexpected");
    },
  };
  const r = new RelationalRequests(c);
  r.findByPublicKey = async (area, key) => ({ area, key });
  assert.deepEqual(await r.createSubmission(input), {
    area: "INV",
    key: "original",
  });
  await assert.rejects(
    r.createSubmission({ ...input, requesterKey: "changed" }),
    { code: "REQUEST_IDEMPOTENCY_CONFLICT" },
  );
  assert.ok(calls.every((s) => !s.startsWith("INSERT INTO CASOS")));
});
test("solicitudes contrato: error tras reserva revierte y libera sin commit", async () => {
  const calls = [];
  const c = {
    async execute(sql) {
      calls.push(sql);
      if (sql.startsWith("ALTER SESSION")) return {};
      if (sql.startsWith("SELECT AREA_ID")) return { rows: [{ AREA_ID: 123 }] };
      if (sql.startsWith("INSERT INTO ENVIOS_SOL")) return {};
      if (sql.includes("FROM DEFENSORES")) return { rows: [] };
      throw Error("unexpected");
    },
    async rollback() {
      calls.push("ROLLBACK");
    },
    async close() {
      calls.push("CLOSE");
    },
    async commit() {
      calls.push("COMMIT");
    },
  };
  await assert.rejects(
    writeSubmission(
      { getConnection: async () => c },
      { callTimeout: 1000 },
      input,
    ),
    { code: "REQUEST_REQUESTER_INVALID" },
  );
  assert.deepEqual(calls.slice(-2), ["ROLLBACK", "CLOSE"]);
  assert.ok(!calls.includes("COMMIT"));
});
test("evolucion 002: preflight separado, hash, autorizacion especifica y prerequisito inmutable", async () => {
  const bytes = readFileSync(
    new URL(
      "../../src/infrastructure/persistence/oracle/evolution/002-solicitudes-items.sql",
      import.meta.url,
    ),
  );
  const cfg = {
    schema: "USRADMINBD",
    mode: "development",
    hash: createHash("sha256").update(bytes).digest("hex"),
    evidence: {
      decision: { authorization: "USER_AUTHORIZED_DEVELOPMENT_002" },
    },
  };
  const p = await loadRehearsal(cfg, "002");
  assert.equal(p.increment, "002");
  assert.ok(
    p.pre.includes(
      "c1ed4a5216e22bdc1c339b71199efc270bc13c9a0aa0b29e657db016e12dc576",
    ),
  );
  assert.ok(!p.pre.includes("ddl('ALTER TABLE"));
  await assert.rejects(
    loadRehearsal(
      {
        ...cfg,
        evidence: {
          decision: { authorization: "USER_AUTHORIZED_DEVELOPMENT_001" },
        },
      },
      "002",
    ),
    { code: "DEVELOPMENT_AUTHORIZATION_REQUIRED" },
  );
  assert.throws(
    () => prepareRehearsal(Buffer.concat([bytes, Buffer.from(" ")]), cfg),
    { code: "REHEARSAL_HASH_MISMATCH" },
  );
  const original = readFileSync(
    new URL(
      "../../src/infrastructure/persistence/oracle/evolution/001-caso-solicitud-item.sql",
      import.meta.url,
    ),
  );
  assert.equal(
    createHash("sha256").update(original).digest("hex"),
    "c1ed4a5216e22bdc1c339b71199efc270bc13c9a0aa0b29e657db016e12dc576",
  );
});

test("evolucion 002: detecta DDL parcial aunque sólo cambió nulabilidad", async () => {
  const c = {
    async execute(sql) {
      return { rows: sql.includes("COUNT(*)") ? [{ N: 1 }] : [] };
    },
  };
  assert.equal(
    await evolutionState(c, "0".repeat(64), "002"),
    "PARTIAL_OR_DIFFERENT",
  );
});
