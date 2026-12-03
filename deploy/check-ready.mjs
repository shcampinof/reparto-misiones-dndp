import { fileURLToPath } from "node:url";
import { loadEnvFile } from "../backend/src/config/load-env.js";
loadEnvFile(
  process.env.SIGIP_ENV_FILE ||
    fileURLToPath(new URL("../.env", import.meta.url)),
);
await import("./healthcheck.cjs");
