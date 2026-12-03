import { Router } from "express";
import { AppError, asyncHandler } from "../../../shared/errors.js";

export function createAuthRouter({
  authService,
  authMiddleware,
  config,
  repository,
}) {
  const router = Router();
  router.get("/configuration", (_req, res) => {
    res.json({ provider: config.auth.provider });
  });
  router.use((req, _res, next) => {
    if (config.auth.provider === "entra" && req.path !== "/me")
      return next(new AppError(404, "ROUTE_NOT_FOUND", "Ruta no encontrada"));
    next();
  });

  router.get("/demo-accounts", (_req, res) => {
    res.json({
      banner: "Entorno de presentación — información no institucional",
      unifiedMissions: Boolean(config.missionPolicy),
      accounts: authService.listDemoAccounts(),
    });
  });

  router.post(
    "/demo-login",
    asyncHandler(async (req, res) => {
      res.json(authService.demoLogin(req.body || {}));
    }),
  );

  router.post(
    "/login",
    asyncHandler(async (req, res) => {
      res.json(authService.login(req.body || {}));
    }),
  );

  router.post(
    "/select-account",
    asyncHandler(async (req, res) => {
      res.json(authService.selectAccount(req.body || {}));
    }),
  );

  router.get(
    "/me",
    authMiddleware,
    asyncHandler(async (req, res) => {
      if (config.auth.provider === "entra") {
        await repository.transaction((state) => {
          state.audit.push({
            type: "AUTENTICACION_ENTRA",
            userId: req.auth.sub,
            accountId: req.auth.accountId,
            createdAt: new Date().toISOString(),
          });
        });
      }
      res.json({
        profile: authService.getProfile(req.auth),
        ...(config.auth.provider === "entra"
          ? { accounts: req.institutionalAccounts }
          : {}),
      });
    }),
  );

  return router;
}
