# Windows PowerShell 5.1 / PowerShell 7. Nur lesende SSH-Diagnose.
[CmdletBinding()]
param([string]$Backup = (Join-Path $env:USERPROFILE 'WD_Firmware_Backup'))
$ErrorActionPreference = 'Stop'
$ssh = (Get-Command ssh.exe -CommandType Application).Source
if (-not (& $ssh -Q key | Where-Object { $_ -eq 'ssh-dss' })) {
    throw 'Dieser OpenSSH-Client bietet ssh-dss nicht an. Keine globale Lockerung vornehmen.'
}
$probe = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'wd-readonly.sh') -Raw).Replace("`r",'')
# Passwort wird nur durch OpenSSH am Terminal erfragt.
$lines = $probe | & $ssh -T -o ConnectTimeout=8 -o StrictHostKeyChecking=yes -o HostKeyAlgorithms=+ssh-dss root@192.168.178.96 'sh -s'
if ($LASTEXITCODE -ne 0) { throw 'SSH oder Diagnose fehlgeschlagen. Bekannten Hostschluessel und LAN pruefen.' }
$report = Join-Path $env:USERPROFILE ('WD-Diagnose-' + (Get-Date -Format yyyyMMdd-HHmmss) + '.txt')
$lines | Set-Content -LiteralPath $report -Encoding UTF8
Write-Host "Lokaler Bericht $report"
$files = Get-ChildItem -LiteralPath $Backup -File
$sizes = @(5,5,5,201,15,20,5)
$used = @{}
foreach ($id in 0..6) {
    $items = @($files | Where-Object { $_.Name -match "(^|[^a-z0-9])mtd[_-]?$id([^0-9]|$)" -and $_.Length -gt 1MB })
    if ($items.Count -ne 1) { throw "mtd$id fehlt oder ist nicht eindeutig. Dateinamen pruefen." }
    $file = $items[0]
    if ($file.Length -ne ($sizes[$id] * 1MB)) { throw "mtd$id abweichende Groesse. Bad-Block-Verhalten untersuchen." }
    $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
    $matchesOnNas = @($lines | Where-Object { $_ -match "^HASH $hash [ *]+(.+)$" -and $Matches[1] -ceq $file.Name })
    if ($matchesOnNas.Count -ne 1) { throw "mtd$id Hash oder Dateiname stimmt nicht mit NAS ueberein." }
    $used[$id] = $hash
    Add-Content -LiteralPath $report -Encoding UTF8 -Value "mtd$id SHA256 identisch"
}
if ($used.Count -eq 7) { Write-Host '7/7 Kopien identisch. Kein Nachweis der Wiederherstellbarkeit.' }
