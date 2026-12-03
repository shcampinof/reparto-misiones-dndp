import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import http from "node:http";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import request from "supertest";
import { createApp } from "../../src/app/create-app.js";
import { createConfig } from "../../src/config/index.js";
import { createSilentLogger } from "../../src/shared/logger.js";
import { createDemoSeed } from "../../src/infrastructure/demo/seeds.js";
import { institutionalProfile } from "../../src/modules/core/auth/institutional-profile.js";
import { createEntraTokenVerifier } from "../../src/modules/integrations/entra/token-verifier.js";
import { AppError } from "../../src/shared/errors.js";

const tenant = "11111111-1111-4111-8111-111111111111";
const frontend = "22222222-2222-4222-8222-222222222222";
const api = "33333333-3333-4333-8333-333333333333";
const objectId = "44444444-4444-4444-8444-444444444444";
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

function accessToken(changes = {}, signingKey = privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    aud: api,
    iss: `https://login.microsoftonline.com/${tenant}/v2.0`,
    tid: tenant,
    oid: objectId,
    azp: frontend,
    ver: "2.0",
    scp: "access_as_user",
    iat: now,
    nbf: now - 5,
    exp: now + 3600,
    ...changes,
  };
  for (const key of Object.keys(claims))
    if (claims[key] === undefined) delete claims[key];
  return jwt.sign(claims, signingKey, {
    algorithm: "RS256",
    keyid: "test-key",
  });
}

async function fixture(t) {
  let keyRequests = 0;
  const keyServer = http.createServer((_req, res) => {
    keyRequests++;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        keys: [
          {
            ...publicKey.export({ format: "jwk" }),
            kid: "test-key",
            alg: "RS256",
            use: "sig",
          },
        ],
      }),
    );
  });
  await new Promise((resolve) => keyServer.listen(0, "127.0.0.1", resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        keyServer.close(resolve);
        keyServer.closeAllConnections();
      }),
  );
  const config = createConfig({
    NODE_ENV: "test",
    AUTH_PROVIDER: "entra",
    ENTRA_TENANT_ID: tenant,
    ENTRA_API_CLIENT_ID: api,
    ENTRA_FRONTEND_CLIENT_ID: frontend,
  });
  const user = structuredClone(
    createDemoSeed().users.find((u) => u.id === "demo-defensor"),
  );
  user.id = "staff-test";
  user.enabled = true;
  user.accounts[0].enabled = true;
  const identities = {
    enabled: true,
    async resolve(identity, accountId) {
      if (
        !this.enabled ||
        identity.tenantId !== tenant ||
        identity.objectId !== objectId
      )
        throw new AppError(403, "USER_NOT_AUTHORIZED", "Cuenta no habilitada");
      return institutionalProfile({
        user,
        accounts: user.accounts,
        accountId,
        roleFlags: config.auth.roleFlags,
      });
    },
  };
  const verifier = createEntraTokenVerifier(config.auth, {
    client: jwksClient({
      jwksUri: `http://127.0.0.1:${keyServer.address().port}/keys`,
      cache: true,
    }),
  });
  const app = createApp({
    config,
    logger: createSilentLogger(),
    identityRepository: identities,
    tokenVerifier: verifier,
  });
  return { app, user, identities, keyRequests: () => keyRequests };
}

test("Entra verifica RSA/JWKS y carga permisos locales sin emitir JWT propio", async (t) => {
  const { app, keyRequests } = await fixture(t);
  const token = accessToken();
  const response = await request(app)
    .get("/api/auth/me")
    .auth(token, { type: "bearer" })
    .expect(200);
  assert.equal(response.body.profile.role, "defensor");
  assert.equal(response.body.profile.area, "INVESTIGACION");
  assert.equal(response.body.accessToken, undefined);
  assert.equal(response.body.accounts.length, 1);
  await request(app)
    .get("/api/demo/bootstrap")
    .auth(token, { type: "bearer" })
    .expect(200);
  assert.equal(
    keyRequests(),
    1,
    "JWKS se almacena en cache, no los permisos del usuario",
  );
  await request(app)
    .get("/api/workspace/maintenance")
    .auth(token, { type: "bearer" })
    .expect(403);
  const state = await app.locals.demoRepository.snapshot();
  assert.equal(state.audit.at(-1).type, "AUTENTICACION_ENTRA");
});

