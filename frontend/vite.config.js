import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import process from "node:process";
import fs from "node:fs";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = Number(env.VITE_DEV_PORT || 5174);
  const target = env.VITE_DEV_API_TARGET || "http://localhost:7860";
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("VITE_DEV_PORT debe ser un puerto valido");
  if (!/^https?:\/\//.test(target))
    throw new Error("VITE_DEV_API_TARGET debe ser una URL HTTP o HTTPS");
  const keyPath = env.HTTPS_KEY_PATH;
  const certPath = env.HTTPS_CERT_PATH;
  if (Boolean(keyPath) !== Boolean(certPath))
    throw new Error("Configure ambas rutas HTTPS");
  const apiBase = env.VITE_API_BASE_URL || "/api";
  if (!/^\/(?!\/)[a-zA-Z0-9/_-]+$/.test(apiBase))
    throw new Error("VITE_API_BASE_URL debe ser relativa");
  return {
    base: env.VITE_BASE_PATH || "/",
    plugins: [react()],
    server: {
      port,
      strictPort: true,
      ...(keyPath
        ? {
            https: {
              key: fs.readFileSync(keyPath),
              cert: fs.readFileSync(certPath),
            },
          }
        : {}),
      proxy: {
        "/api": { target, changeOrigin: false },
      },
    },
  };
});
