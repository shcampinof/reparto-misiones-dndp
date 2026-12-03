// Isolated browser-test issuer and identity store. Never included in Docker.
import { generateKeyPairSync } from "node:crypto";
import path from "node:path";
import express from "express";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import { createApp } from "../src/app/create-app.js";
import { createConfig } from "../src/config/index.js";
import { createSilentLogger } from "../src/shared/logger.js";
import { createDemoSeed } from "../src/infrastructure/demo/seeds.js";
import { institutionalProfile } from "../src/modules/core/auth/institutional-profile.js";
import { createEntraTokenVerifier } from "../src/modules/integrations/entra/token-verifier.js";

const tenant = "11111111-1111-4111-8111-111111111111";
const client = "22222222-2222-4222-8222-222222222222";
const api = "33333333-3333-4333-8333-333333333333";
const subject = "44444444-4444-4444-8444-444444444444";
const port = Number(process.env.SIGIP_SSO_API_PORT || 17861);
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const config = createConfig({
  NODE_ENV: "test",
  AUTH_PROVIDER: "entra",
  ENTRA_TENANT_ID: tenant,
  ENTRA_API_CLIENT_ID: api,
  ENTRA_FRONTEND_CLIENT_ID: client,
  STATIC_DIR: path.resolve(import.meta.dirname, "../../frontend/dist-sso-test"),
  CORS_ORIGINS: `http://127.0.0.1:${process.env.SIGIP_SSO_FRONTEND_PORT || 15175}`,
});
const user = structuredClone(
  createDemoSeed().users.find((u) => u.id === "demo-defensor"),
);
user.id = "browser-staff";
user.enabled = true;
user.accounts[0].enabled = true;
const sign = (claims) =>
  jwt.sign(claims, privateKey, { algorithm: "RS256", keyid: "browser-key" });
const wrapper = express();
wrapper.use(express.json());
wrapper.get("/test/keys", (_req, res) =>
  res.json({
    keys: [
      {
        ...publicKey.export({ format: "jwk" }),
        kid: "browser-key",
        alg: "RS256",
        use: "sig",
      },
    ],
  }),
);
wrapper.post("/test/tokens", (req, res) => {
  const now = Math.floor(Date.now() / 1000);
  res.json({
    token_type: "Bearer",
    scope: `api://${api}/access_as_user openid profile`,
    expires_in: req.body.refresh ? 3600 : 1,
    ext_expires_in: 3600,
    refresh_token: "synthetic-refresh-token",
    client_info: Buffer.from(
      JSON.stringify({ uid: subject, utid: tenant }),
    ).toString("base64url"),
    id_token: sign({
      iss: `https://login.microsoftonline.com/${tenant}/v2.0`,
      aud: client,
      tid: tenant,
      oid: subject,
      sub: subject,
      name: "Cuenta de prueba",
      preferred_username: "sso-test@example.invalid",
      nonce: req.body.nonce,
      iat: now,
      nbf: now - 5,
      exp: now + 3600,
      ver: "2.0",
    }),
    access_token: sign({
      iss: `https://login.microsoftonline.com/${tenant}/v2.0`,
      aud: api,
      tid: tenant,
      oid: subject,
      azp: client,
      scp: "access_as_user",
      ver: "2.0",
      iat: now,
      nbf: now - 5,
      exp: now + 3600,
    }),
  });
});
const verifier = createEntraTokenVerifier(config.auth, {
  client: jwksClient({ jwksUri: `http://127.0.0.1:${port}/test/keys` }),
});
wrapper.use(
  createApp({
    config,
    logger: createSilentLogger(),
    tokenVerifier: verifier,
    identityRepository: {
      async resolve(_identity, accountId) {
        return institutionalProfile({
          user,
          accounts: user.accounts,
          accountId,
          roleFlags: config.auth.roleFlags,
        });
      },
    },
  }),
);
const server = wrapper.listen(port, "127.0.0.1");
process.on("SIGTERM", () => {
  server.close();
  server.closeAllConnections();
});
