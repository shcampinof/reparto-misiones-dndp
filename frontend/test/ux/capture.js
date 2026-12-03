import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import process from "node:process";

// Run against the isolated synthetic fixture, never the Oracle service.
const baseURL = process.argv[2] || "http://127.0.0.1:5178";
const phase = process.argv[3] || "despues";
if (
  !/^http:\/\/127\.0\.0\.1:517[89]$/.test(baseURL) ||
  !["antes", "despues"].includes(phase)
)
  throw new Error("Use el servidor aislado 5178/5179 y fase antes/despues.");
const output = new URL("../../../docs/ux/incremento-1/", import.meta.url);
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch();
const measurements = [];
try {
  for (const [user, area] of [
    ["demo-defensor", "INVESTIGACION"],
    ["demo-investigador", "INVESTIGACION"],
    ["demo-pag-investigacion", "INVESTIGACION"],
    ["demo-admin", "INVESTIGACION"],
    ["demo-rjv", "VICTIMAS"],
    ["demo-perito-financiero", "VICTIMAS"],
    ["demo-pag-victimas", "VICTIMAS"],
  ]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(baseURL);
    if (area === "VICTIMAS")
      await page.getByRole("tab", { name: "Víctimas", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Ingresar al portal" }),
    ).toBeEnabled();
    await page.getByLabel("Perfil de acceso").selectOption(user);
    await expect(page.getByLabel("Perfil de acceso")).toHaveValue(user);
    await page.getByRole("button", { name: "Ingresar al portal" }).click();
    await page
      .getByRole("heading", { name: "Solicitudes y encargos", exact: true })
      .waitFor();
    for (const [viewport, width, height] of [
      ["amplio", 1440, 900],
      ["portatil", 1366, 768],
      ["movil", 390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: new URL(`${phase}-${user}-${viewport}.png`, output).pathname,
      });
      const info = await page.evaluate(() => {
        const box = (selector) => {
          const element = document.querySelector(selector);
          return element && element.getClientRects().length
            ? Math.round(element.getBoundingClientRect().top + scrollY)
            : null;
        };
        return {
          bandejaY: box(".request-section"),
          filtrosY: box(".request-filters"),
          primerEncargoY: box(".item-card:not([hidden])"),
          formularioY: box(".creation-panel"),
          accesoRadicacionY: box(".intake-entry:not([hidden]) > summary"),
          estadoTecnicoY: box(".maintenance-panel > summary"),
          cabeceraAltura: Math.round(
            document.querySelector(".demo-header").getBoundingClientRect()
              .height,
          ),
          overflow: document.documentElement.scrollWidth > innerWidth,
          altura: document.documentElement.scrollHeight,
        };
      });
      measurements.push({
        user,
        area,
        viewport,
        width,
        height,
        ...info,
        errors,
      });
    }
    await context.close();
  }
  await fs.writeFile(
    new URL(`${phase}-mediciones.json`, output),
    JSON.stringify(measurements, null, 2) + "\n",
  );
  if (measurements.some((entry) => entry.overflow || entry.errors.length)) {
    throw new Error(
      "La inspección encontró desbordamiento o errores JavaScript; revise las mediciones.",
    );
  }
  console.log(
    `${measurements.length} capturas y mediciones guardadas en ${output.pathname}`,
  );
} finally {
  await browser.close();
}
