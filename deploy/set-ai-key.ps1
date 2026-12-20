# Trägt den Mammouth-API-Schlüssel auf dem Server ein (in /opt/erzaehlfeuer/.env) und startet die App neu.
# Der Schlüssel wird verdeckt abgefragt und nur über die verschlüsselte SSH-Verbindung übertragen –
# er landet weder in der Befehlszeile noch im Repo.
# Aufruf im Projektordner:  powershell -ExecutionPolicy Bypass -File deploy\set-ai-key.ps1

$secure = Read-Host "Mammouth-API-Schlüssel (wird nicht angezeigt)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim()
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
if ($key.Length -lt 20 -or $key -match '\s') {
  Write-Host "Das sieht nicht wie ein API-Schlüssel aus (zu kurz oder mit Leerzeichen). Nichts geändert."
  exit 1
}

# Schlüssel bei Mammouth prüfen, bevor er gespeichert wird
try {
  Invoke-RestMethod -Uri "https://api.mammouth.ai/key/info" -Headers @{ Authorization = "Bearer $key" } -TimeoutSec 20 | Out-Null
  Write-Host "Schlüssel von Mammouth bestätigt."
} catch {
  Write-Host "Mammouth hat den Schlüssel nicht bestätigt ($($_.Exception.Message))."
  $weiter = Read-Host "Trotzdem speichern? (j/n)"
  if ($weiter -ne "j") { Write-Host "Nichts geändert."; exit 1 }
}

$remote = 'read -r K; cd /opt/erzaehlfeuer && umask 077 && grep -v -e "^MAMMOUTH_API_KEY=" -e "^ANTHROPIC_API_KEY=" .env > .env.neu; printf "MAMMOUTH_API_KEY=%s\n" "$K" >> .env.neu && mv .env.neu .env && docker compose -p erzaehlfeuer --env-file .env -f app/deploy/docker-compose.yml up -d app >/dev/null 2>&1 && echo "Schlüssel gespeichert, App neu gestartet."'
$key | ssh -J root@pve.anyh0me.de root@10.10.10.10 $remote
$key = $null
