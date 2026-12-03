import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "../backend/src/config/load-env.js";
import { UUID } from "../backend/src/config/entra.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const backend = {};
const frontend = {};
const production = process.argv.includes("--production");
loadEnvFile(
  path.resolve(process.env.SIGIP_ENV_FILE || path.join(root, ".env")),
  backend,
);
// Vite precedence: environment-specific local file overrides .env.local.
if (production)
  loadEnvFile(path.join(root, "frontend/.env.production.local"), frontend);
loadEnvFile(path.join(root, "frontend/.env.local"), frontend);
let failures = 0;
function check(name, valid, message = "falta o no coincide") {
  console.log(
    `${valid ? "OK" : "PENDIENTE"} ${name}${valid ? "" : `: ${message}`}`,
  );
  if (!valid) failures++;
}
for (const key of [
  "ENTRA_TENANT_ID",
  "ENTRA_FRONTEND_CLIENT_ID",
  "ENTRA_API_CLIENT_ID",
])
  check(key, UUID.test(backend[key] || ""));
check(
  "VITE_ENTRA_TENANT_ID",
  Boolean(frontend.VITE_ENTRA_TENANT_ID) &&
    frontend.VITE_ENTRA_TENANT_ID === backend.ENTRA_TENANT_ID,
);
check(
  "VITE_ENTRA_CLIENT_ID",
  Boolean(frontend.VITE_ENTRA_CLIENT_ID) &&
    frontend.VITE_ENTRA_CLIENT_ID === backend.ENTRA_FRONTEND_CLIENT_ID,
);
check(
  "VITE_ENTRA_API_SCOPE",
  UUID.test(backend.ENTRA_API_CLIENT_ID || "") &&
    frontend.VITE_ENTRA_API_SCOPE ===
      `api://${backend.ENTRA_API_CLIENT_ID}/${backend.ENTRA_REQUIRED_SCOPE || "access_as_user"}`,
);
check("VITE_API_BASE_URL", frontend.VITE_API_BASE_URL === "/api");
try {
  const uri = new URL(frontend.VITE_ENTRA_REDIRECT_URI);
  check(
    "VITE_ENTRA_REDIRECT_URI",
    !uri.hash &&
      (production
        ? uri.protocol === "https:" &&
          uri.origin === new URL(backend.PUBLIC_ORIGIN).origin
        : uri.origin ===
          `${frontend.HTTPS_KEY_PATH ? "https" : "http"}://localhost:${frontend.VITE_DEV_PORT || "5174"}`),
  );
} catch {
  check("VITE_ENTRA_REDIRECT_URI", false);
}
check(
  "PORT",
  Number.isInteger(Number(backend.PORT)) &&
    Number(backend.PORT) > 0 &&
    Number(backend.PORT) <= 65535,
);
check(
  "HOST_PORT",
  Number.isInteger(Number(backend.HOST_PORT)) &&
    Number(backend.HOST_PORT) > 0 &&
    Number(backend.HOST_PORT) <= 65535,
);
check(
  "proxy de desarrollo",
  frontend.VITE_DEV_API_TARGET ===
    `${backend.HTTPS_KEY_PATH ? "https" : "http"}://localhost:${backend.PORT}`,
);
console.log(
  `Proveedor activo: ${backend.AUTH_PROVIDER === "entra" ? "entra" : "demo"}`,
);
console.log(
  "Confirmar con TIC: scope/consentimiento, retorno registrado, cuenta de prueba, DNS y TLS. Verificar evolución 004 y perfiles habilitados con DBA.",
);
process.exitCode = failures ? 1 : 0;
