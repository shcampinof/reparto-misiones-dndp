import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import { UUID } from "../../../config/entra.js";
import { AppError } from "../../../shared/errors.js";

export function createEntraTokenVerifier(auth, options = {}) {
  const client =
    options.client ||
    jwksClient({
      jwksUri: `https://login.microsoftonline.com/${auth.tenantId}/discovery/v2.0/keys`,
      cache: true,
      cacheMaxAge: 10 * 60 * 1000,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
      timeout: 10000,
    });
  const key = (header, callback) => {
    if (
      header.alg !== "RS256" ||
      typeof header.kid !== "string" ||
      !header.kid ||
      header.kid.length > 256
    )
      return callback(new Error("Invalid signing header"));
    client.getSigningKey(header.kid, (error, signingKey) => {
      if (error) return callback(error);
      callback(null, signingKey.getPublicKey());
    });
  };
  return async function verify(token) {
    if (typeof token !== "string" || token.length > 32768) throw invalidToken();
    let claims;
    try {
      claims = await new Promise((resolve, reject) =>
        jwt.verify(
          token,
          key,
          {
            algorithms: ["RS256"],
            audience: auth.apiClientId,
            issuer: `https://login.microsoftonline.com/${auth.tenantId}/v2.0`,
            clockTolerance: 5,
          },
          (error, decoded) => (error ? reject(error) : resolve(decoded)),
        ),
      );
    } catch {
      throw invalidToken();
    }
    if (
      claims.ver !== "2.0" ||
      claims.tid !== auth.tenantId ||
      !UUID.test(claims.oid || "") ||
      !Number.isFinite(claims.exp) ||
      !Number.isFinite(claims.nbf) ||
      claims.azp !== auth.frontendClientId
    )
      throw invalidToken();
    if (
      typeof claims.scp !== "string" ||
      !claims.scp.split(" ").includes(auth.requiredScope)
    )
      throw new AppError(
        403,
        "ENTRA_SCOPE_REQUIRED",
        "La sesión no tiene permiso para consumir SIGIP API",
      );
    return { tenantId: claims.tid, objectId: claims.oid.toLowerCase() };
  };
}

function invalidToken() {
  return new AppError(
    401,
    "INVALID_TOKEN",
    "La sesión institucional no es válida o ha vencido",
  );
}
