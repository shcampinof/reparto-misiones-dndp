import { createDemoSeed } from "./seeds.js";
import {
  CAPABILITIES,
  SCOPE_TYPES,
} from "../../modules/core/auth/capabilities.js";

export function buildDemoUsers(config) {
  if (!config.auth.demoEnabled) return [];
  const { users } = createDemoSeed();
  if (
    config.environment === "development" &&
    config.missionPolicy?.victimIntakeTerritories?.includes("ATLANTICO")
  ) {
    const template = users.find(({ id }) => id === "demo-pag-victimas")
      .accounts[0];
    const id = "demo-pag-victimas-atlantico";
    users.push({
      id,
      document: id,
      password: null,
      fullName: "Perfil de prueba Atlántico",
      accounts: [
        {
          ...template,
          id: `account-${id}`,
          email: "pag.atlantico.pruebas@sigip.example",
          initials: "PA",
          roleLabel: "PAG Víctimas · Atlántico",
          region: "ATLANTICO",
          grants: template.grants
            .filter(({ capability }) =>
              [
                CAPABILITIES.CONSULTAR_SOLICITUDES,
                CAPABILITIES.AVALAR_SOLICITUD_VICTIMAS,
                CAPABILITIES.CONSULTAR_CATALOGO_SERVICIOS,
              ].includes(capability),
            )
            .map((grant) =>
              grant.capability === CAPABILITIES.CONSULTAR_CATALOGO_SERVICIOS
                ? grant
                : {
                    ...grant,
                    scopeType: SCOPE_TYPES.REGION,
                    region: "ATLANTICO",
                  },
            ),
        },
      ],
    });
  }
  return users
    .map((user) => ({
      ...user,
      accounts: user.accounts.filter(
        (account) => config.auth.roleFlags[account.role] === true,
      ),
    }))
    .filter((user) => user.accounts.length > 0);
}
