import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { createConfig } from "../../src/config/index.js";
import { loadEnvFile } from "../../src/config/load-env.js";
import { createOraclePool } from "../../src/infrastructure/persistence/oracle/connection.js";
import { RelationalRuntimeRepository } from "../../src/infrastructure/persistence/oracle/relational/runtime-repository.js";
import { assertStateHistory } from "../../src/infrastructure/persistence/state-integrity.js";
import { addTermDays } from "../../src/modules/core/calendars/terms.js";
import { createDemoService } from "../../src/modules/demo/service.js";

assert.ok(
  process.argv[2],
  "Indique la configuración privada del Linux de pruebas",
);
const env = { ...process.env, ENABLE_AAJ_WORKFLOW: "true" };
loadEnvFile(resolve(process.argv[2]), env);
const config = createConfig(env);
assert.equal(config.storage.driver, "oracle");
assert.equal(config.environment, "development");
assert.ok(config.auth.demoEnabled && config.missionPolicy.operationalTiming);
const pool = await createOraclePool(config.oracle);
const storage = new RelationalRuntimeRepository(pool, config.oracle);
const date = "2026-12-04";
const clock = () => `${date}T15:00:00.000Z`;
const { calendar } = config.missionPolicy;
const future = (days) => addTermDays(date, days, "HABILES", calendar);
const reference = "AAJ_VALIDACION_DEF_20261204";

