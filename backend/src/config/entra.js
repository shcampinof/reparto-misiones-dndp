import net from "node:net";

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function authConfiguration(env, demoEnabled, issues) {
  const provider = env.AUTH_PROVIDER || "demo";
  if (!["demo", "entra"].includes(provider))
    issues.push("AUTH_PROVIDER debe ser demo o entra");
  const config = {
    provider,
    tenantId: String(env.ENTRA_TENANT_ID || "")
      .trim()
      .toLowerCase(),
    apiClientId: String(env.ENTRA_API_CLIENT_ID || "")
      .trim()
      .toLowerCase(),
    frontendClientId: String(env.ENTRA_FRONTEND_CLIENT_ID || "")
      .trim()
      .toLowerCase(),
    requiredScope: String(env.ENTRA_REQUIRED_SCOPE || "access_as_user").trim(),
  };
  if (provider === "entra") {
    for (const [name, value] of Object.entries({
      ENTRA_TENANT_ID: config.tenantId,
      ENTRA_API_CLIENT_ID: config.apiClientId,
      ENTRA_FRONTEND_CLIENT_ID: config.frontendClientId,
    }))
      if (!UUID.test(value)) issues.push(`${name} debe ser un UUID valido`);
    if (!/^[a-zA-Z0-9_.-]+$/.test(config.requiredScope))
      issues.push(
        "ENTRA_REQUIRED_SCOPE debe contener un unico permiso delegado",
      );
    if (demoEnabled)
      issues.push("AUTH_PROVIDER=entra exige deshabilitar las cuentas demo");
  }
  return config;
}

export function transportConfiguration(env, issues) {
  const keyPath = String(env.HTTPS_KEY_PATH || "").trim();
  const certPath = String(env.HTTPS_CERT_PATH || "").trim();
  if (Boolean(keyPath) !== Boolean(certPath))
    issues.push("HTTPS_KEY_PATH y HTTPS_CERT_PATH deben configurarse juntos");
  const trustProxy = String(env.TRUST_PROXY || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const address of trustProxy) {
    const [ip, prefix, extra] = address.split("/");
    const version = net.isIP(ip);
    if (
      !version ||
      ["0.0.0.0", "::"].includes(ip) ||
      extra !== undefined ||
      (prefix !== undefined &&
        (!/^\d+$/.test(prefix) ||
          Number(prefix) < 1 ||
          Number(prefix) > (version === 4 ? 32 : 128)))
    )
      issues.push(
        "TRUST_PROXY solo admite direcciones IP o redes CIDR explicitas",
      );
  }
  if (keyPath && trustProxy.length)
    issues.push("Seleccione TLS directo o TLS en proxy; no configure ambos");
  return { tls: { keyPath, certPath }, trustProxy };
}