test("Entra rechaza audiencia, tenant, emisor, cliente y firma ajenos, tokens vencidos o futuros", async (t) => {
  const { app } = await fixture(t);
  const now = Math.floor(Date.now() / 1000);
  for (const changed of [
    { aud: frontend },
    { aud: "https://graph.microsoft.com" },
    { tid: frontend },
    { iss: `https://sts.windows.net/${tenant}/` },
    { azp: api },
    { exp: now - 30 },
    { nbf: now + 60 },
    { ver: "1.0" },
    { oid: "not-an-id" },
    { exp: undefined },
  ])
    await request(app)
      .get("/api/auth/me")
      .auth(accessToken(changed), { type: "bearer" })
      .expect(401);
  const otherKey = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  }).privateKey;
  await request(app)
    .get("/api/auth/me")
    .auth(accessToken({}, otherKey), { type: "bearer" })
    .expect(401);
  await request(app)
    .get("/api/auth/me")
    .auth(jwt.sign({ role: "administrador" }, "synthetic-local-secret"), {
      type: "bearer",
    })
    .expect(401);
  await request(app)
    .get("/api/auth/me")
    .expect(401)
    .expect("WWW-Authenticate", /Bearer/);
});

test("scope exacto, identidades habilitadas y perfiles vigentes se comprueban en cada petición", async (t) => {
  const { app, user, identities } = await fixture(t);
  for (const scp of [undefined, "User.Read", "access_as_user_extra"])
    await request(app)
      .get("/api/auth/me")
      .auth(accessToken({ scp }), { type: "bearer" })
      .expect(403);
  const token = accessToken();
  await request(app)
    .get("/api/auth/me")
    .auth(token, { type: "bearer" })
    .expect(200);
  identities.enabled = false;
  await request(app)
    .get("/api/demo/bootstrap")
    .auth(token, { type: "bearer" })
    .expect(403);
  identities.enabled = true;
  user.enabled = false;
  await request(app)
    .get("/api/auth/me")
    .auth(token, { type: "bearer" })
    .expect(403);
  user.enabled = true;
  user.accounts[0].validTo = "2020-01-01T00:00:00.000Z";
  await request(app)
    .get("/api/auth/me")
    .auth(token, { type: "bearer" })
    .expect(403);
  delete user.accounts[0].validTo;
  await request(app)
    .get("/api/auth/me")
    .auth(token, { type: "bearer" })
    .set("X-SIGIP-Account", "someone-elses-profile")
    .expect(403);
  user.accounts[0].grants = [];
  await request(app)
    .get("/api/auth/me")
    .auth(token, { type: "bearer" })
    .expect(403);
});

test("SSO conserva perfiles separados por área y deshabilita accesos demo", async (t) => {
  const { app, user } = await fixture(t);
  const victim = structuredClone(
    createDemoSeed().users.find((u) => u.id === "demo-rjv").accounts[0],
  );
  victim.enabled = true;
  user.accounts.push(victim);
  const token = accessToken();
  const selected = await request(app)
    .get("/api/auth/me")
    .auth(token, { type: "bearer" })
    .set("X-SIGIP-Account", victim.id)
    .expect(200);
  assert.equal(selected.body.profile.area, "VICTIMAS");
  assert.equal(selected.body.profile.role, "rjv");
  assert.equal(selected.body.accounts.length, 2);
  for (const path of [
    "/api/auth/demo-login",
    "/api/auth/login",
    "/api/auth/select-account",
  ])
    await request(app).post(path).send({ userId: "demo-admin" }).expect(404);
  await request(app).get("/api/auth/demo-accounts").expect(404);
  await request(app)
    .post("/api/demo/reset")
    .auth(token, { type: "bearer" })
    .expect(404);
});
