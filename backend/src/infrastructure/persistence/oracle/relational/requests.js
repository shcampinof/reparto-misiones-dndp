import { createHash, randomUUID } from "node:crypto";
import oracledb from "oracledb";
import { queryOptions } from "../connection.js";
import {
  caseError,
  validateCase,
  oracleUnitOfWork,
  RelationalCases,
} from "./cases.js";

function keys(value, allowed) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((k) => !allowed.includes(k))
  )
    throw caseError("REQUEST_FIELDS_INVALID");
}
function text(value, max) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value !== value.trim() ||
    [...value].length > max
  )
    throw caseError("REQUEST_TEXT_INVALID");
  return value;
}
export function normalizeSubmission(input) {
  keys(input, [
    "areaCode",
    "actor",
    "submissionKey",
    "case",
    "requesterKey",
    "items",
  ]);
  keys(input.case, ["identifierType", "identifier"]);
  const legal = validateCase({ areaCode: input.areaCode, ...input.case });
  if (!Array.isArray(input.items) || !input.items.length)
    throw caseError("REQUEST_ITEMS_REQUIRED");
  const items = input.items.map((item, n) => {
    keys(item, ["number", "serviceCode", "serviceVersion"]);
    if (
      item.number !== n + 1 ||
      !Number.isSafeInteger(item.serviceVersion) ||
      item.serviceVersion < 1
    )
      throw caseError("REQUEST_ITEM_INVALID");
    const serviceCode = text(item.serviceCode, 80);
    if (!/^[A-Z][A-Z0-9_]*$/.test(serviceCode))
      throw caseError("REQUEST_SERVICE_INVALID");
    return {
      number: item.number,
      serviceCode,
      serviceVersion: item.serviceVersion,
    };
  });
  return {
    areaCode: legal.areaCode,
    actor: text(input.actor, 128),
    submissionKey: text(input.submissionKey, 128),
    case: {
      identifierType: legal.identifierType,
      identifier: legal.identifier,
    },
    requesterKey: text(input.requesterKey, 128),
    items,
  };
}
export function submissionFingerprint(value) {
  const content = normalizeSubmission(value);
  delete content.submissionKey;
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export class RelationalRequests {
  constructor(
    connection,
    { clock = () => new Date(), keyFactory = randomUUID } = {},
  ) {
    this.connection = connection;
    this.clock = clock;
    this.keyFactory = keyFactory;
    this.cases = new RelationalCases(connection);
  }
  async rows(sql, binds = {}) {
    return (await this.connection.execute(sql, binds, queryOptions)).rows;
  }
  async findByPublicKey(areaCode, publicKey) {
    const rows = await this.rows(
      `SELECT TO_CHAR(S.SOLICITUD_ID) AS ID,S.CLAVE_PUBLICA AS PUBLIC_KEY,TO_CHAR(S.CASO_ID) AS CASE_ID,C.CLAVE_PUBLICA AS CASE_KEY,A.CODIGO AS AREA_CODE,S.CONSECUTIVO,S.REVISION
 FROM SOLICITUDES S JOIN AREAS A ON A.AREA_ID=S.AREA_ID JOIN CASOS C ON C.CASO_ID=S.CASO_ID
 WHERE A.CODIGO=:areaCode AND S.CLAVE_PUBLICA=:publicKey`,
      { areaCode: text(areaCode, 20), publicKey: text(publicKey, 256) },
    );
    if (!rows.length) return null;
    const row = rows[0];
    row.items = await this.rows(
      `SELECT TO_CHAR(I.ITEM_ID) AS ID,I.CLAVE_PUBLICA AS PUBLIC_KEY,I.NUMERO_ITEM AS ITEM_NUMBER,I.SERVICIO_CODIGO AS SERVICE_CODE,I.SERVICIO_VERSION AS SERVICE_VERSION,I.ESTADO_ID AS OPERATIONAL_STATE,I.FASE_REGISTRO AS RECORD_PHASE
 FROM ITEMS_SOLICITUD I WHERE I.SOLICITUD_ID=:id AND I.AREA_ID=(SELECT AREA_ID FROM AREAS WHERE CODIGO=:areaCode) ORDER BY I.NUMERO_ITEM`,
      { id: row.ID, areaCode },
    );
    return row;
  }
  async findByCase(areaCode, caseKey) {
    const rows = await this.rows(
      `SELECT S.CLAVE_PUBLICA FROM SOLICITUDES S JOIN CASOS C ON C.CASO_ID=S.CASO_ID JOIN AREAS A ON A.AREA_ID=S.AREA_ID WHERE A.CODIGO=:areaCode AND C.AREA_ID=S.AREA_ID AND C.CLAVE_PUBLICA=:caseKey ORDER BY S.SOLICITUD_ID`,
      { areaCode: text(areaCode, 20), caseKey: text(caseKey, 256) },
    );
    const result = [];
    for (const r of rows)
      result.push(await this.findByPublicKey(areaCode, r.CLAVE_PUBLICA));
    return result;
  }
  async nextConsecutive(areaId, areaCode, at) {
    const year = Number(
      new Intl.DateTimeFormat("en", {
        timeZone: "America/Bogota",
        year: "numeric",
      }).format(at),
    );
    try {
      await this.connection.execute(
        "INSERT INTO CONSECUTIVOS_SOL (AREA_ID,ANIO,ULTIMO) VALUES (:areaId,:year,0)",
        { areaId, year },
        queryOptions,
      );
    } catch (e) {
      if (e.errorNum !== 1) throw e;
    }
    const r = await this.connection.execute(
      "UPDATE CONSECUTIVOS_SOL SET ULTIMO=ULTIMO+1 WHERE AREA_ID=:areaId AND ANIO=:year RETURNING ULTIMO INTO :value",
      {
        areaId,
        year,
        value: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      queryOptions,
    );
    const code = `${areaCode}-${year}-${String(r.outBinds.value[0]).padStart(5, "0")}`;
    if (code.length > 30) throw caseError("REQUEST_COUNTER_FORMAT_LIMIT");
    return code;
  }
  async createSubmission(raw) {
    const input = normalizeSubmission(raw),
      hash = submissionFingerprint(input),
      at = this.clock();
    if (!(at instanceof Date) || !Number.isFinite(at.getTime()))
      throw caseError("REQUEST_CLOCK_INVALID");
    const area = (
      await this.rows(
        "SELECT AREA_ID FROM AREAS WHERE CODIGO=:code AND ACTIVO='S'",
        { code: input.areaCode },
      )
    )[0];
    if (!area) throw caseError("CASE_AREA_UNAVAILABLE");
    const areaId = area.AREA_ID,
      publicKey = this.keyFactory();
    try {
      await this.connection.execute(
        "INSERT INTO ENVIOS_SOL (AREA_ID,ACTOR,CLAVE_ENVIO,HUELLA,CLAVE_SOL) VALUES (:areaId,:actor,:submissionKey,:hash,:publicKey)",
        {
          areaId,
          actor: input.actor,
          submissionKey: input.submissionKey,
          hash,
          publicKey,
        },
        queryOptions,
      );
    } catch (e) {
      if (e.errorNum !== 1) throw e;
      const previous = (
        await this.rows(
          "SELECT HUELLA,CLAVE_SOL FROM ENVIOS_SOL WHERE AREA_ID=:areaId AND ACTOR=:actor AND CLAVE_ENVIO=:submissionKey",
          { areaId, actor: input.actor, submissionKey: input.submissionKey },
        )
      )[0];
      if (!previous) throw caseError("REQUEST_PUBLIC_KEY_CONFLICT");
      if (previous.HUELLA !== hash)
        throw caseError("REQUEST_IDEMPOTENCY_CONFLICT");
      return this.findByPublicKey(input.areaCode, previous.CLAVE_SOL);
    }
    const requester = (
      await this.rows(
        `SELECT D.DEFENSOR_ID,D.REGIONAL_ID FROM DEFENSORES D JOIN REGIONALES R ON R.REGIONAL_ID=D.REGIONAL_ID WHERE D.CLAVE_PUBLICA=:requesterKey AND D.AREA_ID=:areaId AND D.ACTIVO='S' AND R.ACTIVO='S'`,
        { requesterKey: input.requesterKey, areaId },
      )
    )[0];
    if (!requester) throw caseError("REQUEST_REQUESTER_INVALID");
    const legal = await this.cases.createOrReuse({
      areaCode: input.areaCode,
      ...input.case,
      publicKey: this.keyFactory(),
    });
    const consecutive = await this.nextConsecutive(areaId, input.areaCode, at);
    await this.connection.execute(
      `INSERT INTO SOLICITUDES (AREA_ID,CONSECUTIVO,DEFENSOR_ID,REGIONAL_ID,CASO_ID,CLAVE_PUBLICA,REVISION,FECHA_SOLICITUD) VALUES (:areaId,:consecutive,:requesterId,:regionId,:caseId,:publicKey,1,CAST(:at AS DATE))`,
      {
        areaId,
        consecutive,
        requesterId: requester.DEFENSOR_ID,
        regionId: requester.REGIONAL_ID,
        caseId: legal.ID,
        publicKey,
        at,
      },
      queryOptions,
    );
    const request = (
      await this.rows(
        "SELECT SOLICITUD_ID FROM SOLICITUDES WHERE CLAVE_PUBLICA=:publicKey",
        { publicKey },
      )
    )[0];
    for (const item of input.items) {
      const service = await this.rows(
        `SELECT VERSION FROM SERVICIO_VERSIONES WHERE AREA_ID=:areaId AND CODIGO=:code AND VERSION=:version AND ACTIVO='S' AND VIGENTE_DESDE<=:at AND (VIGENTE_HASTA IS NULL OR VIGENTE_HASTA>:at) FOR UPDATE`,
        { areaId, code: item.serviceCode, version: item.serviceVersion, at },
      );
      if (!service.length) throw caseError("REQUEST_SERVICE_VERSION_INVALID");
      await this.connection.execute(
        `INSERT INTO ITEMS_SOLICITUD (CLAVE_PUBLICA,SOLICITUD_ID,AREA_ID,NUMERO_ITEM,SERVICIO_CODIGO,SERVICIO_VERSION) VALUES (:key,:requestId,:areaId,:itemNumber,:code,:version)`,
        {
          key: this.keyFactory(),
          requestId: request.SOLICITUD_ID,
          areaId,
          itemNumber: item.number,
          code: item.serviceCode,
          version: item.serviceVersion,
        },
        queryOptions,
      );
    }
    await this.connection.execute(
      "INSERT INTO REGISTRO_PERSISTENCIA (CLAVE_SOL,AREA_ID,ACTOR,EVENTO,HUELLA) VALUES (:publicKey,:areaId,:actor,'CREACION_INTERNA',:hash)",
      { publicKey, areaId, actor: input.actor, hash },
      queryOptions,
    );
    return this.findByPublicKey(input.areaCode, publicKey);
  }
}
export function writeSubmission(pool, config, input, options) {
  return oracleUnitOfWork(pool, config, (cases) =>
    new RelationalRequests(cases.connection, options).createSubmission(input),
  );
}
