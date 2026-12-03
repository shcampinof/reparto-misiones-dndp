import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import { exampleReportPdf } from "../../src/demo-pdf.js";
const baseline = JSON.parse(
  readFileSync(
    new URL("../fixtures/intake-payloads.json", import.meta.url),
    "utf8",
  ),
);
const profiles = { INVESTIGACION: "demo-defensor", VICTIMAS: "demo-rjv" };
const labels = {
  INVESTIGACION: "Radicar solicitud",
  VICTIMAS: "Enviar a aprobación previa",
};
async function loginToken(request, userId) {
  const result = await request.post("/api/auth/demo-login", {
    data: { userId },
  });
  expect(result.ok()).toBe(true);
  return (await result.json()).accessToken;
}
test.beforeEach(async ({ request }) => {
  const token = await loginToken(request, "demo-admin");
  expect(
    (
      await request.post("/api/demo/reset", {
        headers: { Authorization: `Bearer ${token}` },
      })
    ).ok(),
  ).toBe(true);
});
async function enter(page, area) {
  await page.goto("/");
  if (area === "VICTIMAS")
    await page.getByRole("tab", { name: "Víctimas", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Ingresar al portal" }),
  ).toBeEnabled();
  await page.getByLabel("Perfil de acceso").selectOption(profiles[area]);
  await expect(page.getByLabel("Perfil de acceso")).toHaveValue(profiles[area]);
  await page.getByRole("button", { name: "Ingresar al portal" }).click();
  await page.getByRole("heading", { name: "Solicitudes y encargos" }).waitFor();
}
const next = (page) =>
  page.getByRole("button", { name: "Siguiente", exact: true }).click();
const confirm = (page, area) =>
  page
    .getByLabel(
      area === "INVESTIGACION"
        ? "Confirmo que la información está completa para radicar"
        : "Confirmo el envío a aprobación previa",
    )
    .check();
const mode = (page, index, label) =>
  page
    .getByRole("group", {
      name: `Cómo aportar documento ${index}`,
      exact: true,
    })
    .getByRole("button", { name: label, exact: true })
    .click();
const pdf = {
  name: "Solicitud-conservada.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from(exampleReportPdf("SOLICITUD")),
};

for (const area of Object.keys(profiles)) {
  test(`${area}: payload original, error junto al asistente y reintento con la misma identidad`, async ({
    page,
  }) => {
    const posted = [];
    await page.route("**/api/demo/*/solicitudes", async (route) => {
      posted.push(route.request().postDataJSON());
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          message: "No fue posible confirmar la solicitud",
        }),
      });
    });
    await enter(page, area);
    await page.locator(".intake-entry:visible > summary").click();
    for (let step = 0; step < 4; step++) await next(page);
    await expect(page.locator(".review-summary")).toContainText(
      area === "INVESTIGACION"
        ? baseline[area].spoa
        : baseline[area].externalId,
    );
    await expect(page.locator(".review-summary")).toContainText(
      area === "INVESTIGACION" ? "REF-SOL-2026-0099" : "REF-FORM-2026-0004",
    );
    await confirm(page, area);
    await page.getByRole("button", { name: labels[area], exact: true }).click();
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("Sus datos y soportes se conservan");
    await expect(alert).toBeFocused();
    const { submissionId, ...payload } = posted[0];
    expect(submissionId).toBeTruthy();
    expect(payload).toEqual(baseline[area]);
    await page
      .getByRole("button", { name: "Revisar proceso", exact: true })
      .click();
    await expect(
      page.getByLabel(
        area === "INVESTIGACION"
          ? "SPOA u otro identificador"
          : "Identificador o radicado",
      ),
    ).toHaveValue(
      area === "INVESTIGACION"
        ? baseline[area].spoa
        : baseline[area].externalId,
    );
    await page
      .getByRole("button", { name: "Volver a confirmación", exact: true })
      .click();
    await confirm(page, area);
    await page.getByRole("button", { name: labels[area], exact: true }).click();
    await expect(alert).toBeVisible();
    expect(posted).toHaveLength(2);
    expect(posted[1]).toEqual(posted[0]);
  });
  test(`${area}: cinco pasos adaptados a móvil, tableta, portátil y escritorio amplio`, async ({
    page,
  }) => {
    await enter(page, area);
    await page.locator(".intake-entry:visible > summary").click();
    for (let step = 0; step < 5; step++) {
      for (const [width, height] of [
        [360, 800],
        [390, 844],
        [768, 1024],
        [1366, 768],
        [1920, 1080],
      ]) {
        await page.setViewportSize({ width, height });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        const form = page.locator(".wizard-panel:visible form");
        await form
          .locator(".wizard-navigation")
          .evaluate((e) => e.scrollIntoView({ block: "nearest" }));
        await expect(
          page.getByRole("button", {
            name: step === 4 ? labels[area] : "Siguiente",
            exact: true,
          }),
        ).toBeInViewport();
      }
      if (step < 4) await next(page);
    }
  });
}

