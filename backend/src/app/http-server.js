import http from "node:http";
import https from "node:https";
import { readFileSync } from "node:fs";

export function createHttpServer(app, config) {
  if (config.tls.keyPath) {
    return https.createServer(
      {
        key: readFileSync(config.tls.keyPath),
        cert: readFileSync(config.tls.certPath),
        minVersion: "TLSv1.2",
      },
      app,
    );
  }
  return http.createServer(app);
}
