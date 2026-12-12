# Backup of the live database to backups\blue-ocean-<date>.dump (pg_dump custom
# format, compressed). Uses Neon's DIRECT connection string, which is asked for
# here and never saved.
#
# Usage (PowerShell, from blue-ocean-campus):  .\scripts\backup.ps1
# Restore steps: docs/DEPLOY.md, "Backups".

$ErrorActionPreference = "Stop"
$pgDump = "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"
if (-not (Test-Path $pgDump)) { throw "pg_dump not found at $pgDump (install PostgreSQL 18)." }

$url = $env:BACKUP_DATABASE_URL
if (-not $url) {
  $secure = Read-Host "Neon DIRECT connection string" -AsSecureString
  $url = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

$folder = Join-Path (Split-Path $PSScriptRoot) "backups"
New-Item -ItemType Directory -Force $folder | Out-Null
$file = Join-Path $folder ("blue-ocean-{0:yyyy-MM-dd-HHmm}.dump" -f (Get-Date))

& $pgDump --format=custom --no-owner --no-privileges --file=$file $url
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }
$size = [math]::Round((Get-Item $file).Length / 1MB, 2)
Write-Host "Backup saved: $file ($size MB)"
