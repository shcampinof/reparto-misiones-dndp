import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomInt } from "node:crypto";
import {
  createOraclePool,
  withOracleConnection,
  queryOptions,
} from "../../src/infrastructure/persistence/oracle/connection.js";
import { oracleUnitOfWork } from "../../src/infrastructure/persistence/oracle/relational/cases.js";
import { rehearsalConfig } from "../../src/infrastructure/persistence/oracle/evolution/rehearsal-config.js";
import {
  loadRehearsal,
  verifyTarget,
  postcheck,
} from "../../src/infrastructure/persistence/oracle/evolution/rehearsal.js";

test(
  "Oracle REAL relacional: persistencia, concurrencia, conflictos, rollback y rechazo antes de DDL",
  {
    skip:
      process.env.SIGIP_ORACLE_REHEARSAL_LIVE !== "true"
        ? "Requiere destino autorizado, configuración independiente y evolución aplicada"
        : false,
  },
  async () => {
    const config = rehearsalConfig(process.env.SIGIP_ORACLE_REHEARSAL_ENV);
    const prepared = await loadRehearsal(config);
    let pool = await createOraclePool(config.oracle);
    const work = (fn) => oracleUnitOfWork(pool, config.oracle, fn);
    const fixture = () => ({
      areaCode: "INV",
      identifierType: "SPOA",
      identifier:
        "0" + Array.from({ length: 20 }, () => randomInt(10)).join(""),
      publicKey: `SIGIP_TEST_${randomUUID()}`,
    });
    try {
      await withOracleConnection(pool, config.oracle, async (c) => {
        await verifyTarget(c, config.schema, config.mode);
        await postcheck(c, prepared.hash);
        const before = (
          await c.execute(
            "SELECT COUNT(*) AS N FROM USER_OBJECTS",
            {},
            queryOptions,
          )
        ).rows[0].N;
        await assert.rejects(
          c.execute(
            prepared.block,
            { ...prepared.binds, arg2: "NOT_CONFIRMED" },
            queryOptions,
          ),
          (e) => e.errorNum === 20038,
        );
        assert.equal(
          (
            await c.execute(
              "SELECT COUNT(*) AS N FROM USER_OBJECTS",
              {},
              queryOptions,
            )
          ).rows[0].N,
          before,
        );
      });
      const input = fixture();
      const created = await work((r) => r.create(input));
      assert.equal(created.IDENTIFIER, input.identifier);
      assert.deepEqual(
        await work((r) => r.findByPublicKey(input.publicKey)),
        created,
      );
      await pool.close(0);
      pool = await createOraclePool(config.oracle);
      assert.deepEqual(await work((r) => r.findByIdentity(input)), created);
      assert.deepEqual(await work((r) => r.createOrReuse(input)), created);
      const concurrent = fixture();
      const [a, b] = await Promise.all([
        work((r) => r.createOrReuse(concurrent)),
        work((r) =>
          r.createOrReuse({
            ...concurrent,
            publicKey: `SIGIP_TEST_${randomUUID()}`,
          }),
        ),
      ]);
      assert.deepEqual(a, b);
      assert.notEqual(
        (
          await work((r) =>
            r.create({
              ...input,
              areaCode: "VIC",
              publicKey: `SIGIP_TEST_${randomUUID()}`,
            }),
          )
        ).ID,
        created.ID,
      );
      await assert.rejects(
        work((r) =>
          r.createOrReuse({ ...input, identifier: fixture().identifier }),
        ),
        { code: "CASE_PUBLIC_KEY_CONFLICT" },
      );
      await assert.rejects(
        work((r) => r.create(input)),
        { code: "CASE_IDENTITY_CONFLICT" },
      );
      assert.equal(
        pool.connectionsInUse,
        0,
        "Conexiones devueltas tras conflictos",
      );
      const aborted = fixture();
      await assert.rejects(
        work(async (r) => {
          await r.create(aborted);
          throw new Error("TEST_ROLLBACK");
        }),
        /TEST_ROLLBACK/,
      );
      assert.equal(
        await work((r) => r.findByPublicKey(aborted.publicKey)),
        null,
      );
      await assert.rejects(
        work((r) => r.create({ ...fixture(), identifier: "invalid" })),
        { code: "CASE_SPOA_INVALID" },
      );
      assert.equal(
        pool.connectionsInUse,
        0,
        "Conexiones devueltas tras rollback y validacion fallida",
      );
      // Complete another operation after failures: connections have returned to the pool.
      assert.deepEqual(
        await work((r) => r.findByPublicKey(input.publicKey)),
        created,
      );
    } finally {
      await pool.close(0);
    }
    // Technical SIGIP_TEST_* fixtures remain for audit. No DELETE, master edits or seeds.
  },
);
