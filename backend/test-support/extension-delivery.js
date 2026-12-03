import request from "supertest";
import { createApp, createSeedFactory } from "../src/app/create-app.js";
import { createConfig } from "../src/config/index.js";
import { createSilentLogger } from "../src/shared/logger.js";
import { OracleRepository } from "../src/infrastructure/persistence/oracle/repository.js";
import { RelationalRuntimeRepository } from "../src/infrastructure/persistence/oracle/relational/runtime-repository.js";
import { fakeOraclePool } from "./fake-oracle.js";

export const at = "2026-10-16T14:00:00.000Z";
export const requestId = "INV-2026-0001";
export const itemId = "MT-2026-0001";
export const itemIn = (state) =>
  state.requests.find((r) => r.id === requestId).items[0];
export const requestPayload = {
  submissionId: "extension-1",
  reason: "Insumo sintético pendiente",
  supportReference: "SOPORTE-TEST",
};
export const deliveryPayload = {
  submissionId: "delivery-1",
  reference: "INFORME-TEST",
};

// Real runtime transaction/unit methods, serialized storage/codec double.
// Core SQL/FKs, Oracle locks, commits and durability are NOT emulated faithfully.
class RuntimeContractRepository extends RelationalRuntimeRepository {
  read(connection) {
    return OracleRepository.prototype.read.call(this, connection);
  }
  async write(connection, before, after) {
    if (this.pauseWrite) {
      const pause = this.pauseWrite;
      this.pauseWrite = null;
      pause.entered.resolve();
      await pause.release.promise;
    }
    await OracleRepository.prototype.write.call(
      this,
      connection,
      before,
      after,
    );
    if (this.failWrite) throw new Error("TEST_WRITE_FAILED");
  }
  async lockCounters() {} // Not part of this contract double's storage.
}

export function fixture({ legacy = false } = {}) {
  const config = createConfig({
    NODE_ENV: "test",
    STORAGE_DRIVER: "oracle",
    ORACLE_USER: "CONTRACT_TEST",
    ORACLE_PASSWORD: "synthetic-test-only",
    ORACLE_CONNECT_STRING: "example.invalid/test",
    ORACLE_SEED_DEMO: "true",
    ENABLE_DEMO_ACCOUNTS: "true",
    ENABLE_PROVISIONAL_RULES: "true",
    JWT_SECRET: "extension-test-secret-at-least-thirty-two-characters",
  });
  const seed = createSeedFactory(config)();
  const item = itemIn(seed);
  item.dueDate = "2026-10-30";
  item.termSnapshot = structuredClone(
    seed.catalogs.services.find((s) => s.id === item.service).termPolicy,
  );
  item.calendarSnapshot = structuredClone(seed.calendars[0]);
  if (legacy) {
    item.termExtensions = [
      {
        id: "PR-LEGACY",
        status: "SOLICITADA",
        reason: requestPayload.reason,
        supportReference: requestPayload.supportReference,
        requestedAt: at,
        requestedBy: "demo-investigador-mateo",
        originalDueDate: item.dueDate,
      },
    ];
    item.products = [
      {
        id: "PROD-LEGACY",
        itemId,
        type: "INFORME_INVESTIGACION",
        version: 1,
        reference: "INFORME-TEST",
        attachment: null,
        author: "demo-investigador-mateo",
        createdAt: "2026-10-17T14:00:00.000Z",
        status: "APROBADO",
      },
    ];
    item.timeline.push({
      from: "EN_EJECUCION",
      to: "INFORME_ENTREGADO",
      actor: "demo-investigador-mateo",
      at: item.products[0].createdAt,
      message: "Entrega histórica sintética",
    });
    item.status = "CERRADA";
  }
  const pool = fakeOraclePool(seed);
  const getConnection = pool.getConnection.bind(pool);
  pool.getConnection = async () => {
    const connection = await getConnection();
    const execute = connection.execute.bind(connection);
    connection.execute = (sql, binds) => {
      if (sql.includes("FROM APP_CONTROL") && sql.includes("FOR UPDATE"))
        pool.onLock?.();
      return execute(sql.replaceAll("APP_CONTROL", "SIGIP_CONTROL"), binds);
    };
    return connection;
  };
  const repository = new RuntimeContractRepository(pool, config.oracle);
  const app = createApp({
    config,
    repository,
    clock: () => at,
    logger: createSilentLogger(),
  });
  const reopen = () => new RuntimeContractRepository(pool, config.oracle);
  const login = async (userId) => ({
    Authorization: `Bearer ${(await request(app).post("/api/auth/demo-login").send({ userId }).expect(200)).body.accessToken}`,
  });
  const post = (
    who,
    action,
    payload = {},
    area = "investigacion",
    id = itemId,
  ) =>
    request(app)
      .post(`/api/demo/${area}/items/${id}/${action}`)
      .set(who)
      .send(payload);
  return { app, config, pool, repository, reopen, login, post };
}
