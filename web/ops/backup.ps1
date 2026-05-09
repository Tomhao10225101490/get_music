param(
  [string]$OutDir = ".\\backups"
)

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

if (-not $env:DATABASE_URL) {
  Write-Error "DATABASE_URL is required"
  exit 1
}

$file = Join-Path $OutDir "pg-backup-$timestamp.dump"
pg_dump "$env:DATABASE_URL" -Fc -f $file

if ($LASTEXITCODE -ne 0) {
  Write-Error "Backup failed"
  exit 1
}

Write-Host "Backup completed: $file"
