let tokenProvider = null;
const ACCOUNT_KEY = "sigip-institutional-account";

export function configureTokenProvider(provider) {
  tokenProvider = provider;
}

export function selectedAccount() {
  return sessionStorage.getItem(ACCOUNT_KEY) || "";
}

export function selectInstitutionalAccount(id) {
  if (id) sessionStorage.setItem(ACCOUNT_KEY, id);
  else sessionStorage.removeItem(ACCOUNT_KEY);
}

export async function authorizationHeaders(fallbackToken) {
  const token = tokenProvider ? await tokenProvider() : fallbackToken;
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(tokenProvider && selectedAccount()
      ? { "X-SIGIP-Account": selectedAccount() }
      : {}),
  };
}

export function responseError(data, status) {
  const error = new Error(
    data?.error?.message ||
      data?.message ||
      "No fue posible completar la solicitud",
  );
  error.status = status;
  error.code = data?.error?.code || "REQUEST_FAILED";
  if (status === 401)
    window.dispatchEvent(
      new CustomEvent("sigip:unauthorized", { detail: error.message }),
    );
  return error;
}
