import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import { spawnSync } from "node:child_process";
import {
  fixture,
  itemIn,
  requestId,
  itemId,
  at,
  requestPayload,
  deliveryPayload,
} from "../../test-support/extension-delivery.js";
import { extensionDeliveryStatus } from "../../src/modules/investigacion/extension-delivery.js";
import {
  planExtensionRegularization,
  applyExtensionRegularization,
} from "../../src/modules/investigacion/extension-regularization.js";

const executorId = "demo-investigador-mateo";
const managerId = "demo-gestor-regional-investigacion";
const getItem = async (f) => itemIn(await f.repository.snapshot());
async function pending(f) {
  const executor = await f.login(executorId);
  await f.post(executor, "solicitar-prorroga", requestPayload).expect(200);
  return { executor, extensionId: (await getItem(f)).termExtensions[0].id };
}
const decisionPayload = (extensionId, decision = "APROBADA") => ({
  submissionId: "decision-1",
  extensionId,
  decision,
  observation: "Sustento sintético",
  days: 2,
});
const resolutionEvents = (state) =>
  state.audit.filter((e) => e.type === extensionDeliveryStatus);

test("doble runtime: entrega resuelve pendiente, persiste datos originales y reintenta sin duplicados", async () => {
  const f = fixture();
  const { executor } = await pending(f);
  const before = await f.repository.snapshot(),
    original = itemIn(before);
  const result = await f
    .post(executor, "entregar", deliveryPayload)
    .expect(200);
  assert.equal(result.body.request.items[0].status, "INFORME_ENTREGADO");
  const after = await f.reopen().snapshot(),
    item = itemIn(after);
  assert.equal(item.termExtensions[0].status, extensionDeliveryStatus);
  for (const [key, value] of Object.entries(original.termExtensions[0]))
    if (key !== "status") assert.deepEqual(item.termExtensions[0][key], value);
  assert.equal(item.dueDate, original.dueDate);
  assert.equal(item.termExtensions[0].decidedBy, undefined);
  assert.equal(item.termExtensions[0].grantedDays, undefined);
  assert.equal(item.termExtensions[0].resolution.actor, executorId);
  assert.equal(item.termExtensions[0].resolution.at, at);
  assert.equal(
    item.termExtensions[0].resolution.productId,
    item.products.at(-1).id,
  );
  assert.deepEqual(
    item.timeline.slice(0, original.timeline.length),
    original.timeline,
  );
  assert.equal(resolutionEvents(after).length, 1);
  assert.equal(
    item.timeline.filter((e) => e.type === extensionDeliveryStatus).length,
    1,
  );
  assert.deepEqual(
    after.requests.filter((r) => r.area === "VICTIMAS"),
    before.requests.filter((r) => r.area === "VICTIMAS"),
  );
  await f.post(executor, "entregar", deliveryPayload).expect(200);
  assert.deepEqual(await f.repository.snapshot(), after);
  await f
    .post(executor, "entregar", {
      ...deliveryPayload,
      reference: "Otro contenido",
    })
    .expect(409);
  assert.deepEqual(await f.repository.snapshot(), after);
});

test("doble runtime: devolución y nueva entrega no reactivan ni duplican la prórroga resuelta", async () => {
  const f = fixture(),
    { executor, extensionId } = await pending(f);
  await f.post(executor, "entregar", deliveryPayload).expect(200);
  await f
    .post(await f.login("demo-pag-investigacion"), "devolver-entrega", {
      observation: "Corregir",
    })
    .expect(200);
  const returned = await f.repository.snapshot();
  await f
    .post(
      await f.login(managerId),
      "decidir-prorroga",
      decisionPayload(extensionId),
    )
    .expect(409);
  assert.deepEqual(await f.repository.snapshot(), returned);
  await f.post(executor, "entregar", deliveryPayload).expect(200); // Replay of first delivery.
  assert.deepEqual(await f.repository.snapshot(), returned);
  await f
    .post(executor, "entregar", {
      ...deliveryPayload,
      submissionId: "delivery-2",
    })
    .expect(200);
  const state = await f.repository.snapshot();
  assert.equal(
    itemIn(state).products.length,
    itemIn(returned).products.length + 1,
  );
  assert.equal(itemIn(state).termExtensions[0].status, extensionDeliveryStatus);
  assert.equal(resolutionEvents(state).length, 1);
  assert.equal(
    itemIn(state).termExtensions[0].resolution.productId,
    itemIn(state).products[0].id,
  );
  assert.equal(itemIn(state).dueDate, itemIn(returned).dueDate);
  await f
    .post(await f.login("demo-pag-investigacion"), "aprobar-entrega", {
      confirmReviewed: true,
      verificationReference: "CONSTANCIA-TEST",
    })
    .expect(200);
  await f
    .post(executor, "registrar-envio", {
      submissionId: "dispatch",
      evidence: "ENVIO-TEST",
    })
    .expect(200);
  assert.equal((await getItem(f)).status, "CERRADA");
  assert.equal(
    (await getItem(f)).termExtensions[0].status,
    extensionDeliveryStatus,
  );
});

