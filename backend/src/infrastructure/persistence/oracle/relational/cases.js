import { randomUUID } from "node:crypto";
import { queryOptions, withOracleConnection } from "../connection.js";

export const caseError = (code) => Object.assign(new Error(code), { code });

// Same textual SPOA invariant as normalizeInvestigationIntake (not exported).
export function validateCase(input) {
  const { areaCode, identifierType, identifier, publicKey } = input;
  if (typeof areaCode !== "string" || !/^[A-Z][A-Z0-9_]{0,19}$/.test(areaCode))
    throw caseError("CASE_AREA_INVALID");
  if (!["SPOA", "RADICADO"].includes(identifierType))
    throw caseError("CASE_IDENTIFIER_TYPE_INVALID");
  if (
    typeof identifier !== "string" ||
    !identifier.trim() ||
    identifier !== identifier.trim() ||
    [...identifier].length > 256
  )
    throw caseError("CASE_IDENTIFIER_INVALID");
  if (identifierType === "SPOA" && !/^\d{21}$/.test(identifier))
    throw caseError("CASE_SPOA_INVALID");
  if (
    publicKey !== undefined &&
    (typeof publicKey !== "string" ||
      !publicKey.trim() ||
      [...publicKey].length > 256 ||
      publicKey !== publicKey.trim())
  )
    throw caseError("CASE_PUBLIC_KEY_INVALID");
  return {
    areaCode,
    identifierType,
    identifier,
    publicKey: publicKey ?? randomUUID(),
  };
}

export async function oracleUnitOfWork(pool, config, work) {
  return withOracleConnection(pool, config, async (connection) => {
    const result = await work(new RelationalCases(connection));
    await connection.commit();
    return result;
  });
}

const projection = `SELECT TO_CHAR(C.CASO_ID) AS ID, C.CLAVE_PUBLICA AS PUBLIC_KEY,
 A.CODIGO AS AREA_CODE, C.TIPO_IDENTIFICADOR AS IDENTIFIER_TYPE,
 C.IDENTIFICADOR AS IDENTIFIER,
 TO_CHAR(C.CREADO_EN AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.FF6"Z"') AS CREATED_AT
 FROM CASOS C JOIN AREAS A ON A.AREA_ID=C.AREA_ID`;

export class RelationalCases {
  constructor(connection) {
    this.connection = connection;
  }
  async query(sql, binds) {
    return (
      (await this.connection.execute(sql, binds, queryOptions)).rows[0] ?? null
    );
  }
  findByPublicKey(publicKey) {
    if (typeof publicKey !== "string" || !publicKey.trim())
      throw caseError("CASE_PUBLIC_KEY_INVALID");
    return this.query(`${projection} WHERE C.CLAVE_PUBLICA=:publicKey`, {
      publicKey,
    });
  }
  findByIdentity(input) {
    const { areaCode, identifierType, identifier } = validateCase(input);
    return this.query(
      `${projection} WHERE A.CODIGO=:areaCode AND C.TIPO_IDENTIFICADOR=:identifierType AND C.IDENTIFICADOR=:identifier`,
      { areaCode, identifierType, identifier },
    );
  }
  async create(input) {
    return this.insert(input, false);
  }
  async createOrReuse(input) {
    return this.insert(input, true);
  }
  async insert(input, reuse) {
    const value = validateCase(input);
    const area = await this.query(
      "SELECT AREA_ID FROM AREAS WHERE CODIGO=:code AND ACTIVO='S'",
      { code: value.areaCode },
    );
    if (!area) throw caseError("CASE_AREA_UNAVAILABLE");
    try {
      await this.connection.execute(
        `INSERT INTO CASOS (CLAVE_PUBLICA,AREA_ID,TIPO_IDENTIFICADOR,IDENTIFICADOR)
 VALUES (:publicKey,:areaId,:identifierType,:identifier)`,
        {
          publicKey: value.publicKey,
          areaId: area.AREA_ID,
          identifierType: value.identifierType,
          identifier: value.identifier,
        },
        queryOptions,
      );
    } catch (error) {
      if (error.errorNum !== 1) throw error;
      // Oracle rolls back the failed INSERT statement, not earlier work in this UoW.
      // After a concurrent winner commits, READ COMMITTED sees that row here.
      const byKey = await this.findByPublicKey(value.publicKey);
      if (
        byKey &&
        (byKey.AREA_CODE !== value.areaCode ||
          byKey.IDENTIFIER_TYPE !== value.identifierType ||
          byKey.IDENTIFIER !== value.identifier)
      )
        throw caseError("CASE_PUBLIC_KEY_CONFLICT");
      const existing = await this.findByIdentity(value);
      if (existing && reuse) return existing;
      throw caseError("CASE_IDENTITY_CONFLICT");
    }
    return this.findByPublicKey(value.publicKey);
  }
}
