import assert from "node:assert/strict";
import { chromium } from "playwright";

const testUrl = process.argv[2];
assert.ok(testUrl, "Indique la URL de SIGIP-DP de pruebas");
const ready = await fetch(new URL("/api/ready", testUrl)).then((response) =>
  response.json(),
);
assert.equal(ready.checks.persistence, "oracle-transactional");
const browser = await chromium.launch({ headless: true });

try {
  for (const profile of [
    {
      account: "demo-defensor",
      viewport: { width: 1440, height: 900 },
      classifications: [
        "DEFENSA_TECNICA",
        "ASUNTOS_PRIVADOS",
        "ASUNTOS_PUBLICOS",
      ],
      line: "ASUNTOS_PRIVADOS",
      caseLabel: "Radicado judicial",
    },
    {
      account: "demo-rjv",
      viewport: { width: 390, height: 844 },
      classifications: ["VICTIMAS"],
      line: "VICTIMAS",
      caseLabel: "Identificador o radicado",
    },
  ]) {
    const page = await browser.newPage({ viewport: profile.viewport });
    try {
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(testUrl);
      await page
        .getByRole("option", { name: /Representante judicial de víctimas/i })
        .waitFor({ state: "attached" });
      assert.equal(
        await page
          .getByRole("tablist", { name: "Seleccione el área de trabajo" })
          .count(),
        0,
      );
      await page.getByLabel("Perfil de acceso").selectOption(profile.account);
      const loaded = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/demo/bootstrap" &&
          response.ok(),
      );
      await page.getByRole("button", { name: "Ingresar al portal" }).click();
      const { requests, missionWorkflow } = await (await loaded).json();
      assert.equal(missionWorkflow.active, true);
      await page
        .getByRole("heading", { name: "Misiones de trabajo", exact: true })
        .waitFor();
      const header = page.locator(".demo-header");
      const logo = header.getByRole("img", {
        name: "Defensoría del Pueblo de Colombia",
      });
      await logo.waitFor();
      assert.ok(await logo.evaluate((img) => img.decode().then(() => true)));
      assert.ok(
        await page
          .locator("html")
          .evaluate((root) => root.scrollWidth <= root.clientWidth),
        "La bandeja cabe en la pantalla",
      );
      const notifications = header.locator(".notification-tray > summary");
      const triggerBefore = await notifications.boundingBox();
      await notifications.click();
      const panel = header.locator(".notification-panel");
      await panel.waitFor();
      const bounds = await panel.boundingBox();
      assert.ok(
        bounds.x >= 0 && bounds.x + bounds.width <= profile.viewport.width,
      );
      assert.deepEqual(await notifications.boundingBox(), triggerBefore);
      await notifications.click();
      assert.equal(
        await page.getByRole("navigation", { name: "Cambiar área" }).count(),
        0,
      );
      assert.equal(
        await page.locator("#bandeja .request-card").count(),
        requests.filter((item) => item.mission).length,
      );
      const older = requests.filter((item) => !item.mission).length;
      if (older) {
        await page
          .getByRole("button", { name: "Ver expedientes anteriores" })
          .click();
        await page
          .getByRole("heading", { name: "Expedientes anteriores", exact: true })
          .waitFor();
        assert.equal(
          await page.locator("#bandeja .request-card").count(),
          older,
        );
        await page
          .getByRole("button", { name: "Volver a misiones AAJ-PXX" })
          .click();
      }
      const entry = page.locator(".intake-entry > summary");
      assert.equal(await entry.count(), 1);
      assert.equal(await entry.innerText(), "Nueva misión de trabajo");
      await entry.click();
      await page
        .getByRole("button", { name: "Siguiente", exact: true })
        .click();
      const types = page.getByLabel("Tipo de misión");
      assert.deepEqual(
        await types
          .locator('option[value]:not([value=""])')
          .evaluateAll((options) => options.map((option) => option.value)),
        profile.classifications,
      );
      await types.selectOption(profile.line);
      await page.getByLabel("Materia de la actuación").selectOption("CIVIL");
      await page.getByLabel(profile.caseLabel, { exact: true }).waitFor();
      if (missionWorkflow.operationalTiming) {
        await page
          .getByLabel("Motivo de atención inmediata")
          .selectOption("ORDEN_JUDICIAL");
        await page.getByLabel("Referencia del soporte oficial").waitFor();
        await page
          .getByLabel("Vencimiento fijado por la orden, si aplica")
          .waitFor();
        if (profile.account === "demo-rjv") {
          await page
            .getByLabel("Motivo de atención inmediata")
            .selectOption("ORDINARIA");
          await page.getByLabel("Área o programa").fill("Validación AAJ");
          await page.getByLabel("Etapa procesal").fill("Prueba");
          await page
            .getByRole("button", { name: "Siguiente", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Siguiente", exact: true })
            .click();
          const territory = page.getByLabel("Territorio de la solicitud");
          await territory.selectOption("ATLANTICO");
          assert.equal(await territory.inputValue(), "ATLANTICO");
        }
      }
      assert.deepEqual(errors, []);
      console.log(
        `${profile.account}: encabezado, notificaciones, bandeja AAJ-PXX y clasificación verificados a ${profile.viewport.width} px.`,
      );
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
