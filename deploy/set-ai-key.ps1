# Trägt den Anthropic-API-Schlüssel auf dem Server ein (in /opt/erzaehlfeuer/.env) und startet die App neu.
# Der Schlüssel wird verdeckt abgefragt und nur über die verschlüsselte SSH-Verbindung übertragen –
# er landet weder in der Befehlszeile noch im Repo.
# Aufruf im Projektordner:  powershell -ExecutionPolicy Bypass -File deploy\set-ai-key.ps1

$secure = Read-Host "Anthropic-API-Schlüssel (wird nicht angezeigt)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim()
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
if ($key -notmatch '^sk-ant-[A-Za-z0-9_-]{20,}$') {
  Write-Host "Das sieht nicht wie ein Anthropic-Schlüssel aus (beginnt mit sk-ant-). Nichts geändert."
  exit 1
}

$remote = 'read -r K; cd /opt/erzaehlfeuer && umask 077 && grep -v "^ANTHROPIC_API_KEY=" .env > .env.neu; printf "ANTHROPIC_API_KEY=%s\n" "$K" >> .env.neu && mv .env.neu .env && docker compose -p erzaehlfeuer --env-file .env -f app/deploy/docker-compose.yml up -d app >/dev/null 2>&1 && echo "Schlüssel gespeichert, App neu gestartet."'
$key | ssh -J root@pve.anyh0me.de root@10.10.10.10 $remote
$key = $null
