import jwt from "jsonwebtoken";
import { AppError } from "../../../shared/errors.js";
import { asyncHandler } from "../../../shared/errors.js";
import { createEntraTokenVerifier } from "../../integrations/entra/token-verifier.js";

export function createAuthMiddleware(
  config,
  { identityRepository, tokenVerifier } = {},
) {
  if (config.auth.provider === "entra") {
    if (!identityRepository)
      throw new Error("Configure el repositorio de identidad institucional");
    const verify = tokenVerifier || createEntraTokenVerifier(config.auth);
    return asyncHandler(async (req, res, next) => {
      const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || "");
      if (!match) {
        res.set("WWW-Authenticate", 'Bearer realm="SIGIP"');
        throw new AppError(
          401,
          "TOKEN_REQUIRED",
          "Inicie sesión con su cuenta institucional",
        );
      }
      try {
        const identity = await verify(match[1]);
        const selected = req.get("X-SIGIP-Account");
        if (selected && selected.length > 256)
          throw new AppError(
            403,
            "PROFILE_NOT_AUTHORIZED",
            "Perfil no autorizado",
          );
        const resolved = await identityRepository.resolve(identity, selected);
        req.auth = resolved.auth;
        req.institutionalAccounts = resolved.accounts;
        next();
      } catch (error) {
        if (error.status === 401)
          res.set("WWW-Authenticate", 'Bearer error="invalid_token"');
        throw error;
      }
    });
  }
  return (req, _res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return next(new AppError(401, "TOKEN_REQUIRED", "Token requerido"));
    }

    try {
      req.auth = jwt.verify(
        authHeader.slice("Bearer ".length),
        config.auth.jwtSecret,
        { algorithms: ["HS256"] },
      );
      return next();
    } catch {
      return next(
        new AppError(401, "INVALID_TOKEN", "Token invalido o expirado"),
      );
    }
  };
}
