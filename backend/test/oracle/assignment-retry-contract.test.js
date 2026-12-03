import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import { encodeState } from "../../src/infrastructure/persistence/oracle/codec.js";
import { fixture, at } from "../../test-support/extension-delivery.js";
import {
  attemptsFor,
  preservePreviousExplanation,
} from "../../src/modules/assignment/attempts.js";

const body = (suffix = "1") => ({
  submissionId: `intake-${suffix}`,
  identifierType: "SPOA",
  spoa: `0000160000492026${suffix.padStart(5, "0")}`,
  processReference: "Caso sintético",
  delito: "Conducta sintética",
  proceduralStage: "INVESTIGACION",
  hearingApplies: false,
  facts: "Hechos sintéticos",
  hypothesis: "Hipótesis sintética",
  requiredWork: "Trabajo sintético",
  differentialApproach: { applies: false },
  priority: { type: "ORDINARIA" },
  persons: [{ alias: "Persona sintética", relationship: "Procesado" }],
  documents: [{ type: "SOLICITUD_DEFENSA", reference: "REF-TEST" }],
  service: "SVC_INV_ANALISIS_BALISTICO",
  region: "CUNDINAMARCA",
});
const retryBody = (id = "retry-1") => ({
  submissionId: id,
  reason: "Cambio verificado de cobertura",
  supportReference: "CAMBIO-TEST-1",
});
const find = (state, id) =>
  state.requests.flatMap((r) => r.items).find((i) => i.id === id);
async function authorized(f, { region = null, expires = null } = {}) {
  const token = (
    await f.login("demo-gestor-central-excepciones")
  ).Authorization.slice(7);
  const claims = jwt.decode(token);
  delete claims.exp;
  delete claims.iat;
  // Synthetic grants exercise the contract. No role or real profile is granted permission.
  claims.grants = ["REINTENTAR_REPARTO_EXCEPCION", "CONSULTAR_SOLICITUDES"].map(
    (capability) => ({
      capability,
      area: "INVESTIGACION",
      scopeType: region ? "REGION" : "AREA",
      region,
      validFrom: "2026-01-01T00:00:00Z",
      validTo: expires,
    }),
  );
  return {
    Authorization: `Bearer ${jwt.sign(claims, f.config.auth.jwtSecret, { expiresIn: "1h" })}`,
  };
}
async function create(f, suffix) {
  const result = await request(f.app)
    .post("/api/demo/investigacion/solicitudes")
    .set(await f.login("demo-defensor"))
    .send(body(suffix))
    .expect(201);
  return result.body.request.items[0];
}
async function makeEligible(f) {
  return f.repository.transaction((state) => {
    const professional = state.professionals.find(
      (p) =>
        p.area === "INVESTIGACION" &&
        p.specialties.includes("ESP_INV_BALISTICA"),
    );
    professional.available = true;
    if (!professional.coverages.includes("CUNDINAMARCA"))
      professional.coverages.push("CUNDINAMARCA");
    state.audit.push({
      type: "CAMBIO_ELEGIBILIDAD_FIXTURE",
      at,
      actor: "FIXTURE",
      reference: "CAMBIO-TEST-1",
    });
    return professional.id;
  });
}

test("cola: falta inicial conserva causa, exclusiones, intento, auditoría y aviso transaccional al solicitante", async () => {
  const f = fixture(),
    item = await create(f, "11");
  assert.equal(item.status, "PENDIENTE_EXCEPCION");
  assert.equal(item.assignmentQueue.type, "FALTA_CANDIDATO_INICIAL");
  assert.equal(item.assignmentQueue.responsible, null);
  assert.equal(
    item.assignmentQueue.responsibilityStatus,
    "PENDIENTE_DEFINICION",
  );
  assert.equal(item.assignmentAttempts.length, 1);
  assert.ok(
    item.assignmentQueue.exclusions.every(
      (c) => !c.eligible && c.exclusions.length,
    ),
  );
  const state = await f.reopen().snapshot();
  assert.equal(attemptsFor(find(state, item.id)).length, 1);
  assert.equal(
    state.audit.filter(
      (e) => e.itemId === item.id && e.type === "REPARTO_EVALUADO",
    ).length,
    1,
  );
  assert.equal(
    state.outbox.filter(
      (e) => e.itemId === item.id && e.type === "SIN_CANDIDATO",
    ).length,
    1,
  );
  const own = (
    await request(f.app)
      .get("/api/demo/bootstrap")
      .set(await f.login("demo-defensor"))
      .expect(200)
  ).body;
  assert.ok(own.assignmentQueue.some((q) => q.itemId === item.id));
  const other = (
    await request(f.app)
      .get("/api/demo/bootstrap")
      .set(await f.login("demo-rjv"))
      .expect(200)
  ).body;
  assert.ok(!JSON.stringify(other.assignmentQueue).includes(item.id));
});