test("SPOA: error en español con foco y conservación de campos condicionales", async ({
  page,
}) => {
  await enter(page, "INVESTIGACION");
  await page.locator(".intake-entry:visible > summary").click();
  await next(page);
  const spoa = page.getByLabel("SPOA u otro identificador");
  await spoa.fill("123");
  await next(page);
  await expect(page.getByRole("alert")).toBeFocused();
  await expect(spoa).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("alert").getByRole("button").click();
  await expect(spoa).toBeFocused();
  await spoa.fill("000016000049202600808");
  await expect(spoa).not.toHaveAttribute("aria-invalid", "true");
  await page
    .getByLabel("Fecha de audiencia", { exact: true })
    .fill("2026-12-18");
  await page.getByLabel("Tiene audiencia programada").uncheck();
  await page.getByLabel("Tiene audiencia programada").check();
  await expect(
    page.getByLabel("Fecha de audiencia", { exact: true }),
  ).toHaveValue("2026-12-18");
  await next(page);
  await page.getByLabel("Aplica enfoque diferencial").check();
  await page
    .getByLabel("Enfoque diferencial", { exact: true })
    .fill("Ajuste de comunicación del caso");
  await page.getByLabel("Aplica enfoque diferencial").uncheck();
  await page.getByLabel("Aplica enfoque diferencial").check();
  await expect(
    page.getByLabel("Enfoque diferencial", { exact: true }),
  ).toHaveValue("Ajuste de comunicación del caso");
  await page.getByRole("button", { name: "Volver al paso 2: Proceso" }).click();
  await expect(spoa).toHaveValue("000016000049202600808");
});