test("doble runtime: entrega inválida, no autorizada o con concesión vencida no resuelve ni escribe", async () => {
  const f = fixture(),
    { executor } = await pending(f);
  const before = await f.repository.snapshot();
  for (const id of [
    "demo-investigador",
    "demo-defensor",
    "demo-pag-investigacion",
    "demo-rjv",
  ])
    await f.post(await f.login(id), "entregar", deliveryPayload).expect(403);
  const token = executor.Authorization.slice(7),
    claims = jwt.decode(token);
  delete claims.exp;
  delete claims.iat;
  claims.grants = claims.grants.map((g) => ({
    ...g,
    validTo: "2026-01-01T00:00:00Z",
  }));
  const expired = jwt.sign(claims, f.config.auth.jwtSecret, {
    expiresIn: "1h",
  });
  await f
    .post({ Authorization: `Bearer ${expired}` }, "entregar", deliveryPayload)
    .expect(403);
  await request(f.app)
    .post(`/api/demo/investigacion/items/${itemId}/entregar`)
    .send(deliveryPayload)
    .expect(401);
  await f
    .post(executor, "entregar", { ...deliveryPayload, reference: "" })
    .expect(400);
  assert.deepEqual(await f.repository.snapshot(), before);
});

for (const fault of ["write", "commit"])
  test(`doble runtime: fallo de ${fault} revierte producto, resolución, auditoría y outbox juntos`, async () => {
    const f = fixture(),
      { executor } = await pending(f);
    const before = await f.repository.snapshot();
    if (fault === "write") f.repository.failWrite = true;
    else f.pool.failCommit = true;
    await f.post(executor, "entregar", deliveryPayload).expect(500);
    assert.deepEqual(await f.reopen().snapshot(), before);
    assert.ok(f.pool.events.includes("ROLLBACK"));
    f.repository.failWrite = false;
    f.pool.failCommit = false;
    await f.post(executor, "entregar", deliveryPayload).expect(200);
    assert.equal(resolutionEvents(await f.repository.snapshot()).length, 1);
  });

for (const decision of ["APROBADA", "RECHAZADA"])
  for (const first of ["decision", "delivery"])
    test(
      `doble runtime: carrera ${decision}, primero ${first}; segundo escritor relee bajo bloqueo`,
      { timeout: 5000 },
      async () => {
        const f = fixture(),
          { executor, extensionId } = await pending(f);
        const manager = await f.login(managerId);
        const originalDate = (await getItem(f)).dueDate;
        const send = () => f.post(executor, "entregar", deliveryPayload);
        const decide = () =>
          f.post(
            manager,
            "decidir-prorroga",
            decisionPayload(extensionId, decision),
          );
        const pause = {
          entered: Promise.withResolvers(),
          release: Promise.withResolvers(),
        };
        f.repository.pauseWrite = pause;
        const leader = (first === "decision" ? decide() : send()).then(
          (r) => r,
        );
        await pause.entered.promise;
        const lock = Promise.withResolvers();
        f.pool.onLock = lock.resolve;
        let finished = false;
        const follower = (first === "decision" ? send() : decide()).then(
          (r) => {
            finished = true;
            return r;
          },
        );
        await lock.promise;
        assert.equal(finished, false);
        pause.release.resolve();
        const [one, two] = await Promise.all([leader, follower]);
        assert.equal(one.status, 200);
        assert.equal(two.status, first === "decision" ? 200 : 409);
        const state = await f.reopen().snapshot(),
          item = itemIn(state);
        assert.equal(item.status, "INFORME_ENTREGADO");
        assert.equal(item.products.length, 1);
        assert.equal(
          item.termExtensions[0].status,
          first === "decision" ? decision : extensionDeliveryStatus,
        );
        assert.equal(
          resolutionEvents(state).length,
          first === "delivery" ? 1 : 0,
        );
        assert.equal(
          item.dueDate,
          first === "decision" && decision === "APROBADA"
            ? "2026-11-01"
            : originalDate,
        );
        const saved = structuredClone(state);
        await send().expect(200);
        if (first === "decision") await decide().expect(200);
        assert.deepEqual(await f.repository.snapshot(), saved);
      },
    );