test("reintento: perfiles actuales, ámbito ajeno y concesiones vencidas conservan el bloqueo", async () => {
  const f = fixture(),
    item = await create(f, "12"),
    before = await f.repository.snapshot();
  for (const user of [
    "demo-admin",
    "demo-defensor",
    "demo-gestor-central-excepciones",
    "demo-gestor-regional-investigacion",
    "demo-rjv",
  ])
    await f
      .post(
        await f.login(user),
        "repartir",
        retryBody(),
        "investigacion",
        item.id,
      )
      .expect(403);
  await f
    .post(
      await authorized(f, { region: "BOGOTA" }),
      "repartir",
      retryBody(),
      "investigacion",
      item.id,
    )
    .expect(403);
  await f
    .post(
      await authorized(f, { expires: "2026-01-02T00:00:00Z" }),
      "repartir",
      retryBody(),
      "investigacion",
      item.id,
    )
    .expect(403);
  assert.deepEqual(await f.repository.snapshot(), before);
  const central = (
    await request(f.app)
      .get("/api/demo/bootstrap")
      .set(await f.login("demo-gestor-central-excepciones"))
      .expect(200)
  ).body;
  assert.equal(
    central.assignmentQueue.find((q) => q.itemId === item.id).canRetry,
    false,
  );
});

test("reintento: exige cambio real de elegibilidad y no acepta candidato ni restricciones del cliente", async () => {
  const f = fixture(),
    item = await create(f, "13"),
    who = await authorized(f),
    before = await f.repository.snapshot();
  const unchanged = await f
    .post(who, "repartir", retryBody(), "investigacion", item.id)
    .expect(409);
  assert.equal(unchanged.body.error.code, "ELIGIBILITY_UNCHANGED");
  for (const override of [
    { assigneeId: "arbitrario" },
    { executorId: "arbitrario" },
    { candidateId: "arbitrario" },
    { region: "BOGOTA" },
    { ignoreCoverage: true },
    { grade: 99 },
  ]) {
    const result = await f
      .post(
        who,
        "repartir",
        { ...retryBody(), ...override },
        "investigacion",
        item.id,
      )
      .expect(400);
    assert.equal(result.body.error.code, "CLIENT_ASSIGNMENT_INPUT_FORBIDDEN");
  }
  assert.deepEqual(await f.repository.snapshot(), before);
});

