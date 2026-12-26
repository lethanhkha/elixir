param(
  [string]$Container = "elixir_pg16",
  [string]$DbUser = "elixir",
  [string]$BackupDir = "infra/backups",
  [string]$TempDb = "elixir_restore_check"
)

$ErrorActionPreference = "Stop"
$latest = Get-ChildItem -Path $BackupDir -Filter "elixir_*.dump" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $latest) {
  Write-Error "No backup dump found in $BackupDir"
  exit 1
}

Write-Host "[restore-verify] Testing restore of $($latest.FullName) into $TempDb"
docker exec $Container psql -U $DbUser -d postgres -c "DROP DATABASE IF EXISTS $TempDb;" | Out-Null
docker exec $Container psql -U $DbUser -d postgres -c "CREATE DATABASE $TempDb;"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

try {
  $tmpDump = "/tmp/elixir_restore_test.dump"
  docker cp $latest.FullName "${Container}:${tmpDump}"
  docker exec $Container pg_restore -U $DbUser -d $TempDb --no-owner --no-privileges $tmpDump
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  docker exec $Container rm -f $tmpDump | Out-Null

  $tableCount = docker exec $Container psql -U $DbUser -d $TempDb -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';"
  $fkCount = docker exec $Container psql -U $DbUser -d $TempDb -t -A -c "SELECT count(*) FROM pg_constraint WHERE contype = 'f';"
  Write-Host "[restore-verify] OK -> tables=$tableCount, foreignKeys=$fkCount"
}
finally {
  docker exec $Container psql -U $DbUser -d postgres -c "DROP DATABASE IF EXISTS $TempDb;" | Out-Null
}
