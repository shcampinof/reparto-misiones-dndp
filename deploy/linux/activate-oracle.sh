#!/usr/bin/env bash
set -euo pipefail
sigip_root=$(cd "$(dirname "$0")/../.." && pwd)
export PATH="$HOME/.local/bin:$PATH"
: "${SIGIP_ENV_FILE:?Indique la configuración Oracle del aplicativo ya migrado e importado (guía 41)}"
test -f "$SIGIP_ENV_FILE"
cd "$sigip_root/backend"
# No ejecuta el antiguo migrador SIGIP_*, ni DDL, ni inicializa otra base.
npm run oracle:runtime -- verify
if [[ -f "$sigip_root/.env" ]]; then
  cp -p "$sigip_root/.env" "$sigip_root/.env.pre-oracle.$(date -u +%Y%m%dT%H%M%SZ)"
fi
install -m 600 "$SIGIP_ENV_FILE" "$sigip_root/.env"
systemctl --user restart sigip-dp.service
sleep 2
node "$sigip_root/deploy/check-ready.mjs"
printf '\nOracle activado. Se conserva copia de la configuración anterior.\n'
