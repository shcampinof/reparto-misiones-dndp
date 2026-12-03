import test from "node:test";
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../src/app/create-app.js";
import { createSilentLogger } from "../../src/shared/logger.js";
import {
  createOraclePool,
  withOracleConnection,
  queryOptions,
} from "../../src/infrastructure/persistence/oracle/connection.js";
import { RelationalRuntimeRepository } from "../../src/infrastructure/persistence/oracle/relational/runtime-repository.js";
import { verifyRuntimeEvolution } from "../../src/infrastructure/persistence/oracle/relational/runtime-migrations.js";
import { stateHash } from "../../src/infrastructure/persistence/oracle/relational/runtime-transfer.js";
import { attemptsFor } from "../../src/modules/assignment/attempts.js";
import { retryOracleConfiguration } from "../../test-support/assignment-retry-live.js";

// No DDL, import, seed or simulated commit. Only an already provisioned,
// initialized, exclusive synthetic schema can opt in. Fixtures remain auditable.
class ControlledRepository extends RelationalRuntimeRepository {
  async write(connection, before, after) {
    await super.write(connection, before, after);
    if (this.failWrite) throw new Error("TEST_AFTER_SQL_WRITE");
    if (this.pauseWrite) {
      const pause = this.pauseWrite;
      this.pauseWrite = null;
      pause.entered.resolve();
      await pause.release.promise;
    }
  }
}

