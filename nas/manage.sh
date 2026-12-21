#!/usr/bin/env bash
# Debian with a running systemd, local PostgreSQL and nginx. Never a firmware installer.
set -euo pipefail
umask 077
export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
base=/opt/sysdatiq
state=/var/lib/sysdatiq
etc=/etc/sysdatiq
db=sysdatiq_nas
fail(){ echo "$*" >&2; exit 1; }
health(){ curl --noproxy '*' -fsS --max-time 8 http://127.0.0.1:5080/api/health; }
sql(){ runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 "$@"; }
wait_ready(){
  for _ in {1..60}; do if health 2>/dev/null; then return; fi; sleep 2; done
  fail "API nicht bereit. journalctl -u sysdatiq.service prüfen."
}
preflight(){
  [[ -d /run/systemd/system && -f /etc/debian_version && ! -e /usr/sbin/fw_upgrade ]] || fail "Nur auf bereits geprüftem Debian mit systemd."
  [[ -x /usr/bin/dotnet ]] || fail "dotnet fehlt."
  /usr/bin/dotnet --list-runtimes | grep -q '^Microsoft.AspNetCore.App 10\.' || fail "ASP.NET Core Runtime 10 fehlt."
  /usr/bin/python3 -I -c 'from PIL import Image, ImageOps'
  for cmd in nginx pg_dump pg_restore curl runuser openssl; do command -v "$cmd" >/dev/null; done
  [[ $(uname -m) == x86_64 ]] || fail "Nur x86-64 im Labor getestet. Keine Freigabe für WD oder ARM."
  [[ -f $etc/app.json && -f $etc/imap.json && -f $etc/server.key ]] || fail "Zugangsdaten oder Schlüssel fehlen."
  for f in app.json imap.json server.key; do
    [[ $(stat -c '%u:%a' "$etc/$f") =~ ^0:(400|600)$ ]] || fail "Dateirechte $f prüfen."
  done
  openssl x509 -in "$etc/server.crt" -noout -checkend 86400
  sql -d "$db" -Atc 'select 1' | grep -qx 1
}
users(){
  for user in sysdatiq sysdatiq-inbox; do
    id "$user" >/dev/null 2>&1 || useradd --system --user-group --no-create-home --shell /usr/sbin/nologin "$user"
    [[ $(id -u "$user") != 0 && $(id -gn "$user") == "$user" ]] || fail "Dienstkonto prüfen."
  done
}
backup(){
  local out
  out=$(realpath -m "${1:?Neues Sicherungsziel angeben}")
  [[ $out != "$state"* && $out != "$etc"* && $out != "$base"* ]] || fail "Separates Backupziel wählen."
  mkdir -m700 "$out"
  systemctl is-active --quiet sysdatiq.service || fail "Für Online-Sicherung muss die API laufen."
  timer=no
  if systemctl is-active --quiet sysdatiq-inbox.timer; then timer=yes; fi
  trap 'systemctl start sysdatiq.service; if [[ $timer == yes ]]; then systemctl start sysdatiq-inbox.timer; fi' EXIT
  systemctl stop sysdatiq-inbox.timer sysdatiq-inbox.service sysdatiq.service
  runuser -u postgres -- pg_dump -Fc "$db" >"$out/db.dump"
  tar -C /var/lib -cf "$out/data.tar" sysdatiq sysdatiq-inbox
  readlink -f "$base/current" >"$out/release"
  (cd "$out"; sha256sum db.dump data.tar release >SHA256SUMS)
  systemctl start sysdatiq.service
  if [[ $timer == yes ]]; then systemctl start sysdatiq-inbox.timer; fi
  trap - EXIT
  wait_ready
}
deploy(){
  local package target
  package=$(realpath "${1:?Geprüftes, vertrauenswürdiges Release-Verzeichnis angeben}")
  (cd "$package"; sha256sum -c SHA256SUMS >/dev/null)
  [[ -z $(find "$package" -type l -print -quit) ]] || fail "Symlinks im Paket."
  install -d -m755 "$base" "$base/releases"
  target=$(mktemp -d "$base/releases/release.XXXXXXXX")
  cp -R "$package/." "$target/"
  chown -R root:root "$target"
  chmod -R u=rwX,go=rX "$target"
  for unit in sysdatiq.service sysdatiq-inbox.service sysdatiq-inbox.timer; do
    install -m644 "$target/$unit" "/etc/systemd/system/$unit"
  done
  ln -s "$target" "$base/.next-$$"
  mv -Tf "$base/.next-$$" "$base/current"
  systemctl daemon-reload
}
case "${1:-}" in
 diagnose)
    uname -smr
    cat /proc/loadavg /proc/mdstat
    free -m
    df -h / /var/lib
    for u in sysdatiq.service sysdatiq-inbox.timer postgresql nginx ssh; do systemctl is-active "$u" || true; done
    systemctl show sysdatiq.service -p MemoryCurrent -p CPUUsageNSec -p NRestarts
    health
    exit;;
 verify)
    cd "${2:?Backupverzeichnis}"
    sha256sum -c SHA256SUMS
    pg_restore -l db.dump >/dev/null
    tar -tf data.tar >/dev/null
    exit;;
