import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// A non-loopback HTTP origin is essential: localhost is treated as secure even
// over HTTP, which hid this crash in the original browser tests.
test.beforeEach(async ({ page }) => {
  await page.route("http://sigip-http.test/**", async (route) => {
    if (route.request().url().endsWith("/uuid-under-test.js"))
      return route.fulfill({
        contentType: "text/javascript",
        body: readFileSync(
          new URL("../../src/utils/submission-id.js", import.meta.url),
          "utf8",
        ),
      });
    const url = new URL(route.request().url());
    const response = await route.fetch({
      url: `http://127.0.0.1:4017${url.pathname}${url.search}`,
      headers: { ...route.request().headers(), host: url.host },
    });
    await route.fulfill({ response });
  });
});

for (const [area, user] of [
  ["Investigación", "demo-admin"],
  ["Investigación", "demo-defensor"],
  ["Investigación", "demo-investigador"],
  ["Investigación", "demo-pag-investigacion"],
  ["Víctimas", "demo-rjv"],
  ["Víctimas", "demo-perito-financiero"],
  ["Víctimas", "demo-perito-psicologia"],
  ["Víctimas", "demo-pag-victimas"],
]) {
  test(`${area}: ${user} carga el portal por HTTP sin randomUUID`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    expect(await page.evaluate(() => isSecureContext)).toBe(false);
    expect(await page.evaluate(() => typeof crypto.randomUUID)).toBe(
      "undefined",
    );
    if (area === "Víctimas")
      await page.getByRole("tab", { name: area, exact: true }).click();
    await page.getByLabel("Perfil de acceso").selectOption(user);
    await page.getByRole("button", { name: "Ingresar al portal" }).click();
    await expect(page.getByText("Solicitudes y encargos")).toBeVisible();
    if (user === "demo-defensor" || user === "demo-rjv") {
      await page.locator(".intake-entry:visible > summary").click();
      await expect(
        page.getByRole("button", { name: "Siguiente", exact: true }),
      ).toBeVisible();
    }
    await page.reload();
    await expect(page.getByText("Solicitudes y encargos")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("identificadores UUID v4 únicos en HTTP y rama nativa conservada", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { submissionId } = await import("/uuid-under-test.js");
    const ids = Array.from({ length: 1000 }, () => submissionId());
    Object.defineProperty(crypto, "randomUUID", {
      configurable: true,
      value: () => "native-uuid-result",
    });
    return { ids, native: submissionId() };
  });
  expect(new Set(result.ids).size).toBe(1000);
  expect(
    result.ids.every((id) =>
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
        id,
      ),
    ),
  ).toBe(true);
  expect(result.native).toBe("native-uuid-result");
});
