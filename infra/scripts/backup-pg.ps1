param(
  [string]$Container = "elixir_pg16",
  [string]$DbUser = "elixir",
  [string]$DbName = "elixir_db",
  [string]$OutputDir = "infra/backups"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$dumpFile = Join-Path $OutputDir "elixir_$timestamp.dump"

Write-Host "[backup] Dumping $DbName from $Container -> $dumpFile"
docker exec $Container pg_dump -U $DbUser -d $DbName -Fc -f "/tmp/elixir_backup.dump"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

docker cp "${Container}:/tmp/elixir_backup.dump" $dumpFile
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

docker exec $Container rm -f "/tmp/elixir_backup.dump" | Out-Null

Write-Host "[backup] Verifying archive readability with pg_restore --list"
$tmpVerify = "/tmp/elixir_verify.dump"
docker cp $dumpFile "${Container}:${tmpVerify}"
docker exec $Container pg_restore --list $tmpVerify | Out-Null
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker exec $Container rm -f $tmpVerify | Out-Null

Write-Host "[backup] OK -> $dumpFile"
