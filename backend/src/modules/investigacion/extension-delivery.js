// D authorized by the user on 2026-12-02; no institutional term policy approval.
export const extensionDeliveryRule = "D-PRORROGA-ENTREGA-20261202";
export const extensionDeliveryStatus = "SIN_EFECTO_POR_ENTREGA";

export function resolveExtensionOnDelivery({
  state,
  request,
  item,
  extension,
  product,
  actor,
  at,
  regularizationId = null,
}) {
  if (request.area !== "INVESTIGACION")
    throw new Error("EXTENSION_DELIVERY_AREA_INVALID");
  if (extension.status !== "SOLICITADA") return false;
  const eventId = `${extensionDeliveryRule}:${extension.id}:${product.id}`;
  extension.status = extensionDeliveryStatus;
  extension.resolution = {
    rule: extensionDeliveryRule,
    reason: "ENTREGA_INFORME",
    eventId,
    actor,
    at,
    productId: product.id,
    deliveredAt: product.createdAt,
    deliveredBy: product.author,
    ...(regularizationId ? { regularizationId } : {}),
  };
  item.timeline.push({
    at,
    from: item.status,
    to: item.status,
    actor,
    type: extensionDeliveryStatus,
    eventId,
    extensionId: extension.id,
    productId: product.id,
    message:
      "Petición de prórroga sin efecto por entrega del informe; conserva el vencimiento",
  });
  state.audit.push({
    type: extensionDeliveryStatus,
    eventId,
    at,
    actor,
    area: request.area,
    requestId: request.id,
    itemId: item.id,
    extensionId: extension.id,
    productId: product.id,
    rule: extensionDeliveryRule,
    ...(regularizationId ? { regularizationId } : {}),
  });
  return true;
}
