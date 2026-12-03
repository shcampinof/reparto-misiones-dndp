import { createHash } from "node:crypto";
import { AppError } from "../../shared/errors.js";
import {
  extensionDeliveryRule,
  resolveExtensionOnDelivery,
} from "./extension-delivery.js";

const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const fail = (code) => {
  throw new AppError(
    409,
    code,
    "Revise el plan de regularización de prórrogas",
  );
};

function deliveryFor(item, extension) {
  const requested = Date.parse(extension.requestedAt);
  if (!Number.isFinite(requested)) return null;
  return (item.products || [])
    .filter(
      (product) =>
        typeof product.id === "string" &&
        product.id.length > 0 &&
        typeof product.author === "string" &&
        product.author.length > 0 &&
        product.type === "INFORME_INVESTIGACION" &&
        // Equal timestamps cannot prove that the request preceded the report.
        Date.parse(product.createdAt) > requested &&
        (item.timeline || []).some(
          (event) =>
            event.to === "INFORME_ENTREGADO" &&
            event.from !== event.to &&
            event.at === product.createdAt &&
            event.actor === product.author,
        ),
    )
    .sort(
      (a, b) =>
        Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
        a.version - b.version,
    )[0];
}

// Pure preview: no database access, narratives or document contents in the plan.
export function planExtensionRegularization(state, requestId) {
  const request = state.requests.find((entry) => entry.id === requestId);
  if (request?.area !== "INVESTIGACION")
    fail("EXTENSION_REGULARIZATION_REQUEST_INVALID");
  const entries = [],
    issues = [];
  for (const item of request.items)
    for (const extension of item.termExtensions || []) {
      if (extension.status !== "SOLICITADA") continue;
      const product = deliveryFor(item, extension);
      if (
        !product ||
        ![
          "EN_EJECUCION",
          "INFORME_ENTREGADO",
          "APROBADO_PENDIENTE_ENVIO",
          "CERRADA",
        ].includes(item.status)
      ) {
        issues.push({
          itemId: item.id,
          extensionId: extension.id,
          code: "DELIVERY_EVIDENCE_REQUIRED",
        });
        continue;
      }
      entries.push({
        itemId: item.id,
        extensionId: extension.id,
        productId: product.id,
        expectedHash: hash({
          status: item.status,
          dueDate: item.dueDate,
          extension,
          product,
        }),
      });
    }
  const plan = { rule: extensionDeliveryRule, requestId, entries, issues };
  return { ...plan, sha256: hash(plan) };
}

// Called only by the explicit maintenance procedure, never at app startup.
export function applyExtensionRegularization(
  repository,
  plan,
  { actor, at, operationId },
) {
  if (
    !/^[A-Za-z0-9_.:-]{1,100}$/.test(operationId || "") ||
    typeof actor !== "string" ||
    !actor.trim() ||
    actor.length > 256 ||
    !Number.isFinite(Date.parse(at))
  )
    fail("EXTENSION_REGULARIZATION_CONTEXT_REQUIRED");
  const { sha256, ...content } = plan;
  if (sha256 !== hash(content) || plan.rule !== extensionDeliveryRule)
    fail("EXTENSION_REGULARIZATION_PLAN_INVALID");
  if (plan.issues.length || !plan.entries.length)
    fail("EXTENSION_REGULARIZATION_PLAN_NOT_ACTIONABLE");
  return repository.transaction((state) => {
    const previous = state.audit.find(
      (entry) =>
        entry.type === "REGULARIZACION_PRORROGA_ENTREGA" &&
        entry.operationId === operationId,
    );
    if (previous) {
      if (previous.planHash !== sha256 || previous.actor !== actor)
        fail("EXTENSION_REGULARIZATION_OPERATION_CONFLICT");
      return {
        status: "YA_APLICADA",
        resolved: previous.resolved,
        operationId,
      };
    }
    if (planExtensionRegularization(state, plan.requestId).sha256 !== sha256)
      fail("EXTENSION_REGULARIZATION_PLAN_STALE");
    const request = state.requests.find((entry) => entry.id === plan.requestId);
    for (const entry of plan.entries) {
      const item = request.items.find(
        (candidate) => candidate.id === entry.itemId,
      );
      resolveExtensionOnDelivery({
        state,
        request,
        item,
        extension: item.termExtensions.find(
          (candidate) => candidate.id === entry.extensionId,
        ),
        product: item.products.find(
          (candidate) => candidate.id === entry.productId,
        ),
        actor,
        at,
        regularizationId: operationId,
      });
    }
    state.audit.push({
      type: "REGULARIZACION_PRORROGA_ENTREGA",
      rule: extensionDeliveryRule,
      operationId,
      actor,
      at,
      requestId: request.id,
      planHash: sha256,
      resolved: plan.entries.length,
    });
    return { status: "APLICADA", resolved: plan.entries.length, operationId };
  });
}
