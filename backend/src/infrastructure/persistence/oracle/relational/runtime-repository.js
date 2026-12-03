import { createHash } from "node:crypto";
import oracledb from "oracledb";
import { OracleRepository } from "../repository.js";
import {
  createOraclePool,
  queryOptions,
  withOracleConnection,
} from "../connection.js";
import { encodeState, decodeState } from "../codec.js";
import { RelationalCases, caseError } from "./cases.js";
import { runtimeModel, runtimeTables } from "./runtime-model.js";
import { verifyRuntimeEvolution } from "./runtime-migrations.js";
import { assertStateHistory } from "../../state-integrity.js";

export const areaCodes = { INVESTIGACION: "INV", VICTIMAS: "VIC" };
export const requesterKey = (area, user) =>
  `APP_${areaCodes[area]}_${createHash("sha256").update(user).digest("hex")}`;
const clob = (value) => ({ val: value, type: oracledb.DB_TYPE_CLOB });
const valueOf = (row) => JSON.parse(row.DATOS).payload.value;
const beforeCore = runtimeModel.slice(
  0,
  runtimeModel.findIndex((e) => e.logical === "SIGIP_VERSION_SOL"),
);
const afterCore = runtimeModel.slice(beforeCore.length);

// Shared entity codec; no SIGIP_* tables and no SQLite access in this adapter.
// The existing numeric PKs, composite area FKs, and public keys remain canonical.
export class RelationalRuntimeRepository extends OracleRepository {
  controlTable = "APP_CONTROL";

  static async open(config, _seedFactory, configure = () => {}) {
    const pool = await createOraclePool(config);
    const repository = new RelationalRuntimeRepository(pool, config);
    try {
      await withOracleConnection(pool, config, verifyRuntimeEvolution);
      await repository.check(); // No implicit seed/import or DDL during startup.
      await repository.transaction((state) => configure(state));
      return repository;
    } catch (error) {
      await pool.close(0);
      throw error;
    }
  }

  async rows(connection, sql, binds = {}) {
    return (await connection.execute(sql, binds, queryOptions)).rows;
  }

  async read(connection) {
    const tables = {};
    for (const entry of runtimeModel) {
      const columns = ["ID", "ORDEN", "DATOS", ...Object.keys(entry.columns)];
      tables[entry.logical] = await this.rows(
        connection,
        `SELECT ${columns.join(",")} FROM ${entry.table} ORDER BY ORDEN`,
      );
    }
    tables.SIGIP_CASO = []; // Identity is resolved directly in CASOS.
    tables.SIGIP_SOLICITUD = await this.rows(
      connection,
      `SELECT S.CLAVE_PUBLICA AS ID,S.APP_ORDEN AS ORDEN,S.APP_DATOS AS DATOS,
        C.CLAVE_PUBLICA AS CASO_ID,C.IDENTIFICADOR,C.TIPO_IDENTIFICADOR,S.CONSECUTIVO,
        CASE A.CODIGO WHEN 'INV' THEN 'INVESTIGACION' WHEN 'VIC' THEN 'VICTIMAS' END AS AREA,
        S.APP_TITULAR AS TITULAR_ID
       FROM SOLICITUDES S JOIN AREAS A ON A.AREA_ID=S.AREA_ID
       JOIN CASOS C ON C.CASO_ID=S.CASO_ID AND C.AREA_ID=S.AREA_ID
       WHERE S.APP_DATOS IS NOT NULL ORDER BY S.APP_ORDEN`,
    );
    tables.SIGIP_ITEM_SOLICITUD = await this.rows(
      connection,
      `SELECT I.CLAVE_PUBLICA AS ID,I.APP_ORDEN AS ORDEN,I.APP_DATOS AS DATOS,
        S.CLAVE_PUBLICA AS SOLICITUD_ID,
        CASE A.CODIGO WHEN 'INV' THEN 'INVESTIGACION' WHEN 'VIC' THEN 'VICTIMAS' END AS AREA,
        I.SERVICIO_CODIGO AS SERVICIO,I.SERVICIO_VERSION AS SERVICE_VERSION,
        I.APP_ESTADO AS ESTADO,I.APP_EJECUTOR AS EJECUTOR_ID,I.APP_ASIGNACION AS ASIGNACION_ID
       FROM ITEMS_SOLICITUD I JOIN SOLICITUDES S ON S.SOLICITUD_ID=I.SOLICITUD_ID AND S.AREA_ID=I.AREA_ID
       JOIN AREAS A ON A.AREA_ID=I.AREA_ID
       WHERE I.APP_DATOS IS NOT NULL AND S.APP_DATOS IS NOT NULL ORDER BY I.APP_ORDEN`,
    );
    // Detect divergence rather than silently reading stale fragments.
    for (const row of tables.SIGIP_SOLICITUD) {
      const value = valueOf(row);
      if (
        value.id !== row.ID ||
        value.area !== row.AREA ||
        value.ownerUserId !== row.TITULAR_ID ||
        value.externalId !== row.IDENTIFICADOR ||
        value.id !== row.CONSECUTIVO ||
        (value.caseData?.identifierType ||
          (value.area === "INVESTIGACION" ? "SPOA" : "RADICADO")) !==
          row.TIPO_IDENTIFICADOR
      )
        throw caseError("RUNTIME_REQUEST_INTEGRITY");
    }
    for (const row of tables.SIGIP_ITEM_SOLICITUD) {
      const value = valueOf(row);
      if (
        value.id !== row.ID ||
        value.service !== row.SERVICIO ||
        value.serviceVersion !== row.SERVICE_VERSION ||
        value.status !== row.ESTADO ||
        (value.assigneeId || null) !== row.EJECUTOR_ID
      )
        throw caseError("RUNTIME_ITEM_INTEGRITY");
    }
    return decodeState(tables);
  }