test("reintento: candidato posteriormente elegible, historia inmutable y reintentos sin duplicados", async () => {
  const f = fixture(),
    original = await create(f, "14"),
    who = await authorized(f);
  const professional = await makeEligible(f);
  const assigned = (
    await f
      .post(who, "repartir", retryBody(), "investigacion", original.id)
      .expect(200)
  ).body.request.items[0];
  assert.equal(assigned.status, "ASIGNADA");
  assert.equal(assigned.assigneeId, professional);
  assert.equal(assigned.assignmentQueue, null);
  assert.equal(assigned.assignmentAttempts.length, 2);
  assert.deepEqual(
    assigned.assignmentAttempts[0],
    original.assignmentAttempts[0],
  );
  assert.equal(
    assigned.assignmentAttempts[1].supportReference,
    "CAMBIO-TEST-1",
  );
  const saved = await f.reopen().snapshot();
  await f
    .post(who, "repartir", retryBody(), "investigacion", original.id)
    .expect(200);
  assert.deepEqual(await f.repository.snapshot(), saved);
  await f
    .post(
      who,
      "repartir",
      { ...retryBody(), reason: "Otro motivo" },
      "investigacion",
      original.id,
    )
    .expect(409);
  await f
    .post(who, "repartir", retryBody("retry-2"), "investigacion", original.id)
    .expect(409);
  assert.deepEqual(await f.repository.snapshot(), saved);
  const notice = saved.outbox.filter((e) => e.itemId === original.id);
  assert.equal(notice.filter((e) => e.type === "SIN_CANDIDATO").length, 1);
  assert.equal(notice.filter((e) => e.type === "MISION_ASIGNADA").length, 1);
  await assert.rejects(
    f.repository.transaction((state) => {
      const event = find(state, original.id).timeline.find(
        (e) => e.assignmentAttempt,
      );
      event.assignmentAttempt.explanation.selectedReason = "Sobrescrito";
    }),
    /Historical records are immutable/,
  );
});

test("reintento: cambio que aún no produce candidato conserva ambos intentos y genera un solo aviso nuevo", async () => {
  const f = fixture(),
    original = await create(f, "15"),
    who = await authorized(f);
  await f.repository.transaction((state) => {
    state.professionals.find(
      (p) =>
        p.area === "INVESTIGACION" &&
        p.specialties.includes("ESP_INV_BALISTICA"),
    ).available = false;
  });
  const result = await f
    .post(who, "repartir", retryBody(), "investigacion", original.id)
    .expect(200);
  const item = result.body.request.items[0];
  assert.equal(item.status, "PENDIENTE_EXCEPCION");
  assert.equal(item.assigneeId, null);
  assert.equal(item.assignmentAttempts.length, 2);
  assert.deepEqual(item.assignmentAttempts[0], original.assignmentAttempts[0]);
  const saved = await f.repository.snapshot();
  await f
    .post(who, "repartir", retryBody(), "investigacion", original.id)
    .expect(200);
  assert.deepEqual(await f.repository.snapshot(), saved);
  assert.equal(
    saved.outbox.filter(
      (e) => e.itemId === original.id && e.type === "SIN_CANDIDATO",
    ).length,
    2,
  );
});

for (const sameId of [true, false])
  test(
    `reintento concurrente: ${sameId ? "misma" : "distinta"} clave no produce doble asignación`,
    { timeout: 5000 },
    async () => {
      const f = fixture(),
        original = await create(f, sameId ? "16" : "17"),
        who = await authorized(f);
      await makeEligible(f);
      const pause = {
        entered: Promise.withResolvers(),
        release: Promise.withResolvers(),
      };
      f.repository.pauseWrite = pause;
      const first = f
        .post(who, "repartir", retryBody(), "investigacion", original.id)
        .then((r) => r);
      await pause.entered.promise;
      const lock = Promise.withResolvers();
      f.pool.onLock = lock.resolve;
      let done = false;
      const second = f
        .post(
          who,
          "repartir",
          retryBody(sameId ? "retry-1" : "retry-2"),
          "investigacion",
          original.id,
        )
        .then((r) => {
          done = true;
          return r;
        });
      await lock.promise;
      assert.equal(done, false);
      pause.release.resolve();
      const results = await Promise.all([first, second]);
      assert.deepEqual(
        results.map((r) => r.status),
        [200, sameId ? 200 : 409],
      );
      const state = await f.reopen().snapshot(),
        item = find(state, original.id);
      assert.equal(item.status, "ASIGNADA");
      assert.equal(attemptsFor(item).length, 2);
      assert.equal(item.timeline.filter((e) => e.to === "ASIGNADA").length, 1);
      assert.equal(
        state.outbox.filter(
          (e) => e.itemId === item.id && e.type === "MISION_ASIGNADA",
        ).length,
        1,
      );
    },
  );

