#!/usr/bin/env bash
# Sicherung der Datenbank mit pg_dump (konsistent, auch im laufenden Betrieb), komprimiert, 14 Tage aufbewahrt.
# Läuft täglich per systemd-Timer (erzaehlfeuer-backup.timer) und vor jedem Einspielen (deploy.sh).
set -euo pipefail
DIR=/opt/erzaehlfeuer/backups
KEEP_DAYS=14

mkdir -p "$DIR"
chmod 700 "$DIR"
STAMP=$(date +%F-%H%M)
FILE="$DIR/erzaehlfeuer-$STAMP.sql.gz"

docker compose -p erzaehlfeuer exec -T db pg_dump -U erzaehlfeuer --no-owner erzaehlfeuer | gzip > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"
chmod 600 "$FILE"

find "$DIR" -name 'erzaehlfeuer-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "Sicherung: $FILE"
