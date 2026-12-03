import path from "node:path";
import { createConfig } from "../../../config/index.js";
import { UUID } from "../../../config/entra.js";
import { loadEnvFile } from "../../../config/load-env.js";
import {
  createOraclePool,
  queryOptions,
  withOracleConnection,
} from "../../../infrastructure/persistence/oracle/connection.js";
import {
  entraMigrationDefinition,
  migrateEntraIdentity,
  verifyEntraEvolution,
} from "../../../infrastructure/persistence/oracle/entra-migration.js";
import { institutionalProfile } from "../../core/auth/institutional-profile.js";

const [command = "definition", ...args] = process.argv.slice(2);
const option = (name) => args[args.indexOf(name) + 1];

async function main() {
  if (command === "definition") {
    const definition = await entraMigrationDefinition();
    console.log(
      JSON.stringify({
        hash: definition.hash,
        statements: definition.statements.length,
      }),
    );
    return;
  }
  if (!process.env.SIGIP_ENV_FILE)
    throw new Error("Indique SIGIP_ENV_FILE con la configuración privada");
  loadEnvFile(path.resolve(process.env.SIGIP_ENV_FILE));
  const config = createConfig();
  const pool = await createOraclePool(config.oracle);
  try {
    if (command === "migrate") {
      console.log(
        JSON.stringify(
          await migrateEntraIdentity(pool, config.oracle, {
            schema: args.includes("--schema") ? option("--schema") : "",
            hash: args.includes("--hash") ? option("--hash") : "",
            apply: args.includes("--apply"),
          }),
        ),
      );
      return;
    }
    await withOracleConnection(pool, config.oracle, async (connection) => {
      await verifyEntraEvolution(connection);
      if (command === "check") {
        console.log("Identidad Entra: evolución 004 verificada");
        return;
      }
      const tenant = config.auth.tenantId;
      const objectId = String(
        process.env.ENTRA_BIND_OBJECT_ID || "",
      ).toLowerCase();
      const userId = process.env.ENTRA_BIND_USER_ID;
      if (
        !UUID.test(tenant) ||
        !UUID.test(objectId) ||
        !userId ||
        userId.startsWith("demo-")
      )
        throw new Error(
          "Complete ENTRA_TENANT_ID, ENTRA_BIND_OBJECT_ID y ENTRA_BIND_USER_ID en la configuración privada; no se permiten usuarios demo",
        );
      if (command === "bind") {
        const users = await connection.execute(
          "SELECT DATOS FROM APP_USUARIO WHERE ID=:id",
          { id: userId },
          queryOptions,
        );
        const profiles = await connection.execute(
          "SELECT DATOS FROM APP_PERFIL WHERE USUARIO_ID=:id ORDER BY ORDEN",
          { id: userId },
          queryOptions,
        );
        institutionalProfile({
          user: users.rows[0]
            ? JSON.parse(users.rows[0].DATOS).payload.value
            : null,
          accounts: profiles.rows.map((r) => JSON.parse(r.DATOS).payload),
          roleFlags: config.auth.roleFlags,
        });
        await connection.execute(
          "INSERT INTO APP_IDENTIDAD_ENTRA (TENANT_ID,OBJECT_ID,USUARIO_ID,HABILITADO) VALUES (:tenant,:objectId,:userId,'S')",
          { tenant, objectId, userId },
          queryOptions,
        );
      } else if (command === "disable") {
        const result = await connection.execute(
          "UPDATE APP_IDENTIDAD_ENTRA SET HABILITADO='N' WHERE TENANT_ID=:tenant AND OBJECT_ID=:objectId AND USUARIO_ID=:userId",
          { tenant, objectId, userId },
          queryOptions,
        );
        if (result.rowsAffected !== 1)
          throw new Error("No existe el vínculo indicado");
      } else
        throw new Error(
          "Comando válido: definition, migrate, check, bind o disable",
        );
      await connection.commit();
      console.log(
        "Operación de identidad confirmada; no se emitieron tokens ni se modificaron roles",
      );
    });
  } finally {
    await pool.close(0);
  }
}

main().catch((error) => {
  // Oracle bind values, tokens, and personal identifiers must not enter logs.
  console.error(
    JSON.stringify({
      event: "entra_identity_failed",
      code: error.code || error.name,
      ...(error.issues ? { configuration: error.issues } : {}),
      ...(!error.errorNum && !error.code ? { message: error.message } : {}),
    }),
  );
  process.exitCode = 1;
});
