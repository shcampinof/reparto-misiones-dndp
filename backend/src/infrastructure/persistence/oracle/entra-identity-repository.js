import { AppError } from "../../../shared/errors.js";
import { queryOptions, withOracleConnection } from "./connection.js";
import { institutionalProfile } from "../../../modules/core/auth/institutional-profile.js";
import { verifyEntraEvolution } from "./entra-migration.js";

export class OracleEntraIdentityRepository {
  constructor(repository, auth) {
    this.pool = repository.pool;
    this.config = repository.config;
    this.auth = auth;
  }

  async check() {
    return withOracleConnection(this.pool, this.config, async (connection) => {
      try {
        await verifyEntraEvolution(connection);
        await connection.execute(
          "SELECT TENANT_ID,OBJECT_ID,USUARIO_ID,HABILITADO FROM APP_IDENTIDAD_ENTRA WHERE 1=0",
          {},
          queryOptions,
        );
      } catch (error) {
        if (error.errorNum === 942)
          throw new AppError(
            503,
            "ENTRA_IDENTITY_MIGRATION_REQUIRED",
            "Falta aplicar la evolución 004 de identidad institucional",
          );
        throw error;
      }
    });
  }

  async resolve({ tenantId, objectId }, accountId) {
    return withOracleConnection(this.pool, this.config, async (connection) => {
      await connection.execute("SET TRANSACTION READ ONLY");
      const result = await connection.execute(
        `SELECT U.ID,U.DATOS FROM APP_IDENTIDAD_ENTRA E JOIN APP_USUARIO U ON U.ID=E.USUARIO_ID
         WHERE E.TENANT_ID=:tenant AND E.OBJECT_ID=:subject AND E.HABILITADO='S'`,
        { tenant: tenantId, subject: objectId },
        queryOptions,
      );
      const row = result.rows[0];
      if (!row)
        throw new AppError(
          403,
          "USER_NOT_AUTHORIZED",
          "Su cuenta no está habilitada en SIGIP. Contacte al administrador.",
        );
      const user = JSON.parse(row.DATOS).payload.value;
      if (user.id !== row.ID)
        throw new Error("Institutional user integrity mismatch");
      const profiles = await connection.execute(
        "SELECT ID,DATOS,AREA,ROL,REGIONAL FROM APP_PERFIL WHERE USUARIO_ID=:id ORDER BY ORDEN,ID",
        { id: row.ID },
        queryOptions,
      );
      const accounts = profiles.rows.map((profile) => {
        const account = JSON.parse(profile.DATOS).payload;
        if (
          account.id !== profile.ID ||
          account.area !== profile.AREA ||
          account.role !== profile.ROL ||
          (account.region || null) !== profile.REGIONAL
        )
          throw new Error("Institutional profile integrity mismatch");
        return account;
      });
      return institutionalProfile({
        user,
        accounts,
        accountId,
        roleFlags: this.auth.roleFlags,
      });
    });
  }
}
