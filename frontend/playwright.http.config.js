import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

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
      STATIC_DIR: fileURLToPath(new URL("./dist", import.meta.url)),
      ENABLE_DEMO_ACCOUNTS: "true",
      ENABLE_PROVISIONAL_RULES: "false",
      JWT_SECRET: "http-browser-test-only-secret-at-least-32-characters",
      CORS_ORIGINS: "http://sigip-http.test",
      BACKUP_DIRECTORY: "",
      LOG_LEVEL: "silent",
    },
  },
});