test("doble runtime: dos reintentos concurrentes de entrega crean un único producto/evento/aviso", async () => {
  const f = fixture(),
    { executor } = await pending(f);
  const results = await Promise.all([
    f.post(executor, "entregar", deliveryPayload),
    f.post(executor, "entregar", deliveryPayload),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    [200, 200],
  );
  const state = await f.reopen().snapshot();
  assert.equal(itemIn(state).products.length, 1);
  assert.equal(resolutionEvents(state).length, 1);
  assert.equal(
    new Set(state.outbox.map((e) => e.key)).size,
    state.outbox.length,
  );
});

test("doble runtime: Víctimas conserva entrega F171 directa y no modifica Investigación", async () => {
  const f = fixture();
  const before = await f.repository.snapshot();
  const item = before.requests
    .filter((r) => r.area === "VICTIMAS")
    .flatMap((r) => r.items)
    .find(
      (i) =>
        ["ASIGNADA", "EN_EJECUCION"].includes(i.status) &&
        before.users.some((u) =>
          u.accounts.some((a) => a.executorId === i.assigneeId),
        ),
    );
  const user = before.users.find((u) =>
    u.accounts.some((a) => a.executorId === item.assigneeId),
  );
  const executor = await f.login(user.id);
  if (item.status === "ASIGNADA")
    await f.post(executor, "iniciar", {}, "victimas", item.id).expect(200);
  const result = await f
    .post(
      executor,
      "finalizar",
      { submissionId: "f171-1", f171Reference: "F171-TEST" },
      "victimas",
      item.id,
    )
    .expect(200);
  assert.equal(
    result.body.request.items.find((i) => i.id === item.id).status,
    "CERRADA",
  );
  const after = await f.repository.snapshot();
  assert.deepEqual(
    after.requests.filter((r) => r.area === "INVESTIGACION"),
    before.requests.filter((r) => r.area === "INVESTIGACION"),
  );
  assert.equal(resolutionEvents(after).length, 0);
});

const regularization = {
  actor: "operador-sintetico",
  at: "2026-12-02T14:00:00Z",
  operationId: "QA-PRORROGA-1",
};

test("regularización: vista previa pura, aplicación auditable e idempotencia sin cambiar historia ni plazo", async () => {
  const f = fixture({ legacy: true }),
    before = await f.repository.snapshot();
  const plan = planExtensionRegularization(before, requestId);
  assert.equal(plan.entries.length, 1);
  assert.deepEqual(await f.repository.snapshot(), before);
  assert.ok(!JSON.stringify(plan).includes(requestPayload.reason));
  assert.equal(
    (await applyExtensionRegularization(f.repository, plan, regularization))
      .status,
    "APLICADA",
  );
  const after = await f.reopen().snapshot();
  assert.equal(itemIn(after).termExtensions[0].status, extensionDeliveryStatus);
  assert.deepEqual(itemIn(after).products, itemIn(before).products);
  assert.equal(itemIn(after).dueDate, itemIn(before).dueDate);
  assert.deepEqual(
    itemIn(after).timeline.slice(0, itemIn(before).timeline.length),
    itemIn(before).timeline,
  );
  assert.deepEqual(after.outbox, before.outbox);
  assert.equal(
    resolutionEvents(after)[0].regularizationId,
    regularization.operationId,
  );
  assert.equal(
    itemIn(after).termExtensions[0].resolution.deliveredAt,
    itemIn(before).products[0].createdAt,
  );
  assert.equal(
    (await applyExtensionRegularization(f.repository, plan, regularization))
      .status,
    "YA_APLICADA",
  );
  assert.deepEqual(await f.repository.snapshot(), after);
  assert.equal(planExtensionRegularization(after, requestId).entries.length, 0);
  await assert.rejects(
    applyExtensionRegularization(f.repository, plan, {
      ...regularization,
      actor: "otro",
    }),
    { code: "EXTENSION_REGULARIZATION_OPERATION_CONFLICT" },
  );
});

test("regularización: plan alterado, obsoleto, sin evidencia y área ajena se rechazan sin aplicación parcial", async () => {
  const f = fixture({ legacy: true }),
    before = await f.repository.snapshot();
  const plan = planExtensionRegularization(before, requestId);
  assert.throws(
    () =>
      applyExtensionRegularization(
        f.repository,
        { ...plan, requestId: "OTRA" },
        regularization,
      ),
    { code: "EXTENSION_REGULARIZATION_PLAN_INVALID" },
  );
  assert.throws(
    () =>
      planExtensionRegularization(
        before,
        before.requests.find((r) => r.area === "VICTIMAS").id,
      ),
    { code: "EXTENSION_REGULARIZATION_REQUEST_INVALID" },
  );
  const missing = structuredClone(before);
  itemIn(missing).products = [];
  const blocked = planExtensionRegularization(missing, requestId);
  assert.equal(blocked.issues.length, 1);
  assert.throws(
    () => applyExtensionRegularization(f.repository, blocked, regularization),
    { code: "EXTENSION_REGULARIZATION_PLAN_NOT_ACTIONABLE" },
  );
  await f.repository.transaction((state) => {
    itemIn(state).dueDate = "2026-11-02";
  });
  const changed = await f.repository.snapshot();
  await assert.rejects(
    applyExtensionRegularization(f.repository, plan, regularization),
    { code: "EXTENSION_REGULARIZATION_PLAN_STALE" },
  );
  assert.deepEqual(await f.repository.snapshot(), changed);
});

test("regularización: fallo de commit conserva pendiente e historial y admite reintento posterior", async () => {
  const f = fixture({ legacy: true }),
    before = await f.repository.snapshot();
  const plan = planExtensionRegularization(before, requestId);
  f.pool.failCommit = true;
  await assert.rejects(
    applyExtensionRegularization(f.repository, plan, regularization),
  );
  assert.deepEqual(await f.reopen().snapshot(), before);
  f.pool.failCommit = false;
  await applyExtensionRegularization(f.repository, plan, regularization);
  assert.equal(
    (await getItem(f)).termExtensions[0].status,
    extensionDeliveryStatus,
  );
});

test("doble runtime: entrega no depende de vigencia de prórroga ni altera decisiones anteriores o fecha nula", async () => {
  const f = fixture(),
    { executor } = await pending(f);
  await f.repository.transaction((state) => {
    itemIn(state).dueDate = null;
    itemIn(state).termExtensions.push(
      { id: "PR-ANTES-APROBADA", status: "APROBADA", grantedDays: 1 },
      {
        id: "PR-ANTES-RECHAZADA",
        status: "RECHAZADA",
        observation: "Motivo previo",
      },
    );
    for (const policy of state.investigationPolicies)
      policy.validTo = "2026-10-16";
  });
  const before = await f.repository.snapshot();
  await f.post(executor, "entregar", deliveryPayload).expect(200);
  const after = await f.repository.snapshot();
  assert.equal(itemIn(after).dueDate, null);
  assert.equal(itemIn(after).termExtensions[0].status, extensionDeliveryStatus);
  assert.deepEqual(
    itemIn(after).termExtensions.slice(1),
    itemIn(before).termExtensions.slice(1),
  );
  assert.deepEqual(itemIn(after).termSnapshot, itemIn(before).termSnapshot);
});

test("regularización: reintentos concurrentes resuelven una sola vez y evidencia sin autor se bloquea", async () => {
  const f = fixture({ legacy: true }),
    before = await f.repository.snapshot();
  const plan = planExtensionRegularization(before, requestId);
  const results = await Promise.all([
    applyExtensionRegularization(f.repository, plan, regularization),
    applyExtensionRegularization(f.reopen(), plan, regularization),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    ["APLICADA", "YA_APLICADA"],
  );
  const after = await f.repository.snapshot();
  assert.equal(resolutionEvents(after).length, 1);
  assert.equal(
    after.audit.filter((e) => e.type === "REGULARIZACION_PRORROGA_ENTREGA")
      .length,
    1,
  );
  const missing = structuredClone(before);
  itemIn(missing).products[0].author = null;
  assert.equal(
    planExtensionRegularization(missing, requestId).issues.length,
    1,
  );
  const ambiguous = structuredClone(before);
  itemIn(ambiguous).termExtensions[0].requestedAt =
    itemIn(ambiguous).products[0].createdAt;
  assert.equal(
    planExtensionRegularization(ambiguous, requestId).issues.length,
    1,
  );
});

test("CLI de regularización exige operación explícita y configuración independiente antes de conectar", () => {
  const cli = new URL(
    "../../src/infrastructure/persistence/oracle/relational/extension-regularization-cli.js",
    import.meta.url,
  );
  for (const [args, code] of [
    [[], "EXTENSION_REGULARIZATION_ARGUMENTS_REQUIRED"],
    [["plan", ".env"], "EXTENSION_REGULARIZATION_SEPARATE_CONFIG_REQUIRED"],
    [
      ["apply", ".env.oracle"],
      "EXTENSION_REGULARIZATION_SEPARATE_CONFIG_REQUIRED",
    ],
  ]) {
    const result = spawnSync(process.execPath, [cli.pathname, ...args], {
      encoding: "utf8",
      env: {},
    });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.deepEqual(JSON.parse(result.stderr), { status: "ERROR", code });
  }
});
