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

# Schlüssel mit einer winzigen Testanfrage prüfen (kleinstes Modell, kostet Bruchteile eines Cents)
$body = '{"model":"claude-haiku-5-5","max_tokens":5,"messages":[{"role":"user","content":"Sag nur: ok"}]}'
try {
  Invoke-RestMethod -Method Post -Uri "https://api.mammouth.ai/v1/chat/completions" -Headers @{ Authorization = "Bearer $key" } -ContentType "application/json" -Body $body -TimeoutSec 60 | Out-Null
  Write-Host "Testanfrage an Mammouth erfolgreich."
} catch {
  $status = $_.Exception.Response.StatusCode.value__
  $detail = $_.ErrorDetails.Message
  Write-Host "Mammouth hat die Testanfrage abgelehnt (Status $status)."
  if ($detail) { Write-Host "Antwort von Mammouth: $detail" }
  $weiter = Read-Host "Trotzdem speichern? (j/n)"
  if ($weiter -ne "j") { Write-Host "Nichts geändert."; exit 1 }
}

# Ohne doppelte Anführungszeichen: Windows PowerShell 5.1 entfernt sie beim Aufruf von ssh.
# tr behält nur Zeichen, die in API-Schlüsseln vorkommen (entfernt Windows-Zeilenende und BOM von PowerShell).
$remote = 'read -r K; K=$(printf %s $K | tr -cd ''A-Za-z0-9_.-''); cd /opt/erzaehlfeuer && umask 077 && grep -v -e ^MAMMOUTH_API_KEY= -e ^ANTHROPIC_API_KEY= .env > .env.neu; printf ''MAMMOUTH_API_KEY=%s\n'' $K >> .env.neu && mv .env.neu .env && docker compose -p erzaehlfeuer --env-file .env -f app/deploy/docker-compose.yml up -d --force-recreate app >/dev/null 2>&1 && echo Schluessel gespeichert, App neu gestartet.'
$key | ssh -J root@pve.anyh0me.de root@10.10.10.10 $remote
$key = $null