  async transaction(work) {
    return this.unit(async (connection) => {
      const before = await this.read(connection);
      if (!before) throw caseError("RUNTIME_IMPORT_REQUIRED");
      const draft = structuredClone(before);
      await this.lockCounters(connection, draft);
      const result = structuredClone(await work(draft));
      assertStateHistory(before, draft);
      await this.write(connection, before, draft);
      await connection.execute(
        "UPDATE APP_CONTROL SET REVISION=REVISION+1 WHERE ID=1",
      );
      await connection.commit();
      return result;
    });
  }

  async lockCounters(connection, state) {
    const year = Number(
      new Intl.DateTimeFormat("en", {
        timeZone: "America/Bogota",
        year: "numeric",
      }).format(new Date()),
    );
    for (const code of ["INV", "VIC"]) {
      await connection.execute(
        "MERGE INTO CONSECUTIVOS_SOL T USING (SELECT AREA_ID FROM AREAS WHERE CODIGO=:code) A ON (T.AREA_ID=A.AREA_ID AND T.ANIO=:year) WHEN NOT MATCHED THEN INSERT (AREA_ID,ANIO,ULTIMO) VALUES (A.AREA_ID,:year,0)",
        { code, year },
        queryOptions,
      );
    }
    const rows = await this.rows(
      connection,
      "SELECT C.ANIO,C.ULTIMO,A.CODIGO FROM CONSECUTIVOS_SOL C JOIN AREAS A ON A.AREA_ID=C.AREA_ID ORDER BY C.AREA_ID,C.ANIO FOR UPDATE OF C.ULTIMO WAIT 15",
    );
    for (const row of rows) {
      const key =
        row.CODIGO === "INV" ? "investigationByYear" : "victimsByYear";
      state.counters[key] ||= {};
      state.counters[key][row.ANIO] = Math.max(
        state.counters[key][row.ANIO] || 1,
        row.ULTIMO + 1,
      );
    }
  }

