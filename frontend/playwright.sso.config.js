import { defineConfig } from "@playwright/test";
import process from "node:process";

const apiPort = process.env.SIGIP_SSO_API_PORT || "17861";
const frontendPort = process.env.SIGIP_SSO_FRONTEND_PORT || "15175";
const env = {
  SIGIP_SSO_API_PORT: apiPort,
  SIGIP_SSO_FRONTEND_PORT: frontendPort,
  VITE_ENTRA_TENANT_ID: "11111111-1111-4111-8111-111111111111",
  VITE_ENTRA_CLIENT_ID: "22222222-2222-4222-8222-222222222222",
  VITE_ENTRA_API_SCOPE:
    "api://33333333-3333-4333-8333-333333333333/access_as_user",
  VITE_ENTRA_REDIRECT_URI: "",
  VITE_API_BASE_URL: "/api",
  VITE_DEV_PORT: frontendPort,
  VITE_DEV_API_TARGET: `http://127.0.0.1:${apiPort}`,
  HTTPS_KEY_PATH: "",
  HTTPS_CERT_PATH: "",
};
export default defineConfig({
  testDir: "./test/sso",
  workers: 1,
  reporter: "line",
  use: { trace: "retain-on-failure" },
  webServer: [
    {
      command:
        "npm run build -- --mode test --outDir dist-sso-test && node ../backend/test-support/entra-server.js",
      url: `http://127.0.0.1:${apiPort}/api/health`,
      reuseExistingServer: false,
      env,
    },
    {
      command: "npm run dev -- --host 127.0.0.1",
      url: `http://127.0.0.1:${frontendPort}`,
      reuseExistingServer: false,
      env,
    },
  ],
});
