import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import https from "node:https";
import request from "supertest";
import { createApp } from "../../src/app/create-app.js";
import { createHttpServer } from "../../src/app/http-server.js";
import { createConfig } from "../../src/config/index.js";
import { createSilentLogger } from "../../src/shared/logger.js";

test("un solo servidor sirve SPA, fallback y API; las rutas API inexistentes devuelven JSON incluso si existe un archivo", async (t) => {
  const folder = await mkdtemp(path.join(tmpdir(), "sigip-publication-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await writeFile(
    path.join(folder, "index.html"),
    "<!doctype html><title>SIGIP SPA</title>",
  );
  await mkdir(path.join(folder, "api"));
  await writeFile(path.join(folder, "api/missing"), "must not be served");
  const app = createApp({
    config: createConfig({
      NODE_ENV: "test",
      STATIC_DIR: folder,
      CORS_ORIGINS: "http://localhost:5174",
    }),
    logger: createSilentLogger(),
  });
  for (const url of ["/", "/portal/caso/123"])
    await request(app)
      .get(url)
      .expect(200)
      .expect("Content-Type", /html/)
      .expect(/SIGIP SPA/);
  await request(app)
    .get("/api/health")
    .expect(200)
    .expect("Content-Type", /json/);
  for (const url of ["/api", "/api/missing", "/api/not/a/route"])
    await request(app).get(url).expect(404).expect("Content-Type", /json/);
  await request(app)
    .post("/api/missing")
    .expect(404)
    .expect("Content-Type", /json/);
  await request(app)
    .get("/")
    .set("Host", "sigip.example.test:7860")
    .set("Origin", "http://sigip.example.test:7860")
    .expect(200);
  await request(app)
    .get("/")
    .set("Host", "sigip.example.test:7860")
    .set("Origin", "https://untrusted.example.test")
    .expect(403);
});

test("Express solo confía en las IP de proxy configuradas", async () => {
  const build = (proxy) => {
    const app = createApp({
      config: createConfig({ NODE_ENV: "test", TRUST_PROXY: proxy }),
      logger: createSilentLogger(),
    });
    // Register in front of routing, independently of any application endpoint.
    return app.get("trust proxy fn");
  };
  const none = build("");
  assert.equal(none("127.0.0.1", 0), false);
  const explicit = build("127.0.0.1/32");
  assert.equal(explicit("127.0.0.1", 0), true);
  assert.equal(explicit("10.0.0.8", 0), false);
});

test("HTTPS directo sirve API y SPA con certificado confiable, sin desactivar validación TLS", async (t) => {
  const folder = await mkdtemp(path.join(tmpdir(), "sigip-tls-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const key = path.join(folder, "key.pem"),
    cert = path.join(folder, "cert.pem");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-keyout",
      key,
      "-out",
      cert,
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost,IP:127.0.0.1",
    ],
    { stdio: "ignore" },
  );
  await writeFile(
    path.join(folder, "index.html"),
    "<!doctype html><title>TLS SPA</title>",
  );
  const config = createConfig({
    NODE_ENV: "test",
    STATIC_DIR: folder,
    HTTPS_KEY_PATH: key,
    HTTPS_CERT_PATH: cert,
  });
  const app = createApp({ config, logger: createSilentLogger() });
  const server = createHttpServer(app, config);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const { readFile } = await import("node:fs/promises");
  const ca = await readFile(cert);
  for (const [url, status] of [
    ["/", 200],
    ["/portal", 200],
    ["/api/health", 200],
    ["/api/missing", 404],
  ]) {
    const response = await new Promise((resolve, reject) =>
      https
        .get(
          {
            host: "127.0.0.1",
            port: server.address().port,
            path: url,
            ca,
            servername: "localhost",
          },
          (res) => {
            res.resume();
            res.on("end", () => resolve(res));
          },
        )
        .on("error", reject),
    );
    assert.equal(response.statusCode, status);
  }
});
