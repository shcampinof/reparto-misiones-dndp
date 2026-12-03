import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createDemoSeed } from "../../src/infrastructure/demo/seeds.js";
import {
  runtimeSchemaStatements,
  runtimeModel,
} from "../../src/infrastructure/persistence/oracle/relational/runtime-model.js";
import {
  runtimeMigrationDefinition,
  migrateRuntime,
} from "../../src/infrastructure/persistence/oracle/relational/runtime-migrations.js";
import {
  validateTransferState,
  stateHash,
} from "../../src/infrastructure/persistence/oracle/relational/runtime-transfer.js";

test("003 amplía el núcleo relacional, conserva 001/002 y no crea otro núcleo SIGIP", async () => {
  const definition = await runtimeMigrationDefinition();
  assert.deepEqual(
    definition.statements.map((s) => s.replace(/^--[^\n]*\n/gm, "").trim()),
    runtimeSchemaStatements(),
  );
  assert.ok(runtimeModel.some((m) => m.table === "APP_ASIGNACION"));
  const sql = definition.statements.join("\n");
  assert.doesNotMatch(
    sql,
    /\b(?:DROP|TRUNCATE)\b|CREATE TABLE SIGIP_|CREATE TABLE APP_(?:CASO|SOLICITUD|ITEM_SOLICITUD)\b/,
  );
  assert.match(sql, /REFERENCES SOLICITUDES\(CLAVE_PUBLICA\)/);
  assert.match(sql, /REFERENCES ITEMS_SOLICITUD\(CLAVE_PUBLICA\)/);
  for (const [file, hash] of [
    [
      "001-caso-solicitud-item.sql",
      "c1ed4a5216e22bdc1c339b71199efc270bc13c9a0aa0b29e657db016e12dc576",
    ],
    [
      "002-solicitudes-items.sql",
      "48dc313429556f69f8c3d5168f4f559b2104b07db9c092bc67c05e052ed3e981",
    ],
  ]) {
    const data = await readFile(
      new URL(
        `../../src/infrastructure/persistence/oracle/evolution/${file}`,
        import.meta.url,
      ),
    );
    assert.equal(createHash("sha256").update(data).digest("hex"), hash);
  }
});

test("transferencia conserva personas, documentos, versiones y orden; huella independiente del orden de claves", () => {
  const state = createDemoSeed();
  const manifest = validateTransferState(state);
  assert.equal(manifest.sha256, stateHash(structuredClone(state)));
  assert.equal(stateHash({ a: 1, b: [2, 3] }), stateHash({ b: [2, 3], a: 1 }));
  assert.notEqual(stateHash({ b: [2, 3] }), stateHash({ b: [3, 2] }));
  const changed = structuredClone(state);
  changed.requests.push(structuredClone(changed.requests[0]));
  assert.throws(() => validateTransferState(changed), {
    code: "TRANSFER_REQUEST_INVALID",
  });
});

test("003 rechaza destino/hash incorrectos antes de obtener una conexión", async () => {
  const pool = {
    getConnection() {
      throw new Error("SHOULD_NOT_CONNECT");
    },
  };
  await assert.rejects(migrateRuntime(pool, { user: "TEST" }), {
    code: "RUNTIME_TARGET_REQUIRED",
  });
  await assert.rejects(
    migrateRuntime(
      pool,
      { user: "TEST" },
      { expectedSchema: "TEST", expectedHash: "0".repeat(64) },
    ),
    { code: "RUNTIME_HASH_REQUIRED" },
  );
});
