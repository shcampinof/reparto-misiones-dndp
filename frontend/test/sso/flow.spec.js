import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import process from "node:process";

const tenant = "11111111-1111-4111-8111-111111111111";
const apiOrigin = `http://127.0.0.1:${process.env.SIGIP_SSO_API_PORT || 17861}`;
const devOrigin = `http://127.0.0.1:${process.env.SIGIP_SSO_FRONTEND_PORT || 15175}`;

for (const [environment, origin] of [
  ["Vite con proxy", devOrigin],
  ["Express con frontend compilado", apiOrigin],
]) {
  test(`${environment}: PKCE, retorno, renovación, API relativa y cierre de sesión`, async ({
    page,
  }) => {
    const browserErrors = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));
    let nonce = "",
      challenge = "",
      refreshes = 0,
      signedIn = false;
    const apiRequests = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/")) apiRequests.push(url);
    });
    await page.route("https://login.microsoftonline.com/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.includes("discovery/instance")) {
        await route.fulfill({
          json: {
            tenant_discovery_endpoint: `https://login.microsoftonline.com/${tenant}/v2.0/.well-known/openid-configuration`,
            metadata: [
              {
                preferred_network: "login.microsoftonline.com",
                preferred_cache: "login.windows.net",
                aliases: ["login.microsoftonline.com", "login.windows.net"],
              },
            ],
          },
        });
      } else if (url.pathname.includes(".well-known")) {
        await route.fulfill({
          json: {
            issuer: `https://login.microsoftonline.com/${tenant}/v2.0`,
            authorization_endpoint: `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize`,
            token_endpoint: `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`,
            end_session_endpoint: `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/logout`,
            jwks_uri: `https://login.microsoftonline.com/${tenant}/discovery/v2.0/keys`,
            response_types_supported: ["code"],
            subject_types_supported: ["pairwise"],
            id_token_signing_alg_values_supported: ["RS256"],
          },
        });
      } else if (url.pathname.endsWith("/authorize")) {
        nonce = url.searchParams.get("nonce");
        challenge = url.searchParams.get("code_challenge");
        expect(url.searchParams.get("code_challenge_method")).toBe("S256");
        expect(url.searchParams.get("redirect_uri")).toBe(`${origin}/`);
        expect(url.searchParams.has("client_secret")).toBe(false);
        const response = new URLSearchParams({
          code: "synthetic-authorization-code",
          state: url.searchParams.get("state"),
        });
        await route.fulfill({
          status: 302,
          headers: { location: `${origin}/#${response}` },
        });
      } else if (url.pathname.endsWith("/token")) {
        const body = new URLSearchParams(route.request().postData());
        const refresh = body.get("grant_type") === "refresh_token";
        if (refresh) refreshes++;
        else
          expect(
            createHash("sha256")
              .update(body.get("code_verifier"))
              .digest("base64url"),
          ).toBe(challenge);
        const response = await page.request.post(`${apiOrigin}/test/tokens`, {
          data: { nonce, refresh },
        });
        await route.fulfill({
          json: await response.json(),
          headers: { "Access-Control-Allow-Origin": origin },
        });
        signedIn = true;
      } else if (url.pathname.endsWith("/logout")) {
        signedIn = false;
        await route.fulfill({
          status: 302,
          headers: { location: `${origin}/` },
        });
      } else await route.abort();
    });
    await page.goto(origin);
    await page
      .getByRole("button", { name: "Ingresar con cuenta institucional" })
      .click();
    await expect(
      page.getByRole("button", { name: "Cerrar sesión" }),
    ).toBeVisible({ timeout: 20000 });
    expect(signedIn).toBe(true);
    expect(refreshes).toBeGreaterThan(0);
    expect(apiRequests.every((url) => url.origin === origin)).toBe(true);
    expect(apiRequests.some((url) => url.pathname === "/api/auth/me")).toBe(
      true,
    );
    expect(
      apiRequests.some((url) => url.pathname === "/api/demo/bootstrap"),
    ).toBe(true);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(
      page.getByRole("button", { name: "Ingresar con cuenta institucional" }),
    ).toBeVisible();
    expect(signedIn).toBe(false);
    expect(browserErrors).toEqual([]);
  });
}