for (const failure of ["write", "commit"])
  test(`reintento: rollback conjunto ante fallo de ${failure}`, async () => {
    const f = fixture(),
      original = await create(f, failure === "write" ? "18" : "19"),
      who = await authorized(f);
    await makeEligible(f);
    const before = await f.repository.snapshot();
    if (failure === "write") f.repository.failWrite = true;
    else f.pool.failCommit = true;
    await f
      .post(who, "repartir", retryBody(), "investigacion", original.id)
      .expect(500);
    assert.deepEqual(await f.reopen().snapshot(), before);
    f.repository.failWrite = false;
    f.pool.failCommit = false;
    await f
      .post(who, "repartir", retryBody(), "investigacion", original.id)
      .expect(200);
    assert.equal(
      attemptsFor(find(await f.repository.snapshot(), original.id)).length,
      2,
    );
  });

for (const category of ["service", "region", "specialty", "relation"])
  test(`reintento: no usa ${category} fuera de vigencia`, async () => {
    const f = fixture(),
      item = await create(
        f,
        `2${["service", "region", "specialty", "relation"].indexOf(category)}`,
      ),
      who = await authorized(f);
    await makeEligible(f);
    await f.repository.transaction((state) => {
      const entries =
        category === "service"
          ? state.catalogs.services.filter((s) => s.id === item.service)
          : category === "region"
            ? state.catalogs.regions.filter((r) => r.id === item.region)
            : category === "specialty"
              ? state.catalogs.specialties.filter((s) =>
                  item.specialtyIds.includes(s.id),
                )
              : state.catalogs.serviceSpecialtyRelations.filter(
                  (r) => r.serviceId === item.service,
                );
      for (const entry of entries) entry.validTo = "2026-10-16";
    });
    const before = await f.repository.snapshot();
    const result = await f.post(
      who,
      "repartir",
      retryBody(),
      "investigacion",
      item.id,
    );
    assert.ok([400, 409].includes(result.status));
    assert.deepEqual(await f.repository.snapshot(), before);
  });

test("histórico: conserva la última explicación disponible sin inventar intentos perdidos ni autor", () => {
  const explanation = {
    createdAt: "2026-01-01T12:00:00Z",
    selectedId: null,
    selectedReason: "Sin cobertura",
    evaluated: [],
  };
  const item = {
    id: "LEGACY",
    status: "PENDIENTE_EXCEPCION",
    assignment: explanation,
    timeline: [],
  };
  preservePreviousExplanation(item, at, "operador");
  preservePreviousExplanation(item, at, "operador");
  const history = attemptsFor(item);
  assert.equal(history.length, 1);
  assert.deepEqual(history[0].explanation, explanation);
  assert.equal(history[0].actor, null);
  assert.equal(history[0].eligibilityHash, null);
});

test("reintento histórico: contrasta exclusiones anteriores, conserva la explicación y bloquea si falta evidencia", async () => {
  const f = fixture(),
    item = await create(f, "24"),
    who = await authorized(f);
  // Build a legacy fixture before exercising the transaction, not a repair path.
  const legacy = await f.repository.snapshot(),
    stored = find(legacy, item.id);
  delete stored.assignment.attemptId;
  for (const event of stored.timeline) {
    delete event.assignmentAttempt;
    delete event.type;
  }
  f.pool.tables = encodeState(legacy);
  const original = structuredClone(stored.assignment);
  await f
    .post(who, "repartir", retryBody(), "investigacion", item.id)
    .expect(409);
  await makeEligible(f);
  const result = await f
    .post(who, "repartir", retryBody(), "investigacion", item.id)
    .expect(200);
  const attempts = result.body.request.items[0].assignmentAttempts;
  assert.equal(attempts.length, 2);
  assert.equal(attempts[0].kind, "HISTORICO_CONSERVADO");
  assert.deepEqual(attempts[0].explanation, original);
  const g = fixture(),
    other = await create(g, "25"),
    granted = await authorized(g);
  const missing = await g.repository.snapshot();
  find(missing, other.id).assignment = null;
  for (const event of find(missing, other.id).timeline)
    delete event.assignmentAttempt;
  g.pool.tables = encodeState(missing);
  await makeEligible(g);
  const blocked = await g
    .post(granted, "repartir", retryBody(), "investigacion", other.id)
    .expect(409);
  assert.equal(blocked.body.error.code, "ELIGIBILITY_BASELINE_REQUIRED");
});

