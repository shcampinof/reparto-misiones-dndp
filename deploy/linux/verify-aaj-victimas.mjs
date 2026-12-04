import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sampleF171Attachment } from "../../backend/src/infrastructure/demo/sample-f171.js";

const base = new URL(process.argv[2]);
const evidence = "AAJ-QA-PREPARACION";
const detail = "Datos ficticios de validación AAJ-PXX";

async function fetchApi(path, { token, body, status = 200 } = {}) {
  const response = await fetch(new URL(`/api/${path}`, base), {
    method: body ? "POST" : "GET",
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status !== status) {
    const code = (await response.json().catch(() => ({})))?.error?.code;
    assert.equal(response.status, status, `${path} ${code || ""}`);
  }
  return response;
}

const json = (...args) => fetchApi(...args).then((response) => response.json());
const login = async (userId) =>
  (await json("auth/demo-login", { body: { userId } })).accessToken;
const ready = await json("ready");
assert.equal(ready.checks.persistence, "oracle-transactional");
const owner = await login("demo-rjv");
const pag = await login("demo-pag-victimas");
const atlPag = await login("demo-pag-victimas-atlantico");
const other = await login("demo-perito-financiero");

function intake(region) {
  const digits = String(
    BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 16)}`) % 10n ** 16n,
  ).padStart(16, "0");
  return {
    submissionId: randomUUID(),
    externalId: `00000${digits}`,
    mission: {
      line: "VICTIMAS",
      matter: "CIVIL",
      program: "Validación AAJ-PXX",
      stage: "Peritaje de prueba",
    },
    law: "LEY_1448",
    region,
    service: "SVC_VIC_EVALUACION_PSICOLOGICA",
    caseData: { processReference: evidence, facts: detail },
    persons: [
      {
        alias: "Persona ficticia QA",
        type: "DIRECTA",
        familyGroup: "Prueba",
        contact: { phone: "0000000000" },
      },
    ],
    documents: [{ type: "F163", reference: evidence }],
  };
}

const create = (body) =>
  json("demo/misiones", { token: owner, body, status: 201 }).then(
    ({ request }) => request,
  );
const consultations = (token) =>
  json("demo/bootstrap", { token }).then(({ requests }) => requests);
function actions(item) {
  return (token, action, payload = {}, status = 200) =>
    json(
      `demo/misiones/victimas/items/${encodeURIComponent(item.id)}/${action}`,
      {
        token,
        body: { submissionId: randomUUID(), ...payload },
        status,
      },
    ).then(({ request }) => request);
}

const radication = intake("BOGOTA");
const [created, replay] = await Promise.all([
  create(radication),
  create(radication),
]);
assert.equal(replay.id, created.id);
const itemId = encodeURIComponent(created.items[0].id);
const act = actions(created.items[0]);
await act(atlPag, "verificar", { confirmed: true }, 403);
await act(owner, "verificar", { confirmed: true }, 403);
const verification = { confirmed: true, submissionId: randomUUID() };
const assigned = await act(pag, "verificar", verification);
assert.equal(
  (await act(pag, "verificar", verification)).displayNumber,
  assigned.displayNumber,
);
assert.equal(assigned.items[0].status, "ASIGNADA");
const executorId = assigned.items[0].assigneeId;
const executor = await login(
  { "per-demo-psi-01": "demo-perito-psicologia" }[executorId] ||
    `demo-${executorId}`,
);
await act(other, "requerir-documentos", { detail }, 403);
const pdf = sampleF171Attachment({ reportReference: evidence });
const file = {
  name: pdf.name,
  mimeType: "application/pdf",
  contentBase64: pdf.contentBase64,
};
const requested = await act(executor, "requerir-documentos", { detail });
const cycle = requested.items[0].requirement.cycle;
const responseId = randomUUID();
const response = await act(owner, "responder-documentos", {
  submissionId: responseId,
  cycle,
  detail,
  file,
});
assert.equal(
  response.items[0].subsanationEvents.at(-1).attachment.name,
  file.name,
);
assert.equal(
  response.items[0].subsanationEvents.at(-1).attachment.contentBase64,
  undefined,
);
const answerPath = `demo/misiones/victimas/items/${itemId}/respuestas/${responseId}/documento`;
await fetchApi(answerPath, { token: pag, status: 403 });
const answer = await fetchApi(answerPath, { token: executor });
assert.deepEqual(
  Buffer.from(await answer.arrayBuffer()),
  Buffer.from(file.contentBase64, "base64"),
);
await act(executor, "resolver-documentos", {
  cycle,
  responseId,
  detail,
  decision: "SUFICIENTE",
});
const report = (
  await act(executor, "entregar-informe", { file, deliveryMode: "PDF" })
).items[0].products[0];
const document = (product, token, status = 200) =>
  fetchApi(
    `demo/victimas/items/${itemId}/productos/${encodeURIComponent(product.id)}/documento`,
    { token, status },
  );
await document(report, owner, 403);
await document(report, pag, 403);
await act(
  pag,
  "devolver-informe",
  { productId: report.id, cause: "INVALIDA", detail, evidence },
  400,
);
await act(pag, "devolver-informe", {
  productId: report.id,
  cause: "CLARIDAD",
  detail,
  evidence,
});
const corrected = (
  await act(executor, "entregar-informe", {
    file,
    deliveryMode: "PDF",
    previousProductId: report.id,
  })
).items[0].products.at(-1);
await act(
  pag,
  "verificar-informe",
  { productId: report.id, confirmed: true, evidence },
  409,
);
await act(pag, "verificar-informe", {
  productId: corrected.id,
  confirmed: true,
  evidence,
});
await document(corrected, owner, 403);
await act(executor, "remitir", { evidence });
await document(report, owner, 403);
await document(corrected, pag, 403);
const publishedPdf = await document(corrected, owner);
assert.deepEqual(
  Buffer.from(await publishedPdf.arrayBuffer()),
  Buffer.from(file.contentBase64, "base64"),
);
await act(executor, "archivar", { evidence });
const closed = (await consultations(owner)).find(({ id }) => id === created.id);
assert.equal(closed.items[0].status, "CERRADA");
assert.equal(closed.items[0].products.length, 2);
console.log(
  `${assigned.displayNumber}: peritaje cerrado en Oracle con adjuntos, idempotencia, corrección y remisión controlada.`,
);

const atl = await create(intake("ATLANTICO"));
const atlAct = actions(atl.items[0]);
assert.ok((await consultations(atlPag)).some(({ id }) => id === atl.id));
assert.ok(!(await consultations(pag)).some(({ id }) => id === atl.id));
await atlAct(pag, "verificar", { confirmed: true }, 403);
const pending = await atlAct(atlPag, "verificar", { confirmed: true });
assert.equal(pending.items[0].status, "PENDIENTE_EXCEPCION");
await atlAct(atlPag, "verificar", { confirmed: true }, 409);
const responseAtl = await atlAct(atlPag, "comunicar-falta-capacidad", {
  evidence,
  detail,
});
assert.equal(responseAtl.items[0].status, "CERRADA");
assert.equal(responseAtl.items[0].assigneeId, null);
console.log(
  `${pending.displayNumber}: Atlántico validado con PAG regional y respuesta por falta de cobertura.`,
);