  async write(connection, before, after) {
    const old = before ? encodeState(before) : {};
    const next = encodeState(after);
    const physical = (tables) =>
      Object.fromEntries(
        Object.entries(tables).map(([key, rows]) => [runtimeTables[key], rows]),
      );
    await this.writeRows(connection, physical(old), physical(next), beforeCore);
    await this.writeServices(connection, before, after);
    const requestsBefore = new Map(
      (before?.requests || []).map((r) => [r.id, r]),
    );
    const requestRows = new Map(next.SIGIP_SOLICITUD.map((r) => [r.ID, r]));
    const priorRequestRows = new Map(
      (old.SIGIP_SOLICITUD || []).map((r) => [r.ID, r]),
    );
    const itemRows = new Map(next.SIGIP_ITEM_SOLICITUD.map((r) => [r.ID, r]));
    for (const request of after.requests) {
      const previous = requestsBefore.get(request.id);
      const row = requestRows.get(request.id);
      if (
        JSON.stringify(previous) === JSON.stringify(request) &&
        priorRequestRows.get(request.id)?.ORDEN === row.ORDEN
      )
        continue;
      const code = areaCodes[request.area];
      if (!code) throw caseError("RUNTIME_AREA_INVALID");
      if (
        previous &&
        (previous.area !== request.area ||
          previous.ownerUserId !== request.ownerUserId)
      )
        throw caseError("RUNTIME_REQUEST_IDENTITY_CHANGED");
      const identity = {
        areaCode: code,
        identifierType:
          request.caseData?.identifierType ||
          (request.area === "INVESTIGACION" ? "SPOA" : "RADICADO"),
        identifier: request.externalId,
      };
      const cases = new RelationalCases(connection);
      const legal =
        (await cases.findByIdentity(identity)) ||
        (await cases.createOrReuse(identity));
      const refs = await this.rows(
        connection,
        `SELECT A.AREA_ID,D.DEFENSOR_ID,D.REGIONAL_ID FROM AREAS A JOIN DEFENSORES D ON D.AREA_ID=A.AREA_ID
         WHERE A.CODIGO=:code AND D.CLAVE_PUBLICA=:requester AND A.ACTIVO='S' AND D.ACTIVO='S'`,
        { code, requester: requesterKey(request.area, request.ownerUserId) },
      );
      if (!refs.length) throw caseError("RUNTIME_REQUESTER_NOT_MAPPED");
      const ref = refs[0];
      if (!previous) {
        await connection.execute(
          `INSERT INTO SOLICITUDES (CLAVE_PUBLICA,AREA_ID,CONSECUTIVO,DEFENSOR_ID,REGIONAL_ID,CASO_ID,FECHA_SOLICITUD,APP_ORDEN,APP_DATOS,APP_TITULAR)
           VALUES (:id,:areaId,:id,:defender,:region,:caseId,CAST(:created AS DATE),:ordinal,:data,:owner)`,
          {
            id: request.id,
            areaId: ref.AREA_ID,
            defender: ref.DEFENSOR_ID,
            region: ref.REGIONAL_ID,
            caseId: legal.ID,
            created: new Date(request.createdAt),
            ordinal: row.ORDEN,
            data: clob(row.DATOS),
            owner: request.ownerUserId,
          },
          queryOptions,
        );
      } else {
        await connection.execute(
          "UPDATE SOLICITUDES SET CASO_ID=:caseId,APP_ORDEN=:ordinal,APP_DATOS=:data,REVISION=REVISION+1 WHERE CLAVE_PUBLICA=:id AND AREA_ID=:areaId AND APP_DATOS IS NOT NULL",
          {
            id: request.id,
            areaId: ref.AREA_ID,
            caseId: legal.ID,
            ordinal: row.ORDEN,
            data: clob(row.DATOS),
          },
          queryOptions,
        );
      }
      const [header] = await this.rows(
        connection,
        "SELECT SOLICITUD_ID FROM SOLICITUDES WHERE CLAVE_PUBLICA=:id",
        { id: request.id },
      );
      const priorItems = new Map((previous?.items || []).map((i) => [i.id, i]));
      for (const [index, item] of request.items.entries()) {
        if (JSON.stringify(priorItems.get(item.id)) === JSON.stringify(item))
          continue;
        const encoded = itemRows.get(item.id);
        const binds = {
          key: item.id,
          requestId: header.SOLICITUD_ID,
          areaId: ref.AREA_ID,
          itemNumber: index + 1,
          code: item.service,
          version: item.serviceVersion,
          ordinal: encoded.ORDEN,
          data: clob(encoded.DATOS),
          state: item.status,
          executor: item.assigneeId || null,
          assignment: encoded.ASIGNACION_ID,
        };
        if (!priorItems.has(item.id)) {
          await connection.execute(
            `INSERT INTO ITEMS_SOLICITUD (CLAVE_PUBLICA,SOLICITUD_ID,AREA_ID,NUMERO_ITEM,SERVICIO_CODIGO,SERVICIO_VERSION,APP_ORDEN,APP_DATOS,APP_ESTADO,APP_EJECUTOR,APP_ASIGNACION)
             VALUES (:key,:requestId,:areaId,:itemNumber,:code,:version,:ordinal,:data,:state,:executor,:assignment)`,
            binds,
            queryOptions,
          );
        } else {
          await connection.execute(
            `UPDATE ITEMS_SOLICITUD SET NUMERO_ITEM=:itemNumber,SERVICIO_CODIGO=:code,SERVICIO_VERSION=:version,APP_ORDEN=:ordinal,APP_DATOS=:data,APP_ESTADO=:state,APP_EJECUTOR=:executor,APP_ASIGNACION=:assignment,REVISION=REVISION+1
             WHERE CLAVE_PUBLICA=:key AND SOLICITUD_ID=:requestId AND AREA_ID=:areaId AND APP_DATOS IS NOT NULL`,
            binds,
            queryOptions,
          );
        }
      }
    }
    await this.writeRows(connection, physical(old), physical(next), afterCore);
    await this.writeCounters(connection, after);
  }

