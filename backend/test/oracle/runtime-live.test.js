import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomInt } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import request from "supertest";
import { loadEnvFile } from "../../src/config/load-env.js";
import { createConfig } from "../../src/config/index.js";
import { createApp, createSeedFactory } from "../../src/app/create-app.js";
import { createSilentLogger } from "../../src/shared/logger.js";
import { sampleF171Attachment } from "../../src/infrastructure/demo/sample-f171.js";
import {
  createOraclePool,
  withOracleConnection,
  queryOptions,
} from "../../src/infrastructure/persistence/oracle/connection.js";
import { RelationalRuntimeRepository } from "../../src/infrastructure/persistence/oracle/relational/runtime-repository.js";
import {
  importRuntimeState,
  stateHash,
} from "../../src/infrastructure/persistence/oracle/relational/runtime-transfer.js";
import { verifyRuntimeEvolution } from "../../src/infrastructure/persistence/oracle/relational/runtime-migrations.js";

// Real SQL and constraints; each scenario commits only to its savepoint proxy.
// The outer real connection ALWAYS rolls back, including synthetic fixtures.
class RollbackRepository extends RelationalRuntimeRepository {
  constructor(pool, config, connection) {
    super(pool, config);
    this.connection = connection;
  }
  async unit(work) {
    await this.connection.execute(
      "SELECT REVISION,INICIALIZADO FROM APP_CONTROL WHERE ID=1 FOR UPDATE WAIT 15",
      {},
      queryOptions,
    );
    await this.connection.execute("SAVEPOINT API_OPERATION");
    const proxy = new Proxy(this.connection, {
      get: (target, key) => {
        if (key === "commit")
          return async () => {
            if (this.failCommit) throw new Error("TEST_COMMIT_FAILED");
          };
        const value = target[key];
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    try {
      const { rows } = await this.connection.execute(
        "SELECT REVISION,INICIALIZADO FROM APP_CONTROL WHERE ID=1",
        {},
        queryOptions,
      );
      return await work(proxy, rows[0]);
    } catch (error) {
      await this.connection.execute("ROLLBACK TO API_OPERATION");
      throw error;
    }
  }
  snapshot() {
    return this.read(this.connection);
  }
  check() {
    return this.connection.execute(
      "SELECT REVISION FROM APP_CONTROL WHERE ID=1",
      {},
      queryOptions,
    );
  }
}

const spoa = () =>
  "0" + Array.from({ length: 20 }, () => randomInt(10)).join("");
const mission = () => ({
  submissionId: randomUUID(),
  identifierType: "SPOA",
  spoa: spoa(),
  processReference: "Validación Oracle con rollback",
  delito: "Conducta ficticia",
  proceduralStage: "INVESTIGACION",
  hearingApplies: false,
  facts: "Hechos sintéticos",
  hypothesis: "Hipótesis sintética",
  requiredWork: "Verificar información ficticia",
  differentialApproach: { applies: false },
  priority: { type: "ORDINARIA" },
  persons: [{ alias: "Persona ficticia", relationship: "Procesado" }],
  documents: [{ type: "SOLICITUD_DEFENSA", reference: "ORACLE-ROLLBACK" }],
  service: "SVC_INV_VERIFICACION_TERRENO",
  region: "BOGOTA",
});
const victim = () => ({
  submissionId: randomUUID(),
  externalId: `ORACLE-ROLLBACK-${randomUUID()}`,
  law: "LEY_1448",
  service: "SVC_VIC_EVALUACION_PSICOLOGICA",
  region: "BOGOTA",
  caseData: {
    processReference: "Proceso ficticio de reparación",
    hearingApplies: true,
    factPlace: "Lugar ficticio",
    hearingDate: "2027-04-30",
    facts: "Hechos sintéticos para comprobar persistencia",
  },
  persons: [
    {
      alias: "Persona ficticia",
      type: "DIRECTA",
      relationship: "Víctima directa",
      familyGroup: "Familia ficticia",
      contact: { phone: "3000000000", email: "ficticio@example.invalid" },
    },
  ],
  documents: [{ type: "FORMATO_SOLICITUD", reference: "ORACLE-ROLLBACK" }],
});

test(
  "Oracle REAL 003: formularios completos y documentos, sin conservar datos de la prueba",
  { skip: process.env.SIGIP_ORACLE_RUNTIME_LIVE !== "true" },
  async (t) => {
    const env = {};
    loadEnvFile(process.env.SIGIP_ENV_FILE, env);
    const config = createConfig({
      ...env,
      NODE_ENV: "test",
      STORAGE_DRIVER: "oracle",
      ORACLE_SEED_DEMO: "true",
      ENABLE_DEMO_ACCOUNTS: "true",
      ENABLE_PROVISIONAL_RULES: "true",
    });
    const pool = await createOraclePool(config.oracle);
    try {
      await withOracleConnection(pool, config.oracle, async (connection) => {
        await verifyRuntimeEvolution(connection);
        const repository = new RollbackRepository(
          pool,
          config.oracle,
          connection,
        );
        const control = (
          await connection.execute(
            "SELECT INICIALIZADO FROM APP_CONTROL WHERE ID=1",
            {},
            queryOptions,
          )
        ).rows[0];
        if (!control.INICIALIZADO)
          await importRuntimeState(repository, createSeedFactory(config)(), {
            demoFixtures: true,
          });
        const initialHash = stateHash(await repository.snapshot());
        const app = createApp({
          config,
          repository,
          logger: createSilentLogger(),
          clock: () => "2026-12-02T14:00:00.000Z",
        });
        const login = async (userId) => ({
          Authorization: `Bearer ${(await request(app).post("/api/auth/demo-login").send({ userId }).expect(200)).body.accessToken}`,
        });
        const defender = await login("demo-defensor"),
          rjv = await login("demo-rjv"),
          pagInv = await login("demo-pag-investigacion"),
          pagVic = await login("demo-pag-victimas");
        const post = (area, item, action, headers, body = {}) =>
          request(app)
            .post(`/api/demo/${area}/items/${item}/${action}`)
            .set(headers)
            .send(body);
        const executor = async (item) => {
          const state = await repository.snapshot();
          const user = state.users.find((u) =>
            u.accounts.some((a) => a.executorId === item.assigneeId),
          );
          assert.ok(user, "Ejecutor sintético seleccionado por el servidor");
          return login(user.id);
        };

        await t.test("readiness Oracle y denegación anónima", async () => {
          assert.equal(
            (await request(app).get("/api/ready").expect(200)).body.checks
              .persistence,
            "oracle-transactional",
          );
          await request(app).get("/api/demo/bootstrap").expect(401);
          assert.equal(stateHash(await repository.snapshot()), initialHash);
        });

        await t.test(
          "Investigación multiítem: idempotencia, PDF, devolución y aprobación posterior",
          async () => {
            const file = sampleF171Attachment({ id: "ORACLE-ROLLBACK" });
            const body = {
              ...mission(),
              items: [
                { service: "SVC_INV_VERIFICACION_TERRENO", region: "BOGOTA" },
                { service: "SVC_INV_MEDICINA", region: "BOGOTA" },
              ],
              documents: [
                { type: "SOLICITUD_DEFENSA", reference: file.name, file },
              ],
            };
            const send = () =>
              request(app)
                .post("/api/demo/investigacion/solicitudes")
                .set(defender)
                .send(body);
            const created = (await send().expect(201)).body.request;
            assert.equal(
              (await send().expect(201)).body.request.id,
              created.id,
            );
            const item = created.items[0],
              who = await executor(item);
            assert.equal(created.items.length, 2);
            await post("investigacion", item.id, "iniciar", rjv).expect(403);
            await post("investigacion", item.id, "iniciar", who).expect(200);
            const delivery = {
              submissionId: randomUUID(),
              deliveryMode: "PDF",
              reference: "INFORME-ORACLE",
              file,
            };
            await post(
              "investigacion",
              item.id,
              "entregar",
              who,
              delivery,
            ).expect(200);
            await post("investigacion", item.id, "devolver-entrega", pagInv, {
              observation: "Corregir informe ficticio",
            }).expect(200);
            await post("investigacion", item.id, "entregar", who, {
              ...delivery,
              submissionId: randomUUID(),
            }).expect(200);
            const approved = await post(
              "investigacion",
              item.id,
              "aprobar-entrega",
              pagInv,
              {
                verificationReference: "CONSTANCIA-ROLLBACK",
                confirmReviewed: true,
              },
            ).expect(200);
            assert.equal(
              approved.body.request.items[0].status,
              "APROBADO_PENDIENTE_ENVIO",
            );
            const state = await repository.snapshot();
            const saved = state.requests.find((r) => r.id === created.id);
            assert.equal(saved.items[0].products.length, 2);
            assert.equal(
              saved.items[0].products[0].attachment.contentBase64,
              file.contentBase64,
            );
            assert.equal(
              state.requests.filter((r) => r.id === created.id).length,
              1,
            );
            const pdf = await request(app)
              .get(`/api/demo/investigacion/items/${item.id}/documentos/0`)
              .set(defender)
              .expect(200);
            assert.deepEqual(
              pdf.body,
              Buffer.from(file.contentBase64, "base64"),
            );
          },
        );

        await t.test(
          "Víctimas: corrección, versiones, aprobación previa y cierre F171 sin aprobación final",
          async () => {
            const body = victim();
            const created = (
              await request(app)
                .post("/api/demo/victimas/solicitudes")
                .set(rjv)
                .send(body)
                .expect(201)
            ).body.request;
            const id = created.items[0].id;
            assert.equal(created.items[0].assigneeId, null);
            await post("victimas", id, "devolver-solicitud", pagVic, {
              observation: "Ajustar relato ficticio",
            }).expect(200);
            await post("victimas", id, "corregir-reenviar", rjv, {
              caseData: {
                ...body.caseData,
                facts: "Relato ficticio corregido",
              },
              correctionSummary: "Se precisa relato",
            }).expect(200);
            const assigned = (
              await post("victimas", id, "aprobar-y-repartir", pagVic).expect(
                200,
              )
            ).body.request.items[0];
            const who = await executor(assigned);
            await post("victimas", id, "iniciar", who).expect(200);
            const file = sampleF171Attachment({ id: "ORACLE-F171-ROLLBACK" });
            const result = await post("victimas", id, "finalizar", who, {
              submissionId: randomUUID(),
              deliveryMode: "PDF",
              reference: "F171-ROLLBACK",
              file,
              f171: {
                reportNumber: "ORACLE-ROLLBACK",
                assessmentDate: "2026-12-02",
              },
            }).expect(200);
            assert.equal(result.body.request.items[0].status, "CERRADA");
            const product = result.body.request.items[0].products[0];
            const path = `/api/demo/victimas/items/${id}/productos/${product.id}/documento`;
            assert.deepEqual(
              (await request(app).get(path).set(rjv).expect(200)).body,
              Buffer.from(file.contentBase64, "base64"),
            );
            await request(app).get(path).set(pagVic).expect(403);
            const saved = (await repository.snapshot()).requests.find(
              (r) => r.id === created.id,
            );
            assert.equal(saved.versions.length, 2);
            assert.equal(
              saved.versions[0].data.caseData.facts,
              body.caseData.facts,
            );
          },
        );

        await t.test(
          "borrador, conflicto de revisión y rollback tras fallo de commit",
          async () => {
            const path = `/api/workspace/investigacion/drafts/${randomUUID()}`;
            await request(app)
              .put(path)
              .set(defender)
              .send({ revision: 0, data: { form: { spoa: spoa() } } })
              .expect(200);
            await request(app)
              .put(path)
              .set(defender)
              .send({ revision: 0, data: {} })
              .expect(409);
            await request(app).get(path).set(rjv).expect(403);
            const before = stateHash(await repository.snapshot());
            repository.failCommit = true;
            try {
              await request(app)
                .put(path)
                .set(defender)
                .send({ revision: 1, data: { form: {} } })
                .expect(500);
            } finally {
              repository.failCommit = false;
            }
            assert.equal(stateHash(await repository.snapshot()), before);
          },
        );

        await t.test(
          "FK del segundo ítem revierte cabecera, caso, primer ítem, auditoría y outbox",
          async () => {
            const before = stateHash(await repository.snapshot());
            await assert.rejects(
              repository.transaction((state) => {
                const source = structuredClone(
                  state.requests.find(
                    (r) => r.area === "INVESTIGACION" && r.versions?.length,
                  ),
                );
                source.id = `INV-2026-${randomInt(80000, 99999)}`;
                source.externalId = spoa();
                source.items = source.items.slice(0, 1).map((i) => ({
                  ...i,
                  id: randomUUID(),
                  timeline: [],
                  products: [],
                  assignment: null,
                  assigneeId: null,
                }));
                source.items.push({
                  ...structuredClone(source.items[0]),
                  id: randomUUID(),
                  service: "MISSING_ORACLE_SERVICE",
                });
                state.requests.unshift(source);
                state.audit.push({ type: "ROLLBACK_ONLY" });
              }),
              (error) => error.errorNum === 2291,
            );
            assert.equal(stateHash(await repository.snapshot()), before);
          },
        );

        await t.test(
          "historial protegido contra cambio por API y SQL directo",
          async () => {
            const before = stateHash(await repository.snapshot());
            await assert.rejects(
              repository.transaction((state) => {
                state.audit[0].type = "MODIFIED";
              }),
            );
            await assert.rejects(
              connection.execute("UPDATE APP_AUDITORIA SET ORDEN=ORDEN+1"),
              (error) => error.errorNum === 20001,
            );
            assert.equal(stateHash(await repository.snapshot()), before);
          },
        );
      });

      await t.test(
        "dos conexiones reales: el segundo escritor espera el bloqueo del primero",
        async () => {
          const one = await pool.getConnection(),
            two = await pool.getConnection();
          try {
            await one.execute(
              "SELECT REVISION FROM APP_CONTROL WHERE ID=1 FOR UPDATE WAIT 15",
            );
            let acquired = false;
            const pending = two
              .execute(
                "SELECT REVISION FROM APP_CONTROL WHERE ID=1 FOR UPDATE WAIT 15",
              )
              .then(() => {
                acquired = true;
              });
            await delay(100);
            assert.equal(acquired, false);
            await one.rollback();
            await pending;
            assert.equal(acquired, true);
          } finally {
            await one.rollback();
            await two.rollback();
            await one.close();
            await two.close();
          }
        },
      );
      assert.equal(pool.connectionsInUse, 0);
    } finally {
      await pool.close(0);
    }
  },
);