test("Víctimas: F163, opciones de soporte, rechazo de archivo y escritura progresiva de URL", async ({
  page,
}) => {
  let sent;
  await page.route("**/api/demo/victimas/solicitudes", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        message: "Envío retenido para comprobar el soporte",
      }),
    });
  });
  await enter(page, "VICTIMAS");
  await page.locator(".intake-entry:visible > summary").click();
  for (let i = 0; i < 3; i++) await next(page);
  await page.getByLabel("Referencia documental 1").fill("");
  await next(page);
  await expect(page.getByRole("alert")).toContainText("Falta el F163");
  await page.getByRole("button", { name: "Ir al formato F163" }).click();
  await expect(page.getByLabel("Referencia documental 1")).toBeFocused();
  await mode(page, 1, "Archivo PDF");
  await page.getByLabel("Cargar archivo documental 1").setInputFiles(pdf);
  await expect(
    page.getByText(`Archivo seleccionado: ${pdf.name}`, { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Tipo documental 1")).toHaveValue("F163");
  await page.getByLabel("Cargar archivo documental 1").setInputFiles({
    name: "invalido.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("No es PDF"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "Se mantiene el soporte anterior",
  );
  await mode(page, 1, "Referencia");
  await expect(page.getByLabel("Referencia documental 1")).toHaveValue(
    pdf.name,
  );
  await next(page);
  await confirm(page, "VICTIMAS");
  await page
    .getByRole("button", { name: labels.VICTIMAS, exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Envío retenido");
  expect(sent.documents[0].file.contentBase64).toBe(
    pdf.buffer.toString("base64"),
  );
  await page
    .getByRole("button", { name: "Revisar servicios y soportes" })
    .click();
  await mode(page, 1, "Enlace de SharePoint");
  const url = page.getByLabel("URL de SharePoint documental 1");
  await url.pressSequentially(
    "https://entidad.sharepoint.com/documentos/F163.pdf",
  );
  await expect(url).toHaveValue(
    "https://entidad.sharepoint.com/documentos/F163.pdf",
  );
  await page.getByRole("button", { name: "Volver a confirmación" }).click();
  await confirm(page, "VICTIMAS");
  await page
    .getByRole("button", { name: labels.VICTIMAS, exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Envío retenido");
  expect(sent.documents[0].reference).toBe(
    "https://entidad.sharepoint.com/documentos/F163.pdf",
  );
  expect(sent.documents[0].file).toBeUndefined();
});

test("un borrador sin servicios permite llegar a la selección y conserva el contenido", async ({
  page,
  request,
}) => {
  const token = await loginToken(request, "demo-defensor");
  const result = await request.put(
    `/api/workspace/INVESTIGACION/drafts/${randomUUID()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      data: { revision: 0, data: { step: 0, services: [] } },
    },
  );
  expect(result.ok()).toBe(true);
  await enter(page, "INVESTIGACION");
  await page.locator(".intake-entry:visible > summary").click();
  await page.locator(".draft-panel > summary").click();
  await page
    .getByRole("button", { name: "Recuperar borrador" })
    .first()
    .click();
  await expect(
    page.getByText("Borrador recuperado", { exact: true }),
  ).toBeVisible();
  for (let i = 0; i < 3; i++) await next(page);
  await expect(
    page.getByRole("button", { name: "Siguiente", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("Seleccione al menos un servicio para continuar.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByLabel("Verificación investigativa en terreno", { exact: true })
    .check();
  await next(page);
  await expect(page.locator(".review-summary")).toContainText(
    baseline.INVESTIGACION.spoa,
  );
});

test("datos financieros y de contacto se conservan al plegar, volver y confirmar", async ({
  page,
}) => {
  let payload;
  await page.route("**/api/demo/victimas/solicitudes", async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "Comprobación de datos conservados" }),
    });
  });
  await enter(page, "VICTIMAS");
  await page.locator(".intake-entry:visible > summary").click();
  await next(page);
  await next(page);
  const person = page.locator(".person-row").first();
  await person.locator(".person-supplement > summary").click();
  await person
    .getByLabel("Ingreso laboral mensual a la fecha del hecho (financiero)")
    .fill("1200000.50");
  await person
    .getByLabel("Soporte del ingreso a la fecha del hecho")
    .fill("REF-INGRESOS");
  await person
    .getByLabel("Ingreso laboral mensual a la fecha del hecho (financiero)")
    .fill("-1");
  await person.locator(".person-supplement > summary").click();
  await next(page);
  await page
    .getByRole("alert")
    .getByRole("button", { name: /Ingreso laboral mensual/ })
    .click();
  await expect(person.locator(".person-supplement")).toHaveAttribute(
    "open",
    "",
  );
  await expect(
    person.getByLabel(
      "Ingreso laboral mensual a la fecha del hecho (financiero)",
    ),
  ).toBeFocused();
  await person
    .getByLabel("Ingreso laboral mensual a la fecha del hecho (financiero)")
    .fill("1200000.50");
  await person.locator(".person-supplement > summary").click();
  await person
    .getByLabel("Motivo de ausencia de contacto directo (solo víctima directa)")
    .fill("Contacto a través del núcleo familiar");
  await person.getByLabel("Tipo persona 1").selectOption("INDIRECTA");
  await person.getByLabel("Tipo persona 1").selectOption("DIRECTA");
  await expect(
    person.getByLabel(
      "Motivo de ausencia de contacto directo (solo víctima directa)",
    ),
  ).toHaveValue("Contacto a través del núcleo familiar");
  await next(page);
  await next(page);
  await confirm(page, "VICTIMAS");
  await page
    .getByRole("button", { name: labels.VICTIMAS, exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Comprobación de datos");
  expect(payload.persons[0].monthlyIncome).toBe("1200000.50");
  expect(payload.persons[0].incomeSupportReference).toBe("REF-INGRESOS");
  expect(payload.persons[0].contactUnavailableReason).toBe(
    "Contacto a través del núcleo familiar",
  );
});

test("corrección: cerrar conserva, foco atrapado, error y reenvío sin duplicar versión", async ({
  page,
  request,
}) => {
  const rjv = await loginToken(request, "demo-rjv");
  const created = await request.post("/api/demo/victimas/solicitudes", {
    headers: { Authorization: `Bearer ${rjv}` },
    data: {
      ...baseline.VICTIMAS,
      submissionId: randomUUID(),
      externalId: "RAD-CORRECCION-ASISTENTE",
    },
  });
  expect(created.ok()).toBe(true);
  const item = (await created.json()).request.items[0];
  const pag = await loginToken(request, "demo-pag-victimas");
  const auth = { Authorization: `Bearer ${pag}` };
  expect(
    (
      await request.post(
        `/api/demo/victimas/items/${item.id}/devolver-solicitud`,
        {
          headers: auth,
          data: { observation: "Precisar la referencia del proceso" },
        },
      )
    ).ok(),
  ).toBe(true);
  let attempts = 0;
  const posted = [];
  await page.route(
    "**/api/demo/victimas/items/*/corregir-reenviar",
    async (route) => {
      attempts++;
      posted.push(route.request().postDataJSON());
      if (attempts === 1)
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "Reenvío no confirmado" }),
        });
      else await route.continue();
    },
  );
  await enter(page, "VICTIMAS");
  const opener = page
    .getByRole("button", { name: "Abrir asistente de corrección" })
    .first();
  await opener.click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Proceso corregido")
    .fill("Proceso precisado para el PAG");
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(dialog.getByLabel("Proceso corregido")).toHaveValue(
    "Proceso precisado para el PAG",
  );
  await next(page);
  for (const width of [360, 768, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    const dialogBounds = await dialog.boundingBox();
    const peopleBounds = await dialog.locator(".persons-editor").boundingBox();
    expect(peopleBounds.width).toBeGreaterThan(dialogBounds.width * 0.8);
    if (width === 360)
      expect(
        (await dialog.getByLabel("Identificación persona 1").boundingBox())
          .width,
      ).toBeGreaterThan(dialogBounds.width * 0.6);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await next(page);
  await dialog
    .getByLabel("Descripción obligatoria de la corrección")
    .fill("Referencia precisada conservando documentos anteriores");
  const last = dialog.getByRole("button", {
    name: "Reenviar corrección al PAG",
  });
  await last.focus();
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: "Cerrar", exact: true }),
  ).toBeFocused();
  await last.click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Reenvío no confirmado",
  );
  await expect(
    dialog.getByLabel("Descripción obligatoria de la corrección"),
  ).toHaveValue("Referencia precisada conservando documentos anteriores");
  await last.click();
  await expect(dialog).toHaveCount(0);
  expect(posted[1]).toEqual(posted[0]);
  await expect(
    page.getByText("Solicitud corregida y reenviada al PAG", { exact: true }),
  ).toBeVisible();
});

test("fallo al guardar borrador: aviso visible y reintento conserva campos", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/api/workspace/INVESTIGACION/drafts/*", async (route) => {
    if (fail && route.request().method() === "PUT")
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Guardado no disponible" }),
      });
    else await route.continue();
  });
  await enter(page, "INVESTIGACION");
  await page.locator(".intake-entry:visible > summary").click();
  await next(page);
  await page
    .getByLabel("SPOA u otro identificador")
    .fill("000016000049202600707");
  await page.getByRole("button", { name: "Guardar borrador ahora" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "el contenido sigue en pantalla",
  );
  fail = false;
  await page.getByRole("button", { name: "Guardar borrador ahora" }).click();
  await expect(
    page.getByText("Borrador guardado en servidor", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("SPOA u otro identificador")).toHaveValue(
    "000016000049202600707",
  );
});

test("radicación confirmada permanece confirmada si falla el refresco de la bandeja", async ({
  page,
}) => {
  let committed = false;
  await page.route("**/api/demo/investigacion/solicitudes", async (route) => {
    const response = await route.fetch();
    committed = response.ok();
    await route.fulfill({ response });
  });
  await page.route("**/api/demo/bootstrap", async (route) => {
    if (committed)
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Consulta no disponible" }),
      });
    else await route.continue();
  });
  await enter(page, "INVESTIGACION");
  await page.locator(".intake-entry:visible > summary").click();
  for (let i = 0; i < 4; i++) await next(page);
  await confirm(page, "INVESTIGACION");
  await page
    .getByRole("button", { name: labels.INVESTIGACION, exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Confirmación de radicación" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toContainText(
    "La operación se confirmó",
  );
  await expect(
    page.getByText("No se pudo confirmar el envío", { exact: true }),
  ).toHaveCount(0);
});

test("la lectura del PDF bloquea el avance y conserva el soporte al finalizar", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeReader = window.FileReader;
    window.FileReader = class extends NativeReader {
      readAsDataURL(file) {
        window.releaseIntakePdf = () => super.readAsDataURL(file);
      }
    };
  });
  await enter(page, "VICTIMAS");
  await page.locator(".intake-entry:visible > summary").click();
  for (let i = 0; i < 3; i++) await next(page);
  await mode(page, 1, "Archivo PDF");
  await page.getByLabel("Cargar archivo documental 1").setInputFiles(pdf);
  await expect(
    page.getByText("Leyendo el PDF; espere antes de continuar…", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Procesando...", exact: true }),
  ).toBeDisabled();
  await page.evaluate(() => window.releaseIntakePdf());
  await expect(
    page.getByText(`Archivo seleccionado: ${pdf.name}`, { exact: true }),
  ).toBeVisible();
  await next(page);
  await expect(page.locator(".review-summary")).toContainText(pdf.name);
});
