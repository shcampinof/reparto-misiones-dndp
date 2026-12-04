import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = process.argv[2];
async function api(path, token, body, status = 200) {
  const response = await fetch(`${base}/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { "Content-Type": "application/json" }) },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json();
  assert.equal(response.status, status, `${path}: ${data.error?.code || ""} ${data.error?.message || ""}`);
  return data;
}
const login = async (userId) => (await api("auth/demo-login", null, { userId })).accessToken;
const readiness = await api("ready");
assert.equal(readiness.checks.persistence, "oracle-transactional");
const owner = await login("demo-defensor");
const pag = await login("demo-pag-investigacion");
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const evidence = "AAJ-PRUEBA-CONSTANCIA";
const detail = "Constancia ficticia para verificar el procedimiento AAJ-PXX";
function intake(line, matter) {
  const digits = String(BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 16)}`) % (10n ** 16n)).padStart(16, "0");
  return {
    submissionId: randomUUID(),
    externalId: `00000${digits}`,
    mission: { line, matter, program: "Prueba AAJ-PXX", stage: "Validación regional" },
    processReference: "AAJ_VALIDACION_SERVIDOR",
    delito: "Conducta ficticia", facts: detail, hypothesis: detail, requiredWork: detail,
    persons: [{ alias: "Persona ficticia AAJ", relationship: "Procesado/a" }],
    documents: [{ type: "SOLICITUD_DEFENSA", reference: evidence }],
    service: "SVC_INV_VERIFICACION_TERRENO", region: "BOGOTA",
  };
}
const create = async (line, matter) => (await api("demo/misiones", owner, intake(line, matter), 201)).request;
const perform = (item) => async (token, action, payload = {}, status = 200) =>
  (await api(`demo/misiones/investigacion/items/${encodeURIComponent(item.id)}/${action}`, token, { submissionId: randomUUID(), ...payload }, status)).request;
const created = await create("DEFENSA_TECNICA", "PENAL");
const act = perform(created.items[0]);
const verified = await act(pag, "verificar", { confirmed: true });
console.log(`Misión sintética de actuaciones complementarias ${verified.displayNumber}`);
const assigned = verified.items[0];
assert.equal(assigned.status, "ASIGNADA");
const executor = await login({ "inv-demo-01": "demo-investigador-mateo", "inv-demo-02": "demo-investigador" }[assigned.assigneeId] || `demo-${assigned.assigneeId}`);
await act(executor, "iniciar");
await act(executor, "solicitar-prorroga", { days: 999, evidence, detail }, 400);
const extension = (await act(executor, "solicitar-prorroga", { days: 3, evidence, detail })).items[0];
assert.equal(extension.dueDate, assigned.dueDate);
await act(executor, "solicitar-prorroga", { days: 1, evidence, detail }, 409);
await act(pag, "registrar-decision-prorroga", { days: 1, decision: "CONCEDIDA", evidence, detail }, 403);
await act(owner, "registrar-decision-prorroga", { days: 4, decision: "CONCEDIDA", evidence, detail }, 400);
const decision = (await act(owner, "registrar-decision-prorroga", { days: 1, decision: "CONCEDIDA", evidence, detail })).items[0];
let extended = decision;
if (decision.fieldworkEvents.at(-1).decision === "CONCEDIDA_POR_OSNDP") {
  const decisionId = decision.fieldworkEvents.at(-1).id;
  assert.equal(decision.dueDate, assigned.dueDate);
  await act(owner, "asentar-decision-prorroga", { decisionId, evidence }, 403);
  await act(pag, "asentar-decision-prorroga", { decisionId: decisionId - 1, evidence }, 409);
  extended = (await act(pag, "asentar-decision-prorroga", { decisionId, evidence })).items[0];
  assert.equal(extended.fieldworkEvents.at(-1).decision, "DECISION_ASENTADA");
}
assert.ok(extended.dueDate > assigned.dueDate);
assert.equal(extended.fieldworkEvents[0].originalDueDate, assigned.dueDate);

const report = (await act(executor, "entregar-informe", { reference: evidence })).items[0].products[0];
await act(pag, "verificar-informe", { productId: report.id, confirmed: true, evidence });
await act(executor, "remitir", { evidence });
await act(executor, "archivar", { evidence });
await act(executor, "registrar-citacion", { modality: "PRESENCIAL", date, travelRequired: true, evidence });
await act(executor, "registrar-comparecencia", { decision: "REALIZADA", evidence, detail }, 409);
await act(executor, "solicitar-comision", { evidence, detail });
await act(pag, "verificar-comision", { decision: "OBSERVADA", evidence, detail });
await act(executor, "solicitar-comision", { evidence, detail });
await act(pag, "verificar-comision", { decision: "VERIFICADA", evidence, detail });
await act(executor, "registrar-comparecencia", { decision: "REALIZADA", evidence, detail });

const civil = await create("ASUNTOS_PRIVADOS", "CIVIL");
const civilAct = perform(civil.items[0]);
const civilVerified = await civilAct(pag, "verificar", { confirmed: true });
console.log(`Misión civil sintética de prueba de capacidad ${civilVerified.displayNumber}`);
assert.equal(civilVerified.items[0].status, "PENDIENTE_EXCEPCION");
await civilAct(pag, "verificar", { confirmed: true }, 409);
await civilAct(owner, "comunicar-falta-capacidad", { evidence, detail }, 403);
await civilAct(pag, "comunicar-falta-capacidad", { evidence, detail });

const { requests } = await api("demo/bootstrap", owner);
const stored = requests.find((request) => request.id === created.id).items[0];
assert.equal(stored.status, "CERRADA");
assert.equal(stored.fieldworkEvents.at(-1).decision, "REALIZADA");
assert.equal(stored.fieldworkEvents.find((entry) => entry.decision === "CITADA").productId, report.id);
const capacity = requests.find((request) => request.id === civil.id).items[0];
assert.equal(capacity.status, "CERRADA");
assert.equal(capacity.fieldworkEvents.at(-1).decision, "COMUNICADA");
assert.equal(capacity.assigneeId, null);
console.log("Oracle verificado para prórroga, comisión, audiencia y cierre por falta de capacidad.");
