#!/usr/bin/env bash
# Spielt einen neuen Stand ein: /opt/erzaehlfeuer/release.tar.gz (aus "git archive") → Sicherung → Build → Neustart.
# Der vorherige Stand bleibt als app.old erhalten. Liegt auf dem Server unter /opt/erzaehlfeuer/deploy.sh.
set -euo pipefail
cd /opt/erzaehlfeuer
COMPOSE=(docker compose -p erzaehlfeuer --env-file /opt/erzaehlfeuer/.env -f app/deploy/docker-compose.yml)

[ -f release.tar.gz ] || { echo "release.tar.gz fehlt"; exit 1; }
[ -f .env ] || { echo ".env fehlt"; exit 1; }
# Vor dem ersten Start gibt es noch nichts zu sichern
if [ -d app ] && docker compose -p erzaehlfeuer ps --status running db -q | grep -q .; then ./backup.sh; fi

rm -rf app.new && mkdir app.new
tar -xzf release.tar.gz -C app.new
if [ -d app ]; then rm -rf app.old && mv app app.old; fi
mv app.new app

# Skripte aus dem neuen Stand übernehmen
install -m 755 app/deploy/deploy.sh deploy.sh
install -m 755 app/deploy/backup.sh backup.sh
install -m 644 app/deploy/erzaehlfeuer-backup.service app/deploy/erzaehlfeuer-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now erzaehlfeuer-backup.timer >/dev/null

"${COMPOSE[@]}" build
"${COMPOSE[@]}" up -d
docker image prune -f >/dev/null
rm -f release.tar.gz
echo "Neuer Stand läuft."