esac
[[ $EUID -eq 0 ]] || fail "Administratorrechte auf dem vorbereiteten Zielsystem erforderlich."
case "${1:-}" in
 install)
    preflight
    [[ ! -e $base/current && ! -e /etc/nginx/conf.d/sysdatiq.conf && ! -e /etc/systemd/system/sysdatiq.service ]] || fail "Installation existiert."
    users
    install -d -o sysdatiq-inbox -g sysdatiq-inbox -m700 "$state-inbox"
    deploy "$2"
    install -m644 "$base/current/nginx.conf" /etc/nginx/conf.d/sysdatiq.conf
    nginx -t
    systemctl enable --now sysdatiq.service
    wait_ready
    systemctl enable --now nginx
    systemctl reload nginx
    systemctl enable --now sysdatiq-inbox.timer;;
 update)
    preflight
    [[ -L $base/current ]] || fail "Installation fehlt."
    (cd "${2:?Release}"; sha256sum -c SHA256SUMS >/dev/null)
    (backup "${3:?Neues Sicherungsziel}")
    systemctl stop sysdatiq-inbox.timer sysdatiq-inbox.service sysdatiq.service
    deploy "$2"
    systemctl start sysdatiq.service
    wait_ready
    systemctl start sysdatiq-inbox.timer;;
 backup) backup "${2:?Neues Sicherungsziel}";;
 restore)
    # Fresh host only. No overwrite of running systems, roles, DB or files.
    [[ $(uname -m) == x86_64 && -d /run/systemd/system && ! -e /usr/sbin/fw_upgrade && ! -e "$state" && ! -e "$state-inbox" && ! -e "$base/current" ]] || fail "Nur auf leerem, vorbereitetem Ersatzsystem wiederherstellen."
    cd "${2:?Vertrauenswürdige Sicherung}"
    sha256sum -c SHA256SUMS
    pg_restore -l db.dump >/dev/null
    users
    runuser -u postgres -- createdb -O "$db" "$db"
    runuser -u postgres -- pg_restore -d "$db" --no-owner --role="$db" --exit-on-error --single-transaction < db.dump
    tar --no-same-owner -C /var/lib -xf data.tar
    chown -R sysdatiq:sysdatiq "$state"
    chown -R sysdatiq-inbox:sysdatiq-inbox "$state-inbox"
    echo "Wiederhergestellt. Passendes Release nach Prüfung separat installieren.";;
 *) fail "install RELEASE | update RELEASE BACKUP | diagnose | backup ZIEL | verify BACKUP | restore BACKUP";;
esac
