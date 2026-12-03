import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { encodeState, decodeState } from "../codec.js";
import { queryOptions } from "../connection.js";
import { caseError } from "./cases.js";
import { areaCodes, requesterKey } from "./runtime-repository.js";
import { verifyRuntimeEvolution } from "./runtime-migrations.js";

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}
export const stateHash = (state) =>
  createHash("sha256")
    .update(JSON.stringify(canonical(state)))
    .digest("hex");

export function stateManifest(state) {
  return {
    sha256: stateHash(state),
    collections: Object.fromEntries(
      Object.entries(state).map(([key, value]) => [
        key,
        {
          count: Array.isArray(value) ? value.length : null,
          sha256: stateHash(value),
        },
      ]),
    ),
    items: state.requests.reduce((n, r) => n + r.items.length, 0),
    products: state.requests.reduce(
      (n, r) => n + r.items.reduce((m, i) => m + (i.products || []).length, 0),
      0,
    ),
  };
}

export function validateTransferState(state) {
  if (
    !state ||
    !Array.isArray(state.requests) ||
    !state.catalogs ||
    !Array.isArray(state.audit)
  )
    throw caseError("TRANSFER_STATE_INVALID");
  const ids = new Set(),
    itemIds = new Set();
  for (const request of state.requests) {
    if (
      !areaCodes[request.area] ||
      typeof request.id !== "string" ||
      request.id.length > 30 ||
      ids.has(request.id)
    )
      throw caseError("TRANSFER_REQUEST_INVALID");
    ids.add(request.id);
    for (const item of request.items) {
      if (itemIds.has(item.id)) throw caseError("TRANSFER_DUPLICATE_ITEM");
      itemIds.add(item.id);
      const service = state.catalogs.services.find(
        (s) =>
          s.id === item.service &&
          s.area === request.area &&
          s.version === item.serviceVersion,
      );
      if (!service) throw caseError("TRANSFER_SERVICE_VERSION_MISSING");
    }
  }
  const decoded = decodeState(encodeState(state));
  if (!isDeepStrictEqual(decoded, state))
    throw caseError("TRANSFER_CODEC_NOT_LOSSLESS");
  return stateManifest(state);
}

export async function readSqliteTransfer(filename) {
  // SQLite is only loaded by the one-off transfer command, never by Oracle startup.
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    if (
      db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").all().length
    )
      throw caseError("TRANSFER_SOURCE_INTEGRITY_FAILED");
    const row = db
      .prepare("SELECT revision,payload FROM runtime_state WHERE id=1")
      .get();
    const state = JSON.parse(row.payload);
    return {
      state,
      revision: row.revision,
      manifest: validateTransferState(state),
    };
  } finally {
    db.close();
  }
}

export async function provisionDemoRequesters(connection, state) {
  // Explicit development fixtures, distinct from the 204 real officials.
  // This technical regional does not claim institutional territorial affiliation.
  await connection.execute(
    "INSERT INTO REGIONALES (NOMBRE,ACTIVO) SELECT 'SIGIP_APP_PRUEBAS','S' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM REGIONALES WHERE NOMBRE='SIGIP_APP_PRUEBAS')",
    {},
    queryOptions,
  );
  const region = (
    await connection.execute(
      "SELECT REGIONAL_ID FROM REGIONALES WHERE NOMBRE='SIGIP_APP_PRUEBAS'",
      {},
      queryOptions,
    )
  ).rows;
  if (region.length !== 1)
    throw caseError("TRANSFER_TECHNICAL_REGION_CONFLICT");
  for (const user of state.users) {
    for (const account of user.accounts || []) {
      if (!["defensor", "rjv"].includes(account.role)) continue;
      if (!user.id.startsWith("demo-"))
        throw caseError("TRANSFER_NON_DEMO_REQUESTER");
      const code = areaCodes[account.area];
      const area = (
        await connection.execute(
          "SELECT AREA_ID FROM AREAS WHERE CODIGO=:code AND ACTIVO='S'",
          { code },
          queryOptions,
        )
      ).rows[0];
      await connection.execute(
        `INSERT INTO DEFENSORES (AREA_ID,NOMBRE,CORREO,REGIONAL_ID,TIPO,ACTIVO,CLAVE_PUBLICA)
         SELECT :area,:label,:email,:region,:kind,'S',:key FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM DEFENSORES WHERE CLAVE_PUBLICA=:key)`,
        {
          area: area.AREA_ID,
          label: `PRUEBAS SIGIP ${user.id}`,
          email: `sigip-app-${code.toLowerCase()}@example.invalid`,
          region: region[0].REGIONAL_ID,
          kind: code === "INV" ? "DEFENSOR_PUBLICO" : "RJV",
          key: requesterKey(account.area, user.id),
        },
        queryOptions,
      );
    }
  }
}

export async function importRuntimeState(
  repository,
  state,
  { demoFixtures = false } = {},
) {
  const manifest = validateTransferState(state);
  const result = await repository.unit(async (connection, control) => {
    await verifyRuntimeEvolution(connection);
    const row = (
      await connection.execute(
        "SELECT ORIGEN_SHA256 FROM APP_CONTROL WHERE ID=1",
        {},
        queryOptions,
      )
    ).rows[0];
    if (control.INICIALIZADO) {
      if (row.ORIGEN_SHA256 !== manifest.sha256)
        throw caseError("TRANSFER_ALREADY_INITIALIZED_DIFFERENT_SOURCE");
      return { status: "YA_IMPORTADO", source: manifest };
    }
    if (demoFixtures) await provisionDemoRequesters(connection, state);
    await repository.write(connection, null, state);
    const restored = await repository.read(connection);
    if (!isDeepStrictEqual(restored, state))
      throw caseError("TRANSFER_READBACK_MISMATCH");
    await connection.execute(
      "UPDATE APP_CONTROL SET INICIALIZADO=1,REVISION=REVISION+1,ORIGEN_SHA256=:hash,IMPORTADO_EN=SYSTIMESTAMP WHERE ID=1",
      { hash: manifest.sha256 },
      queryOptions,
    );
    await connection.commit();
    return { status: "IMPORTADO_Y_VERIFICADO", source: manifest };
  });
  if (
    result.status === "IMPORTADO_Y_VERIFICADO" &&
    !isDeepStrictEqual(await repository.snapshot(), state)
  )
    throw caseError("TRANSFER_COMMITTED_READBACK_MISMATCH");
  return result;
}
