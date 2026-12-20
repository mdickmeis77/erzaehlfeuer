# Erzählfeuer auf dem Server

Läuft auf der Docker-VM (VM 110 „docker“ auf dem Proxmox-Host, intern 10.10.10.10) unter
**https://erzaehlfeuer.anyh0me.de**. Die VM ist nur über den Proxmox-Host erreichbar:

```bash
ssh -J root@pve.anyh0me.de root@10.10.10.10
```

> Der Proxmox-Host sperrt SSH für einige Minuten, wenn in kurzer Zeit zu viele Verbindungen aufgebaut werden.
> Befehle darum bündeln.

## Aufbau auf dem Server (`/opt/erzaehlfeuer`)

| Pfad | Inhalt |
| --- | --- |
| `.env` | Geheimnisse: `POSTGRES_PASSWORD`, `ADMIN_EMAILS` (nur auf dem Server, nie ins Repo) |
| `app/` | Aktueller Stand (Ordner `web` und `deploy` aus dem Repo), `app.old/` der vorherige |
| `pgdata/` | PostgreSQL-18-Daten |
| `backups/` | Tägliche `pg_dump`-Sicherungen, 14 Tage aufbewahrt |
| `deploy.sh`, `backup.sh` | Werden bei jedem Einspielen aus `app/deploy/` aktualisiert |

Container (Compose-Projekt `erzaehlfeuer`): `db` (postgres:18, kein Port nach außen) und `app`
(Next.js, `127.0.0.1:3010`). Caddy (`/opt/stack/Caddyfile`) leitet `erzaehlfeuer.anyh0me.de` auf Port 3010
und setzt `X-Robots-Tag: noindex`, solange die Testphase läuft. Migrationen laufen beim Start des App-Containers.

Sicherung: systemd-Timer `erzaehlfeuer-backup.timer`, täglich 03:30, zusätzlich vor jedem Einspielen.

## Neuen Stand einspielen (von Windows aus, im Projektordner)

```powershell
tar -czf $env:TEMP\ef-release.tar.gz --exclude=web/node_modules --exclude=web/.next --exclude=web/.next-test --exclude=web/.data --exclude=web/.env.local --exclude=web/.claude web deploy
cmd /c "ssh -J root@pve.anyh0me.de root@10.10.10.10 ""cat > /opt/erzaehlfeuer/release.tar.gz && cd /opt/erzaehlfeuer && ./deploy.sh"" < ""%TEMP%\ef-release.tar.gz"""
```

## Nützliche Befehle auf dem Server

```bash
cd /opt/erzaehlfeuer
docker compose -p erzaehlfeuer ps                 # Status
docker compose -p erzaehlfeuer logs -f app        # Protokoll der App
./backup.sh                                       # Sicherung sofort
# Wiederherstellen (überschreibt die Datenbank!):
# zcat backups/erzaehlfeuer-DATUM.sql.gz | docker compose -p erzaehlfeuer exec -T db psql -U erzaehlfeuer erzaehlfeuer
```
