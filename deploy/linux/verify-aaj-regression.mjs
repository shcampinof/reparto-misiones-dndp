import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = process.argv[2] || "http://127.0.0.1:4000";

async function call(path, body, token) {
  const response = await fetch(`${base}/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${path}: ${response.status} ${data.error?.code || "ERROR"}`);
  return data;
}

const login = async (userId) => (await call("auth/demo-login", { userId })).accessToken;
const ready = await call("ready");
assert.equal(ready.checks.persistence, "oracle-transactional");

const owner = await login("demo-defensor");
const pag = await login("demo-pag-investigacion");
const before = await call("demo/bootstrap", null, owner);
assert.equal(before.missionWorkflow.active, true);
const suffix = String(BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 16)}`) % (10n ** 16n)).padStart(16, "0");
const spoa = `00000${suffix}`;
const tomorrow = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
}).format(Date.now() + 86400000);
const intake = {
  hearingApplies: true, hearingDate: tomorrow,
  submissionId: randomUUID(),
  spoa,
  mission: { line: "DEFENSA_TECNICA", matter: "PENAL", program: "Validación AAJ-PXX", stage: "Investigación" },
  processReference: "AAJ_VALIDACION_SERVIDOR", delito: "Conducta ficticia", facts: "Registro sintético para comprobar el flujo AAJ-PXX",
  hypothesis: "Hipótesis sintética", requiredWork: "Comprobar la trazabilidad de estados",
  persons: [{ alias: "Persona ficticia AAJ", relationship: "Procesado/a" }],
  documents: [{ type: "SOLICITUD_DEFENSA", reference: "AAJ-VALIDACION-REF" }],
  service: "SVC_INV_VERIFICACION_TERRENO", region: "BOGOTA",
};
const { request: created } = await call("demo/misiones", intake, owner);
const itemId = created.items[0].id;
console.log(`Misión sintética recibida: ${created.id}`);
assert.equal(created.items[0].status, "PENDIENTE_VERIFICACION");

const act = async (token, action, payload = {}) => (await call(`demo/misiones/investigacion/items/${encodeURIComponent(itemId)}/${action}`, { submissionId: randomUUID(), ...payload }, token)).request;
const verified = await act(pag, "verificar", { confirmed: true });
assert.match(verified.displayNumber, /^MT\d{4}-\d{5}$/);
assert.equal(verified.items[0].status, "ASIGNADA");
assert.equal(verified.items[0].missionTerm.hearingConflict, tomorrow);
console.log(`Número asignado en Oracle: ${verified.displayNumber}`);
const assignee = verified.items[0].assigneeId;
const executorUser = { "inv-demo-01": "demo-investigador-mateo", "inv-demo-02": "demo-investigador" }[assignee] || `demo-${assignee}`;
const executor = await login(executorUser);
const requested = await act(executor, "requerir-documentos", { detail: "Aportar copia legible de prueba" });
assert.equal(requested.items[0].status, "EN_SUBSANACION");
const cycle = requested.items[0].requirement.cycle;
const response = await act(owner, "responder-documentos", { cycle, detail: "Aclaración sintética" });
await act(executor, "resolver-documentos", { cycle, responseId: response.items[0].subsanationEvents.at(-1).id, decision: "SUFICIENTE", detail: "Suficiente para la prueba" });
const pending = await act(executor, "solicitar-prorroga", { days: 1, evidence: "AAJ-QA-SA", detail: "Solicitud ficticia de plazo" });
assert.equal(pending.items[0].dueDate, verified.items[0].dueDate);
const submitted = await act(executor, "entregar-informe", { reference: "AAJ-PRUEBA-V1" });
assert.equal(submitted.items[0].fieldworkEvents.at(-1).decision, "TERMINADA_POR_ENTREGA");
assert.equal(submitted.items[0].missionTerm.hearingConflict, null);
assert.equal(submitted.items[0].dueDate, verified.items[0].dueDate);
const version = submitted.items[0].products[0].id;
const returned = await act(pag, "devolver-informe", { productId: version, cause: "CLARIDAD", detail: "Ajuste de prueba", evidence: "AAJ-QA-1" });
assert.equal(returned.items[0].status, "INFORME_EN_AJUSTE");
const corrected = await act(executor, "entregar-informe", { reference: "AAJ-PRUEBA-V2", previousProductId: version });
assert.deepEqual(corrected.items[0].products.map(({ version: v, status }) => [v, status]), [[1, "DEVUELTO"], [2, "ENTREGADO"]]);
await act(pag, "verificar-informe", { productId: corrected.items[0].products[1].id, confirmed: true, evidence: "AAJ-QA-2" });
await act(executor, "remitir", { evidence: "AAJ-COM-FICTICIA" });
await act(executor, "archivar", { evidence: "AAJ-EXP-FICTICIO" });
const persisted = (await call("demo/bootstrap", null, owner)).requests.find(({ id }) => id === created.id);
assert.equal(persisted.items[0].status, "CERRADA");
assert.equal(persisted.items[0].subsanationEvents.length, 3);
assert.equal(persisted.items[0].products.length, 2);
assert.equal(persisted.items[0].fieldworkEvents.at(-1).decision, "TERMINADA_POR_ENTREGA");
console.log(`Oracle verificado de extremo a extremo. ${verified.displayNumber} quedó cerrada como misión sintética.`);
