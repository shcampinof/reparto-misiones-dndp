import {
  InteractionRequiredAuthError,
  PublicClientApplication,
} from "@azure/msal-browser";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function msalSettings(env, origin) {
  const clientId = (env.VITE_ENTRA_CLIENT_ID || "").trim();
  const tenantId = (env.VITE_ENTRA_TENANT_ID || "").trim();
  const scope = (env.VITE_ENTRA_API_SCOPE || "").trim();
  const scopeParts = /^api:\/\/([^/]+)\/[a-zA-Z0-9_.-]+$/.exec(scope);
  if (
    !UUID.test(clientId) ||
    !UUID.test(tenantId) ||
    !scopeParts ||
    !UUID.test(scopeParts[1])
  )
    throw new Error(
      "Falta completar la configuración de acceso institucional. Contacte al administrador.",
    );
  const redirectUri = new URL(env.VITE_ENTRA_REDIRECT_URI || "/", origin);
  if (
    redirectUri.origin !== origin ||
    redirectUri.hash ||
    (redirectUri.protocol !== "https:" &&
      !["localhost", "127.0.0.1"].includes(redirectUri.hostname))
  )
    throw new Error(
      "Abra SIGIP desde la dirección registrada para el acceso institucional.",
    );
  return {
    scopes: [scope],
    config: {
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        redirectUri: redirectUri.href,
        postLogoutRedirectUri: redirectUri.href,
        navigateToLoginRequestUrl: false,
      },
      cache: { cacheLocation: "sessionStorage" },
    },
  };
}

export async function initializeEntra(env, origin) {
  const settings = msalSettings(env, origin);
  const instance = new PublicClientApplication(settings.config);
  await instance.initialize();
  // Consume the OAuth response before HashRouter reads the hash.
  const response = await instance.handleRedirectPromise();
  const account =
    response?.account ||
    instance.getActiveAccount() ||
    instance.getAllAccounts()[0];
  if (account) instance.setActiveAccount(account);
  return {
    instance,
    login: () => instance.loginRedirect({ scopes: settings.scopes }),
    logout: () =>
      instance.logoutRedirect({ account: instance.getActiveAccount() }),
    async acquireToken() {
      const account = instance.getActiveAccount();
      if (!account)
        throw new Error("Inicie sesión con su cuenta institucional");
      try {
        const response = await instance.acquireTokenSilent({
          account,
          scopes: settings.scopes,
        });
        return response.accessToken;
      } catch (error) {
        if (error instanceof InteractionRequiredAuthError) {
          await instance.acquireTokenRedirect({
            account,
            scopes: settings.scopes,
          });
          throw new Error(
            "Complete la verificación de Microsoft para continuar.",
          );
        }
        throw new Error(
          "No fue posible renovar la sesión institucional. Vuelva a ingresar.",
        );
      }
    },
  };
}