test("reintento: una asignación anterior no se convierte en falta inicial ni permite reasignar", async () => {
  const f = fixture(),
    who = await authorized(f);
  await f.repository.transaction((state) => {
    const item = find(state, "MT-2026-0001");
    item.status = "PENDIENTE_EXCEPCION";
    item.assigneeId = null;
    item.assignment = null;
    item.timeline.push({
      at,
      from: "EN_EJECUCION",
      to: "PENDIENTE_EXCEPCION",
      actor: "FIXTURE",
      message: "Estado sintético de revisión",
    });
  });
  const before = await f.repository.snapshot();
  const result = await f
    .post(who, "repartir", retryBody(), "investigacion", "MT-2026-0001")
    .expect(409);
  assert.equal(result.body.error.code, "INITIAL_ASSIGNMENT_RETRY_ONLY");
  assert.deepEqual(await f.repository.snapshot(), before);
});

test("Víctimas: cola y explicación inicial visibles; no se habilita reintento, reasignación ni excepción manual", async () => {
  const f = fixture();
  await f.repository.transaction((state) => {
    for (const p of state.professionals.filter((p) => p.area === "VICTIMAS"))
      p.available = false;
  });
  const rjv = await f.login("demo-rjv"),
    pag = await f.login("demo-pag-victimas");
  const result = await request(f.app)
    .post("/api/demo/victimas/solicitudes")
    .set(rjv)
    .send({
      submissionId: "vic-no-candidate",
      externalId: "RAD-TEST",
      law: "LEY_1448",
      service: "SVC_VIC_EVALUACION_PSICOLOGICA",
      region: "BOGOTA",
      caseData: {
        processReference: "Proceso sintético",
        facts: "Hechos sintéticos",
        hearingApplies: false,
      },
      persons: [
        {
          alias: "Persona sintética",
          type: "DIRECTA",
          relationship: "Víctima directa",
          familyGroup: "FAMILIA-TEST",
          contact: { phone: "0000000000" },
        },
      ],
      documents: [{ type: "F163", reference: "SOLICITUD-TEST" }],
    })
    .expect(201);
  const id = result.body.request.items[0].id;
  const approved = await f
    .post(pag, "aprobar-y-repartir", {}, "victimas", id)
    .expect(200);
  const item = approved.body.request.items[0];
  assert.equal(item.assignmentQueue.type, "FALTA_CANDIDATO_INICIAL");
  assert.equal(item.assignmentQueue.responsible, null);
  assert.equal(item.assignmentQueue.canRetry, false);
  assert.equal(item.assignmentAttempts.length, 1);
  const before = await f.repository.snapshot();
  await f.post(pag, "repartir", retryBody(), "victimas", id).expect(404);
  await f.post(pag, "aprobar-y-repartir", {}, "victimas", id).expect(409);
  assert.deepEqual(await f.repository.snapshot(), before);
  const token = jwt.decode((await authorized(f)).Authorization.slice(7));
  delete token.exp;
  delete token.iat;
  token.grants.push(
    ...["RESOLVER_EXCEPCION_MANUAL", "REASIGNAR_ITEM"].map((capability) => ({
      capability,
      area: "VICTIMAS",
      scopeType: "AREA",
      validFrom: "2026-01-01T00:00:00Z",
    })),
  );
  const granted = {
    Authorization: `Bearer ${jwt.sign(token, f.config.auth.jwtSecret, { expiresIn: "1h" })}`,
  };
  for (const action of ["excepcion_manual", "reasignacion"]) {
    const blocked = await f
      .post(granted, `operaciones/${action}`, {}, "victimas", id)
      .expect(409);
    assert.equal(blocked.body.error.code, "PENDING_FUNCTIONAL_DECISION");
  }
  assert.deepEqual(await f.repository.snapshot(), before);
});
