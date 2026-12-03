import { defineConfig } from "@playwright/test";
import process from "node:process";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default defineConfig({
  testDir: "./test/browser",
  outputDir: join(tmpdir(), `sigip-ux-browser-${process.pid}`),
  testIgnore: "**/functional.spec.js",
  fullyParallel: false,
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:5179",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npm start",
      cwd: "../backend",
      url: "http://127.0.0.1:4019/api/ready",
      reuseExistingServer: false,
      env: {
        ...process.env,
        NODE_ENV: "test",
        STORAGE_DRIVER: "memory",
        ENABLE_PROVISIONAL_RULES: "false",
        BACKUP_DIRECTORY: "",
        FILE_MAX_MB: "2",
        INTAKE_MAX_MB: "4",
        ANTIMALWARE_COMMAND: "",
        REQUIRE_ANTIMALWARE: "false",
        HOST: "127.0.0.1",
        PORT: "4019",
        CORS_ORIGINS: "http://127.0.0.1:5179",
        LOG_LEVEL: "silent",
        ENABLE_DEMO_ACCOUNTS: "true",
        AUTH_PROVIDER: "demo",
        HTTPS_KEY_PATH: "",
        HTTPS_CERT_PATH: "",
        JWT_SECRET: "browser-test-secret-with-at-least-thirty-two-characters",
      },
    },
    {
      command: "npm run dev -- --host 127.0.0.1",
      env: {
        VITE_DEV_PORT: "5179",
        VITE_DEV_API_TARGET: "http://127.0.0.1:4019",
        HTTPS_KEY_PATH: "",
        HTTPS_CERT_PATH: "",
      },
      cwd: ".",
      url: "http://127.0.0.1:5179",
      reuseExistingServer: false,
    },
  ],
});