function identifier() {
  const value =
    BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 16)}`) % 10n ** 16n;
  return `00000${String(value).padStart(16, "0")}`;
}

function fieldIntake(extra = {}) {
  return {
    submissionId: randomUUID(),
    spoa: identifier(),
    mission: {
      line: "DEFENSA_TECNICA",
      matter: "PENAL",
      program: "Prueba AAJ-PXX",
      stage: "Investigación",
    },
    processReference: reference,
    delito: "Conducta ficticia",
    facts: "Caso sintético",
    hypothesis: "Prueba",
    requiredWork: "Verificar el término",
    persons: [{ alias: "Persona ficticia", relationship: "Procesado/a" }],
    documents: [{ type: "SOLICITUD_DEFENSA", reference }],
    service: "SVC_INV_VERIFICACION_TERRENO",
    region: "BOGOTA",
    ...extra,
  };
}

function victimsIntake(region, extra = {}) {
  return {
    submissionId: randomUUID(),
    externalId: identifier(),
    mission: {
      line: "VICTIMAS",
      matter: "CIVIL",
      program: "Prueba AAJ-PXX",
      stage: "Peritaje",
    },
    law: "LEY_1448",
    region,
    service: "SVC_VIC_EVALUACION_PSICOLOGICA",
    caseData: { processReference: reference, facts: "Caso sintético" },
    persons: [
      {
        alias: "Persona ficticia",
        type: "DIRECTA",
        familyGroup: "PRUEBA",
        contact: { phone: "0000000000" },
      },
    ],
    documents: [{ type: "F163", reference }],
    ...extra,
  };
}

try {
  await storage.unit(async (connection) => {
    const initial = await storage.read(connection);
    let state = structuredClone(initial);
    await storage.lockCounters(connection, state);
    const ids = [];
    const auth = (id, region) => {
      const { accounts } = initial.users.find((user) => user.id === id);
      return { ...accounts[0], sub: id, ...(region && { region }) };
    };
    const defender = auth("demo-defensor");
    const pag = auth("demo-pag-investigacion");
    const rjv = auth("demo-rjv");
    const victimsPag = auth("demo-pag-victimas");
    const service = (entries = []) =>
      createDemoService({
        repository: {
          snapshot: () => storage.read(connection),
          async transaction(work) {
            const draft = structuredClone(state);
            const result = await work(draft);
            assertStateHistory(state, draft);
            await storage.write(connection, state, draft);
            state = draft;
            return structuredClone(result);
          },
        },
        clock,
        missionPolicy: config.missionPolicy,
        filePolicy: config.files,
        assignmentNovelties: { version: "QA-NOVEDADES-20261204", entries },
      });
    const app = service();
    const create = async (api, actor, intake) => {
      const created = await api.createMission(actor, intake);
      ids.push(created.id);
      assert.equal(created.items[0].status, "PENDIENTE_VERIFICACION");
      return created;
    };
    const verify = (api, actor, request) =>
      api.missionAction(
        actor,
        request.area.toLowerCase(),
        request.items[0].id,
        "verificar",
        { confirmed: true, submissionId: randomUUID() },
      );
    const scheduled = (professionalId, days) => ({
      professionalId,
      startsOn: future(days),
      endsOn: null,
      reference,
    });
    const reason = (request, id) =>
      request.items[0].assignment.evaluated.find(
        (entry) => entry.candidateId === id,
      ).exclusions;
    try {
      const ordinary = await create(app, defender, fieldIntake());
      assert.equal(ordinary.assignmentDueDate, future(3));
      const ordinaryAssigned = await verify(app, pag, ordinary);
      assert.equal(ordinaryAssigned.items[0].dueDate, future(25));

      const utility = await create(
        app,
        defender,
        fieldIntake({
          service: "SVC_INV_ANALISIS_DATOS",
          priority: {
            type: "UTILIDAD_PUBLICA",
            reason: "Utilidad pública de prueba",
            support: reference,
          },
        }),
      );
      assert.equal(
        (await verify(app, pag, utility)).items[0].dueDate,
        future(25),
      );

      await assert.rejects(
        app.createMission(
          defender,
          fieldIntake({
            missionUrgency: { type: "ORDEN_JUDICIAL", deadline: future(1) },
          }),
        ),
        { code: "MISSION_PRIORITY_EVIDENCE" },
      );
      const urgent = await create(
        app,
        defender,
        fieldIntake({
          missionUrgency: {
            type: "ORDEN_JUDICIAL",
            deadline: future(1),
            reference,
          },
        }),
      );
      assert.equal(urgent.assignmentDueAt, clock());
      assert.equal(urgent.assignmentDueDate, date);
      const judicial = await verify(app, pag, urgent);
      assert.equal(judicial.items[0].dueDate, future(1));
      assert.equal(judicial.items[0].termSnapshot.standardDueDate, future(25));
      assert.equal(judicial.items[0].missionTerm.source, "ORDEN_JUDICIAL");

      const immediate = await create(
        app,
        rjv,
        victimsIntake("BOGOTA", {
          missionUrgency: { type: "DERECHOS_HUMANOS", reference },
        }),
      );
      assert.equal(immediate.assignmentDueAt, clock());
      assert.equal(
        (await verify(app, victimsPag, immediate)).items[0].dueDate,
        future(45),
      );

      const fieldSchedule = service([
        scheduled("inv-demo-01", 25),
        scheduled("inv-demo-02", 26),
      ]);
      const novelty = await create(fieldSchedule, defender, fieldIntake());
      const ranked = await verify(fieldSchedule, pag, novelty);
      assert.equal(ranked.items[0].assigneeId, "inv-demo-02");
      assert.ok(
        reason(ranked, "inv-demo-01").some((value) =>
          value.includes("25 días hábiles"),
        ),
      );
      assert.ok(
        !reason(ranked, "inv-demo-02").some((value) =>
          value.includes("novedad administrativa"),
        ),
      );
      assert.equal(
        ranked.items[0].assignment.noveltyScheduleVersion,
        "QA-NOVEDADES-20261204",
      );

      const expertSchedule = service([scheduled("per-demo-psi-01", 45)]);
      const expert = await create(expertSchedule, rjv, victimsIntake("BOGOTA"));
      const expertRanked = await verify(expertSchedule, victimsPag, expert);
      assert.ok(
        reason(expertRanked, "per-demo-psi-01").some((value) =>
          value.includes("45 días hábiles"),
        ),
      );

      const catalog = await app.bootstrap(rjv);
      assert.ok(
        catalog.catalogs.missionVictimRegions.some(
          ({ id }) => id === "ATLANTICO",
        ),
      );
      await assert.rejects(
        app.createMission(rjv, victimsIntake("REGION_INEXISTENTE")),
      );
      const atl = await create(app, rjv, victimsIntake("ATLANTICO"));
      await assert.rejects(verify(app, victimsPag, atl), {
        code: "MISSION_ACTION_FORBIDDEN",
      });
      const rankedAtl = await verify(
        app,
        auth("demo-pag-victimas", "ATLANTICO"),
        atl,
      );
      assert.equal(rankedAtl.items[0].status, "PENDIENTE_EXCEPCION");
      assert.ok(
        reason(rankedAtl, "per-demo-psi-01").some((value) =>
          value.includes("Cobertura territorial"),
        ),
      );
      const readback = await storage.read(connection);
      assert.ok(
        ids.every((id) =>
          readback.requests.some((request) => request.id === id),
        ),
      );
      const historical = new Set(ids);
      assert.ok(
        isDeepStrictEqual(
          readback.requests.filter(({ id }) => !historical.has(id)),
          initial.requests,
        ),
        "Las misiones anteriores deben conservar sus datos y reglas",
      );
      console.log(
        "Oracle comprobó plazos 3/25/45, prioridad inmediata, orden judicial, novedades 25/45 y radicación Atlántico con elegibilidad independiente.",
      );
    } finally {
      await connection.rollback();
    }
    const reverted = await storage.read(connection);
    assert.ok(
      ids.every(
        (id) => !reverted.requests.some((request) => request.id === id),
      ),
    );
    console.log(
      "Transacciones de prueba revertidas y registros anteriores verificados.",
    );
  });
} finally {
  await pool.close(0);
}
