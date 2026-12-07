import assert from "node:assert/strict";
import { chromium } from "playwright";

const [url, mission] = process.argv.slice(2);
assert.ok(
  url && mission,
  "Indique la URL y el número de una misión ficticia de Víctimas ya remitida",
);
const browser = await chromium.launch({ headless: true });

try {
  for (const [profile, authorized] of [
    ["demo-rjv", true],
    ["demo-pag-victimas", false],
  ]) {
    const page = await browser.newPage({ acceptDownloads: true });
    try {
      await page.goto(url);
      await page.getByLabel("Perfil de acceso").selectOption(profile);
      await page.getByRole("button", { name: "Ingresar al portal" }).click();
      await page.getByRole("button", { name: /^Cerrados/ }).click();
      const card = page.locator(".request-card").filter({
        has: page.getByRole("heading", { name: mission, exact: true }),
      });
      await card.waitFor();
      const pdf = card.getByRole("button", { name: /^Descargar PDF/ });
      if (authorized) {
        await pdf.waitFor();
        assert.equal(await pdf.count(), 1);
        const event = page.waitForEvent("download");
        await pdf.click();
        const download = await event;
        assert.equal(await download.failure(), null);
        assert.match(download.suggestedFilename(), /.pdf$/i);
      } else {
        assert.equal(await pdf.count(), 0);
        await card.getByText(/Informe de acceso restringido/).waitFor();
      }
      console.log(
        `${profile}: descarga en navegador ${authorized ? "permitida" : "restringida"} para ${mission}.`,
      );
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
