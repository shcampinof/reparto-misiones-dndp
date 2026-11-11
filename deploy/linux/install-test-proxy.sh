#!/usr/bin/env bash
# Instalacion operativa para el servidor autorizado; no toca datos ni Oracle.
set -euo pipefail
if [[ ${EUID} -ne 0 ]]; then
  echo 'Ejecute este archivo con sudo desde la terminal Linux.' >&2
  exit 1
fi
source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
source_conf="$source_dir/nginx-test.conf"
destination=/etc/nginx/conf.d/sigip-dp-test.conf
stamp=$(date -u +%Y%m%dT%H%M%SZ)
backup_dir="/var/backups/sigip-dp/test-proxy-$stamp"
[[ -f "$source_conf" ]] || { echo 'Falta nginx-test.conf'; exit 1; }
ip -4 address show dev ens3 | grep -q '172.31.76.190/24' || {
  echo 'La interfaz/direccion no coincide con el servidor autorizado.' >&2
  exit 1
}
curl --fail --silent --show-error --max-time 10 http://127.0.0.1:4000/api/ready >/dev/null
dnf install -y nginx
install -d -m 700 "$backup_dir"
if [[ -e "$destination" ]]; then
  cp -a -- "$destination" "$backup_dir/sigip-dp-test.conf.previous"
fi
getsebool httpd_can_network_connect > "$backup_dir/selinux-before.txt" 2>/dev/null || true
install -m 644 -- "$source_conf" "$destination"
if ! nginx -t; then
  if [[ -f "$backup_dir/sigip-dp-test.conf.previous" ]]; then
    cp -a -- "$backup_dir/sigip-dp-test.conf.previous" "$destination"
  else
    # Retirar unicamente la configuracion que acaba de crear este instalador.
    rm -f -- /etc/nginx/conf.d/sigip-dp-test.conf
  fi
  echo 'Configuracion rechazada; se restauro el archivo anterior. No se reinicio Nginx.' >&2
  exit 1
fi
if command -v getenforce >/dev/null && [[ $(getenforce) != Disabled ]]; then
  # Permitir al proxy HTTP conectar con el backend local sin desactivar SELinux.
  setsebool -P httpd_can_network_connect on
fi
if systemctl is-active --quiet firewalld; then
  zone=$(firewall-cmd --get-zone-of-interface=ens3)
  if [[ -z "$zone" || "$zone" == 'no zone' ]]; then
    zone=$(firewall-cmd --get-default-zone)
  fi
  rule='rule family="ipv4" destination address="172.31.76.190/32" port port="80" protocol="tcp" accept'
  printf '%s\n' "$zone" > "$backup_dir/firewall-zone.txt"
  printf '%s\n' "$rule" > "$backup_dir/firewall-rule.txt"
  firewall-cmd --zone="$zone" --query-rich-rule="$rule" > "$backup_dir/firewall-runtime-before.txt" || true
  firewall-cmd --permanent --zone="$zone" --query-rich-rule="$rule" > "$backup_dir/firewall-permanent-before.txt" || true
  firewall-cmd --permanent --zone="$zone" --add-rich-rule="$rule"
  firewall-cmd --zone="$zone" --add-rich-rule="$rule"
else
  echo 'Firewalld no esta activo; no se cambia su estado.'
fi
systemctl enable --now nginx
systemctl reload nginx
curl --fail --silent --show-error --max-time 10 http://172.31.76.190/api/ready
printf '\nProxy instalado: http://172.31.76.190\nRegistro operativo: %s\n' "$backup_dir"