  async writeServices(connection, before, after) {
    const old = new Map(
      (before?.catalogs.services || []).map((s) => [s.id, s]),
    );
    for (const service of after.catalogs.services) {
      if (
        !service.validFrom ||
        JSON.stringify(old.get(service.id)) === JSON.stringify(service)
      )
        continue;
      if (!["PUBLICADO", "RETIRADO"].includes(service.status)) continue;
      const [area] = await this.rows(
        connection,
        "SELECT AREA_ID FROM AREAS WHERE CODIGO=:code",
        { code: areaCodes[service.area] },
      );
      const binds = {
        area: area.AREA_ID,
        code: service.id,
        label: service.name,
      };
      await connection.execute(
        "MERGE INTO SERVICIOS S USING (SELECT :area AREA_ID,:code CODIGO FROM DUAL) V ON (S.AREA_ID=V.AREA_ID AND S.CODIGO=V.CODIGO) WHEN NOT MATCHED THEN INSERT (AREA_ID,CODIGO,NOMBRE,ES_TECNICO) VALUES (:area,:code,:label,'S')",
        binds,
        queryOptions,
      );
      await connection.execute(
        `MERGE INTO SERVICIO_VERSIONES S USING (SELECT :area AREA_ID,:code CODIGO,:version VERSION FROM DUAL) V ON (S.AREA_ID=V.AREA_ID AND S.CODIGO=V.CODIGO AND S.VERSION=V.VERSION)
         WHEN MATCHED THEN UPDATE SET ACTIVO=:active,VIGENTE_DESDE=:fromDate,VIGENTE_HASTA=:toDate
         WHEN NOT MATCHED THEN INSERT (AREA_ID,CODIGO,VERSION,ACTIVO,VIGENTE_DESDE,VIGENTE_HASTA) VALUES (:area,:code,:version,:active,:fromDate,:toDate)`,
        {
          area: area.AREA_ID,
          code: service.id,
          version: service.version,
          active: service.status === "PUBLICADO" ? "S" : "N",
          fromDate: new Date(`${service.validFrom}T00:00:00Z`),
          toDate: service.validTo
            ? new Date(`${service.validTo}T00:00:00Z`)
            : null,
        },
        queryOptions,
      );
    }
  }

  async writeCounters(connection, state) {
    for (const [key, code] of [
      ["investigationByYear", "INV"],
      ["victimsByYear", "VIC"],
    ]) {
      const values = { ...(state.counters[key] || {}) };
      for (const request of state.requests.filter(
        (r) => areaCodes[r.area] === code,
      )) {
        const [, year, sequence] =
          request.id.match(/^[A-Z]+-(\d{4})-(\d+)$/) || [];
        if (year)
          values[year] = Math.max(values[year] || 1, Number(sequence) + 1);
      }
      for (const [year, next] of Object.entries(values)) {
        await connection.execute(
          `MERGE INTO CONSECUTIVOS_SOL T USING (SELECT AREA_ID FROM AREAS WHERE CODIGO=:code) A ON (T.AREA_ID=A.AREA_ID AND T.ANIO=:year)
           WHEN MATCHED THEN UPDATE SET ULTIMO=GREATEST(T.ULTIMO,:last)
           WHEN NOT MATCHED THEN INSERT (AREA_ID,ANIO,ULTIMO) VALUES (A.AREA_ID,:year,:last)`,
          { code, year: Number(year), last: next - 1 },
          queryOptions,
        );
      }
    }
  }
}