test(
  "Oracle REAL aislado: cola y reintento, persistencia, permisos, concurrencia y rollback",
  {
    skip: process.env.SIGIP_ORACLE_RETRY_LIVE !== "true",
    timeout: 60000,
  },
  async (t) => {
    const { config, schema } = retryOracleConfiguration(
      process.env.SIGIP_ORACLE_RETRY_ENV_FILE,
    );
    let pool, readPool, originals, repository, pause;
    try {
      pool = await createOraclePool(config.oracle);
      await withOracleConnection(pool, config.oracle, async (connection) => {
        const identity = (
          await connection.execute(
            "SELECT SYS_CONTEXT('USERENV','SESSION_USER') U,SYS_CONTEXT('USERENV','CURRENT_SCHEMA') S FROM DUAL",
            {},
            queryOptions,
          )
        ).rows[0];
        assert.equal(identity.U, schema);
        assert.equal(identity.S, schema);
        await verifyRuntimeEvolution(connection);
      });
      repository = new ControlledRepository(pool, config.oracle);
      await repository.check();
      readPool = await createOraclePool({ ...config.oracle, poolMax: 1 });
      const reader = new RelationalRuntimeRepository(readPool, config.oracle);
      const current = await reader.snapshot();
      assert.ok(
        current.provisionalRules &&
          current.provisionalRules.operationalEnabled !== false,
      );
      originals = structuredClone(
        current.professionals.filter((p) => p.area === "INVESTIGACION"),
      );
      assert.ok(
        originals.some((p) => p.specialties.includes("ESP_INV_BALISTICA")),
      );
      await repository.transaction((state) => {
        for (const p of state.professionals.filter(
          (p) => p.area === "INVESTIGACION",
        ))
          p.available = false;
      });
      const instant = "2026-12-02T14:00:00.000Z";
      const app = createApp({
        config,
        repository,
        logger: createSilentLogger(),
        clock: () => instant,
      });
      const defender = {
        Authorization: `Bearer ${(await request(app).post("/api/auth/demo-login").send({ userId: "demo-defensor" }).expect(200)).body.accessToken}`,
      };
      const operator = {
        Authorization: `Bearer ${jwt.sign(
          {
            sub: "retry-oracle-synthetic-operator",
            role: "perfil-prueba",
            area: "INVESTIGACION",
            grants: [
              "REINTENTAR_REPARTO_EXCEPCION",
              "CONSULTAR_SOLICITUDES",
            ].map((capability) => ({
              capability,
              area: "INVESTIGACION",
              scopeType: "AREA",
              validFrom: "2026-01-01T00:00:00Z",
            })),
          },
          config.auth.jwtSecret,
          { expiresIn: "1h" },
        )}`,
      };
      const created = (
        await request(app)
          .post("/api/demo/investigacion/solicitudes")
          .set(defender)
          .send({
            submissionId: randomUUID(),
            identifierType: "SPOA",
            spoa:
              "0" + Array.from({ length: 20 }, () => randomInt(10)).join(""),
            processReference: "ORACLE-RETRY-SYNTHETIC",
            delito: "Prueba sintética",
            proceduralStage: "INVESTIGACION",
            hearingApplies: false,
            facts: "Hechos sintéticos",
            hypothesis: "Hipótesis sintética",
            requiredWork: "Trabajo sintético",
            differentialApproach: { applies: false },
            priority: { type: "ORDINARIA" },
            persons: [
              { alias: "Persona sintética", relationship: "Procesado" },
            ],
            documents: [
              { type: "SOLICITUD_DEFENSA", reference: "ORACLE-RETRY-TEST" },
            ],
            service: "SVC_INV_ANALISIS_BALISTICO",
            region: "CUNDINAMARCA",
          })
          .expect(201)
      ).body.request.items[0];
      const id = created.id;
      const itemIn = (state) =>
        state.requests.flatMap((r) => r.items).find((i) => i.id === id);
      const payload = {
        submissionId: randomUUID(),
        reason: "Cambio de fixture autorizado en aislamiento",
        supportReference: "ORACLE-RETRY-TEST",
      };
      const send = (who, body = payload) =>
        request(app)
          .post(`/api/demo/investigacion/items/${id}/repartir`)
          .set(who)
          .send(body);
      await t.test(
        "sin candidato, exclusiones y permiso denegado sin mutación",
        async () => {
          assert.equal(created.status, "PENDIENTE_EXCEPCION");
          assert.ok(created.assignment.evaluated.every((c) => !c.eligible));
          const before = stateHash(await reader.snapshot());
          await send(defender).expect(403);
          await send(operator).expect(409); // No eligibility change.
          assert.equal(stateHash(await reader.snapshot()), before);
        },
      );
      await repository.transaction((state) => {
        const p = state.professionals.find(
          (p) =>
            p.area === "INVESTIGACION" &&
            p.specialties.includes("ESP_INV_BALISTICA"),
        );
        p.available = true;
        if (!p.coverages.includes("CUNDINAMARCA"))
          p.coverages.push("CUNDINAMARCA");
      });
      await t.test(
        "fallo después de SQL revierte estado, explicación, auditoría, clave y avisos",
        async () => {
          const before = stateHash(await reader.snapshot());
          repository.failWrite = true;
          try {
            await send(operator).expect(500);
          } finally {
            repository.failWrite = false;
          }
          assert.equal(stateHash(await reader.snapshot()), before);
        },
      );
      await t.test(
        "dos sesiones, persistencia desde otro pool y reintentos sin doble asignación",
        async () => {
          pause = {
            entered: Promise.withResolvers(),
            release: Promise.withResolvers(),
          };
          repository.pauseWrite = pause;
          const first = send(operator).then((r) => {
            pause.entered.resolve();
            return r;
          });
          await pause.entered.promise;
          const originalGet = pool.getConnection.bind(pool),
            lock = Promise.withResolvers();
          pool.getConnection = async () => {
            const c = await originalGet();
            return new Proxy(c, {
              get(target, key) {
                if (key === "execute")
                  return (sql, ...args) => {
                    if (
                      sql.includes("FROM APP_CONTROL") &&
                      sql.includes("FOR UPDATE")
                    )
                      lock.resolve();
                    return target.execute(sql, ...args);
                  };
                const value = target[key];
                return typeof value === "function" ? value.bind(target) : value;
              },
            });
          };
          let finished = false;
          const second = send(operator, {
            ...payload,
            submissionId: randomUUID(),
          }).then((r) => {
            finished = true;
            return r;
          });
          await lock.promise;
          assert.equal(finished, false);
          pause.release.resolve();
          assert.deepEqual(
            (await Promise.all([first, second])).map((r) => r.status),
            [200, 409],
          );
          const state = await reader.snapshot(),
            item = itemIn(state);
          assert.equal(item.status, "ASIGNADA");
          assert.equal(attemptsFor(item).length, 2);
          assert.deepEqual(attemptsFor(item)[0], created.assignmentAttempts[0]);
          assert.equal(
            item.timeline.filter((e) => e.to === "ASIGNADA").length,
            1,
          );
          const fingerprint = stateHash(state);
          await send(operator).expect(200);
          assert.equal(stateHash(await reader.snapshot()), fingerprint);
          assert.equal(
            state.outbox.filter(
              (e) => e.itemId === id && e.type === "MISION_ASIGNADA",
            ).length,
            1,
          );
        },
      );
    } catch (error) {
      if (error.errorNum)
        throw new Error(`ORACLE_RETRY_VALIDATION_${error.errorNum}`);
      throw error;
    } finally {
      pause?.release.resolve();
      if (originals && repository)
        await repository.transaction((state) => {
          for (const original of originals)
            Object.assign(
              state.professionals.find((p) => p.id === original.id),
              {
                available: original.available,
                coverages: original.coverages,
              },
            );
        });
      if (readPool) await readPool.close(0);
      if (pool) await pool.close(0);
    }
  },
);
