import { AppError } from "../../../shared/errors.js";
import { CAPABILITIES } from "./capabilities.js";

// Identity proves who signs in. Permissions always come from SIGIP, not email
// matching, token role names, or a user-selected arbitrary identifier.
export function institutionalProfile({
  user,
  accounts,
  accountId,
  roleFlags,
  now = new Date(),
}) {
  if (!user || user.enabled !== true || user.id.startsWith("demo-"))
    throw new AppError(
      403,
      "USER_NOT_AUTHORIZED",
      "Su cuenta no está habilitada en SIGIP. Contacte al administrador.",
    );
  const at = now.toISOString();
  const available = accounts
    .map((account) => ({
      ...account,
      grants: (Array.isArray(account.grants) ? account.grants : []).filter(
        (grant) =>
          grant &&
          grant.capability !== CAPABILITIES.RESTABLECER_PRESENTACION &&
          (!grant.validFrom || grant.validFrom <= at) &&
          (!grant.validTo || at < grant.validTo),
      ),
    }))
    .filter(
      (account) =>
        account.enabled === true &&
        roleFlags[account.role] === true &&
        (!account.validFrom || account.validFrom <= at) &&
        (!account.validTo || at < account.validTo) &&
        Array.isArray(account.grants) &&
        account.grants.length > 0,
    );
  const selected = accountId
    ? available.find((a) => a.id === accountId)
    : available[0];
  if (!selected)
    throw new AppError(
      403,
      "PROFILE_NOT_AUTHORIZED",
      "No tiene un perfil vigente autorizado para esta operación.",
    );
  const auth = {
    provider: "entra",
    sub: user.id,
    accountId: selected.id,
    fullName: user.fullName,
    document: user.document || "",
    email: selected.email || "",
    initials: selected.initials || "",
    role: selected.role,
    roleLabel: selected.roleLabel,
    area: selected.area,
    region: selected.region || null,
    executorId: selected.executorId || null,
    grants: selected.grants,
  };
  return {
    auth,
    accounts: available.map(({ id, roleLabel, area }) => ({
      id,
      roleLabel,
      area,
    })),
  };
}
