import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import process from "node:process";
const base = "http://127.0.0.1:5188";
const phase = process.argv[2] || "despues";
if (!["antes", "despues"].includes(phase)) throw new Error("Fase no válida");
const output = new URL("../../../docs/ux/radicacion/", import.meta.url);
await fs.mkdir(output, { recursive: true });
const call = async (path, token, data) => {
  const response = await fetch(`${base}/api/${path}`, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || result.message);
  return result;
};
const ready = await call("ready");
if (ready.checks.persistence !== "demo-memory-resettable")
  throw new Error("Solo fixture de pruebas en memoria");
const admin = (await call("auth/demo-login", null, { userId: "demo-admin" }))
  .accessToken;
await call("demo/reset", admin, {});
const browser = await chromium.launch();
const measurements = [];
const payloads = {};
async function enter(page, user, area) {
  await page.goto(base);
  if (area === "VICTIMAS")
    await page.getByRole("tab", { name: "Víctimas", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Ingresar al portal" }),
  ).toBeEnabled();
  await page.getByLabel("Perfil de acceso").selectOption(user);
  await expect(page.getByLabel("Perfil de acceso")).toHaveValue(user);
  await page.getByRole("button", { name: "Ingresar al portal" }).click();
  await page.getByRole("heading", { name: "Solicitudes y encargos" }).waitFor();
}
async function capture(page, target, key, errors) {
  for (const [name, width, height] of [
    ["amplio", 1440, 900],
    ["portatil", 1366, 768],
    ["movil", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await target.evaluate((e) => e.scrollIntoView({ block: "start" }));
    await page.screenshot({
      path: new URL(`${phase}-${key}-${name}.png`, output).pathname,
    });
    measurements.push({
      key,
      viewport: name,
      width,
      height,
      ...(await target.evaluate((e) => ({
        formHeight: Math.round(e.getBoundingClientRect().height),
        overflow: document.documentElement.scrollWidth > innerWidth,
      }))),
      errors: [...errors],
    });
  }
}
try {
  for (const [area, user] of [
    ["INVESTIGACION", "demo-defensor"],
    ["VICTIMAS", "demo-rjv"],
  ]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await enter(page, user, area);
    await page.locator(".intake-entry:visible > summary").click();
    const target = page.locator(".wizard-panel:visible");
    for (let step = 0; step < 5; step++) {
      await capture(
        page,
        target,
        `${area.toLowerCase()}-paso-${step + 1}`,
        errors,
      );
      if (step < 4)
        await page
          .getByRole("button", { name: "Siguiente", exact: true })
          .click();
    }
    await page.route("**/api/demo/*/solicitudes", async (route) => {
      const data = route.request().postDataJSON();
      delete data.submissionId;
      payloads[area] = data;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          message:
            "No fue posible confirmar el envío. Reintente la misma solicitud.",
        }),
      });
    });
    await page
      .getByLabel(
        area === "INVESTIGACION"
          ? "Confirmo que la información está completa para radicar"
          : "Confirmo el envío a aprobación previa",
      )
      .check();
    await page
      .getByRole("button", {
        name:
          area === "INVESTIGACION"
            ? "Radicar solicitud"
            : "Enviar a aprobación previa",
        exact: true,
      })
      .click();
    await page.getByRole("alert").waitFor();
    await capture(page, target, `${area.toLowerCase()}-error`, errors);
    await context.close();
  }
  const pag = (
    await call("auth/demo-login", null, { userId: "demo-pag-victimas" })
  ).accessToken;
  const data = await call("demo/bootstrap", pag);
  const item = data.requests
    .filter((r) => r.area === "VICTIMAS")
    .flatMap((r) => r.items)
    .find((i) => i.status === "PENDIENTE_APROBACION_PAG");
  await call(`demo/victimas/items/${item.id}/devolver-solicitud`, pag, {
    observation:
      "Precisar la referencia del proceso y conservar los soportes aportados.",
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, "demo-rjv", "VICTIMAS");
  await page
    .getByRole("button", { name: "Abrir asistente de corrección" })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Proceso corregido")
    .fill("Referencia del proceso precisada para revisión del PAG");
  for (let step = 0; step < 3; step++) {
    await capture(page, dialog, `correccion-paso-${step + 1}`, errors);
    if (step < 2)
      await dialog
        .getByRole("button", { name: "Siguiente", exact: true })
        .click();
  }
  await context.close();
  await fs.writeFile(
    new URL(`${phase}-mediciones.json`, output),
    JSON.stringify(measurements, null, 2) + "\n",
  );
  if (phase === "antes")
    await fs.writeFile(
      new URL("../fixtures/intake-payloads.json", import.meta.url),
      JSON.stringify(payloads, null, 2) + "\n",
    );
  if (measurements.some((m) => m.overflow || m.errors.length))
    throw new Error("Se detectó desbordamiento o error de página");
  if (phase === "despues")
    assert.deepEqual(
      payloads,
      JSON.parse(
        await fs.readFile(
          new URL("../fixtures/intake-payloads.json", import.meta.url),
          "utf8",
        ),
      ),
    );
  console.log(
    `${measurements.length} capturas ${phase}; sin desbordamiento ni errores JavaScript.`,
  );
} finally {
  await browser.close();
}
