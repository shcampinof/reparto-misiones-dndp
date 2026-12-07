import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import process from "node:process";

export default defineConfig({
  testDir: "./test/http",
  workers: 1,
  use: { baseURL: "http://sigip-http.test" },
  webServer: {
    command: "npm start",
    cwd: "../backend",
    url: "http://127.0.0.1:4017/api/ready",
    reuseExistingServer: false,
    env: {
      NODE_ENV: "test",
      HOST: "127.0.0.1",
      PORT: "4017",
      STORAGE_DRIVER: "memory",
      STATIC_DIR:
        process.env.SIGIP_BROWSER_STATIC_DIR ||
        fileURLToPath(new URL("./dist-test", import.meta.url)),
      ENABLE_DEMO_ACCOUNTS: "true",
      AUTH_PROVIDER: "demo",
      HTTPS_KEY_PATH: "",
      HTTPS_CERT_PATH: "",
      ENABLE_PROVISIONAL_RULES: "false",
      JWT_SECRET: "http-browser-test-only-secret-at-least-32-characters",
      // The public host must work as a same-origin request.
      CORS_ORIGINS: "http://localhost:5174",
      BACKUP_DIRECTORY: "",
      LOG_LEVEL: "silent",
    },
  },
});
