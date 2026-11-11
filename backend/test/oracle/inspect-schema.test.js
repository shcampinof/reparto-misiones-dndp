import test from "node:test";
import assert from "node:assert/strict";
import { inspectOracleSchema } from "../../src/infrastructure/persistence/oracle/inspect-schema.js";

function inspectionPool(fail = false) {
  const events = [];
  const connection = {
    oracleServerVersionString: "test-double",
    async execute(sql) {
      events.push(sql);
      if (sql.includes("FROM USER_TAB_COLUMNS") && fail)
        throw Object.assign(new Error("dictionary unavailable"), {
          code: "TEST_DICTIONARY_FAILURE",
        });
      if (sql.includes("SESSION_USER"))
        return { rows: [{ SESSION_USER: "TEST", CURRENT_SCHEMA: "TEST" }] };
      return { rows: [{ TABLE_NAME: "EXISTING_SYSTEM" }] };
    },
    async rollback() {
      events.push("ROLLBACK");
    },
    async close() {
      events.push("CLOSE");
    },
  };
  return { events, getConnection: async () => connection };
}

test("Oracle: inspección incluye tablas ajenas sin leer datos ni ejecutar DDL/DML", async () => {
  const pool = inspectionPool();
  const result = await inspectOracleSchema(pool, { callTimeout: 1000 });
  assert.equal(result.status, "INSPECCIONADO");
  assert.equal(result.tables[0].TABLE_NAME, "EXISTING_SYSTEM");
  assert.deepEqual(result.identity, {
    SESSION_USER: "TEST",
    CURRENT_SCHEMA: "TEST",
  });
  assert.deepEqual(pool.events.slice(0, 2), [
    "ALTER SESSION SET TIME_ZONE = '+00:00'",
    "SET TRANSACTION READ ONLY",
  ]);
  const selects = pool.events.filter((sql) => sql.startsWith("SELECT"));
  assert.equal(selects.length, 6);
  for (const sql of selects) {
    assert.match(sql, /FROM (?:DUAL|USER_)/);
    assert.doesNotMatch(
      sql,
      /SELECT \*|CONTENIDO|DATOS|TRIGGER_BODY|DATA_DEFAULT/,
    );
  }
  assert.ok(
    pool.events.every(
      (sql) =>
        !/^(CREATE|INSERT|UPDATE|DELETE|MERGE|DROP|TRUNCATE|COMMIT)\b/.test(
          sql,
        ),
    ),
  );
  assert.deepEqual(pool.events.slice(-2), ["ROLLBACK", "CLOSE"]);
});

test("Oracle: fallo de inspección se propaga y devuelve la conexión sin confirmar", async () => {
  const pool = inspectionPool(true);
  await assert.rejects(
    inspectOracleSchema(pool, { callTimeout: 1000 }),
    (error) => error.code === "TEST_DICTIONARY_FAILURE",
  );
  assert.deepEqual(pool.events.slice(-2), ["ROLLBACK", "CLOSE"]);
  assert.ok(!pool.events.includes("COMMIT"));
});
