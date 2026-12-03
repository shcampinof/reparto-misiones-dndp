import { test, expect } from "@playwright/test";
import { Buffer } from "node:buffer";
import { exampleReportPdf } from "../../src/demo-pdf.js";

test.beforeEach(async ({ request }) => {
  const response = await request.post("/api/auth/demo-login", {
    data: { userId: "demo-admin" },
  });
  const { accessToken } = await response.json();
  const reset = await request.post("/api/demo/reset", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(reset.ok()).toBe(true);
});

async function enter(page, user = "demo-defensor", area = "INVESTIGACION") {
  await page.goto("/");
  if (area === "VICTIMAS")
    await page.getByRole("tab", { name: "Víctimas", exact: true }).click();
  await page.getByLabel("Perfil de acceso").selectOption(user);
  await page.getByRole("button", { name: "Ingresar al portal" }).click();
  await expect(
    page.getByRole("heading", { name: "Solicitudes y encargos", exact: true }),
  ).toBeVisible();
}
const search = (page) =>
  page.getByLabel("Buscar misión, SPOA, radicado o responsable");

for (const [user, area] of [
  ["demo-defensor", "INVESTIGACION"],
  ["demo-investigador", "INVESTIGACION"],
  ["demo-pag-investigacion", "INVESTIGACION"],
  ["demo-rjv", "VICTIMAS"],
  ["demo-perito-financiero", "VICTIMAS"],
  ["demo-pag-victimas", "VICTIMAS"],
]) {
  test(`${user}: bandeja accesible y sin desbordamiento en tres tamaños`, async ({
    page,
  }) => {
    await enter(page, user, area);
    for (const [width, height] of [
      [1440, 900],
      [1366, 768],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      const position = await page.locator(".request-section").boundingBox();
      expect(position.y).toBeLessThan(height - 150);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(search(page)).toBeVisible();
    }
    await expect(
      page.getByRole("navigation", { name: "Cambiar área" }),
    ).toHaveCount(0);
  });
}

test("administración prioriza estado técnico y conserva filtros separados por área", async ({
  page,
}) => {
  await enter(page, "demo-admin");
  const technical = page.locator(".maintenance-panel");
  await expect(technical).toHaveAttribute("open", "");
  expect((await technical.boundingBox()).y).toBeLessThan(200);
  await expect(
    page.getByRole("button", { name: "Aprobar solicitud", exact: true }),
  ).toHaveCount(0);
  await page.locator(".service-catalog > summary").click();
  await page.getByLabel("Buscar en el catálogo").fill("ambiental");
  await search(page).fill("consulta investigación");
  await page.getByRole("button", { name: /^En ejecución/ }).click();
  await page.getByRole("button", { name: "Víctimas", exact: true }).click();
  await expect(search(page)).toHaveValue("");
  await expect(page.getByLabel("Buscar en el catálogo")).toHaveValue("");
  await page.getByLabel("Buscar en el catálogo").fill("financiero");
  await search(page).fill("consulta víctimas");
  await page
    .getByRole("button", { name: "Investigación", exact: true })
    .click();
  await expect(search(page)).toHaveValue("consulta investigación");
  await expect(page.getByLabel("Buscar en el catálogo")).toHaveValue(
    "ambiental",
  );
  await expect(
    page.getByRole("button", { name: /^En ejecución/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Víctimas", exact: true }).click();
  await expect(search(page)).toHaveValue("consulta víctimas");
  await expect(page.getByLabel("Buscar en el catálogo")).toHaveValue(
    "financiero",
  );
});

test("filtros combinados, resumen persistente, limpieza y vacío explicativo", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: /^En ejecución/ }).click();
  await page.locator(".advanced-filters > summary").click();
  const filters = page.locator(".request-filters");
  await filters.getByLabel("Regional", { exact: true }).selectOption("BOGOTA");
  await filters
    .getByLabel("Estado", { exact: true })
    .selectOption("EN_EJECUCION");
  await expect(page.locator(".item-card:visible")).toHaveCount(2);
  await filters
    .getByLabel("Servicio", { exact: true })
    .selectOption("SVC_INV_VERIFICACION_TERRENO");
  await expect(page.locator(".item-card:visible")).toHaveCount(1);
  await filters
    .getByLabel("Responsable", { exact: true })
    .selectOption({ label: "Mateo Herrera" });
  await expect(page.locator(".item-card:visible")).toHaveCount(1);
  await filters.getByLabel("Solo vencidos", { exact: true }).check();
  await expect(page.locator(".item-card:visible")).toHaveCount(0);
  await page.locator(".advanced-filters > summary").click();
  await expect(page.locator(".advanced-filters > summary")).toContainText(
    "5 activos",
  );
  await search(page).fill("SIN-COINCIDENCIA");
  await expect(
    page.getByText("No hay coincidencias con estos filtros", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".request-card:visible")).toHaveCount(0);
  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(search(page)).toHaveValue("");
  await expect(page.locator(".item-card:visible")).toHaveCount(2);
  await expect(page.locator(".result-count")).toContainText("2 encargos");
});

test("plegar radicación y consultar otra bandeja conserva campos, paso y archivo", async ({
  page,
}) => {
  await enter(page);
  const entry = page.locator(".intake-entry:visible");
  await expect(entry).not.toHaveAttribute("open");
  await entry.locator(":scope > summary").click();
  await page.getByRole("button", { name: "Siguiente", exact: true }).click();
  await page
    .getByLabel("SPOA u otro identificador")
    .fill("000016000049202600888");
  await page.getByRole("button", { name: "Siguiente", exact: true }).click();
  await page.getByRole("button", { name: "Siguiente", exact: true }).click();
  await page.getByLabel("Cargar archivo documental 1").setInputFiles({
    name: "Borrador-conservado.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(exampleReportPdf("BORRADOR")),
  });
  await entry.locator(":scope > summary").click();
  await search(page).fill("110016");
  await page.getByRole("button", { name: /^En ejecución/ }).click();
  await page.locator(".service-catalog > summary").click();
  await page.getByLabel("Buscar en el catálogo").fill("ambiental");
  await entry.locator(":scope > summary").click();
  expect(
    await page
      .getByLabel("Cargar archivo documental 1")
      .evaluate((element) => element.files[0]?.name),
  ).toBe("Borrador-conservado.pdf");
  await page.getByRole("button", { name: "Anterior", exact: true }).click();
  await page.getByRole("button", { name: "Anterior", exact: true }).click();
  await expect(page.getByLabel("SPOA u otro identificador")).toHaveValue(
    "000016000049202600888",
  );
  await expect(search(page)).toHaveValue("110016");
  await expect(page.getByLabel("Buscar en el catálogo")).toHaveValue(
    "ambiental",
  );
});

test("texto de una actuación sobrevive a cambiar bandeja y filtrar", async ({
  page,
}) => {
  await enter(page, "demo-investigador-mateo");
  await page.getByRole("button", { name: /^En ejecución/ }).click();
  const text = page.getByLabel("Descripción de la actuación").first();
  await text.fill("Avance todavía sin enviar: conservar al consultar.");
  await page.getByRole("button", { name: /^Cerrados/ }).click();
  await page.getByRole("button", { name: /^En ejecución/ }).click();
  await expect(text).toHaveValue(
    "Avance todavía sin enviar: conservar al consultar.",
  );
  await search(page).fill("sin resultado");
  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(text).toHaveValue(
    "Avance todavía sin enviar: conservar al consultar.",
  );
});

test("teclado salta a bandeja sin cambiar ruta, foco visible y detalle devuelve foco", async ({
  page,
}) => {
  await enter(page);
  const url = page.url();
  await page.locator(".skip-link").focus();
  expect(
    await page
      .locator(".skip-link")
      .evaluate((e) => getComputedStyle(e).clipPath),
  ).toBe("none");
  await page.keyboard.press("Enter");
  await expect(page.locator("#bandeja")).toBeFocused();
  expect(page.url()).toBe(url);
  const advanced = page.locator(".advanced-filters > summary");
  await advanced.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".advanced-filters")).toHaveAttribute("open", "");
  expect(await advanced.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe(
    "solid",
  );
  const opener = page
    .getByRole("button", { name: "Ver detalle del caso" })
    .first();
  await opener.click();
  await expect(
    page.getByRole("button", { name: "Cerrar detalle" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});

test("carga, error de consulta y reintento accesibles", async ({ page }) => {
  let fail = true;
  let release;
  const loadingGate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/api/demo/bootstrap", async (route) => {
    if (fail) {
      await loadingGate;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Servicio de consulta no disponible" }),
      });
    } else await route.continue();
  });
  await page.goto("/");
  await page.getByLabel("Perfil de acceso").selectOption("demo-defensor");
  await page.getByRole("button", { name: "Ingresar al portal" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cargando el sistema...",
  );
  release();
  await expect(page.getByRole("alert")).toContainText(
    "Servicio de consulta no disponible",
  );
  fail = false;
  await page.getByRole("button", { name: "Reintentar carga" }).click();
  await expect(
    page.getByRole("heading", { name: "Solicitudes y encargos" }),
  ).toBeVisible();
});

for (const count of [0, 1, 40]) {
  test(`${count} solicitudes: textos largos y varios ítems conservan su relación en móvil`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/demo/bootstrap", async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      const source = data.requests.find(
        (request) => request.area === "INVESTIGACION",
      );
      data.requests = Array.from({ length: count }, (_, index) => ({
        ...source,
        id: `UX-${index}`,
        displayNumber: `UX-${index}`,
        externalId: `CONSULTA-${index}`,
        summary:
          "Descripción extensa del caso para comprobar la lectura y el ajuste de línea. ".repeat(
            6,
          ),
        aggregateCounts: { totalItems: 2, closedItems: 0 },
        items: [0, 1].map((child) => ({
          ...source.items[0],
          id: `UX-${index}-${child}`,
          status: "ASIGNADA",
          serviceLabel: `Servicio ${child} · ${"Nombre técnico extenso ".repeat(5)}${"A".repeat(90)}`,
        })),
      }));
      data.dashboards.INVESTIGACION.requestCount = count;
      await route.fulfill({ response, json: data });
    });
    await enter(page);
    await expect(page.locator(".request-card:visible")).toHaveCount(count);
    await expect(page.locator(".item-card:visible")).toHaveCount(count * 2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (count) {
      await expect(
        page
          .locator(".request-card:visible")
          .first()
          .locator(".item-card:visible"),
      ).toHaveCount(2);
      await search(page).fill(`CONSULTA-${count - 1}`);
      await expect(page.locator(".request-card:visible")).toHaveCount(1);
      await expect(page.locator(".result-count")).toContainText(
        "2 encargos en 1 solicitud",
      );
    } else
      await expect(
        page.getByText("Sin encargos en esta bandeja", { exact: true }),
      ).toBeVisible();
  });
}
