# Stops a previous copy of this app so start.cmd never leaves a stale server running.
# Only a node process that runs server/index.ts and listens on our port is touched.
$port = 4173
$envFile = Join-Path $PSScriptRoot '..\.env'
if (Test-Path -LiteralPath $envFile) {
  $line = Select-String -LiteralPath $envFile -Pattern '^\s*PORT\s*=\s*"?(\d+)' | Select-Object -Last 1
  if ($line) { $port = [int]$line.Matches[0].Groups[1].Value }
}
if ($env:PORT) { $port = [int]$env:PORT }

$owners = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty OwningProcess -Unique
foreach ($id in $owners) {
  $process = Get-CimInstance Win32_Process -Filter "ProcessId=$id"
  if ($process.Name -eq 'node.exe' -and $process.CommandLine -match 'server[\\/]index\.ts') {
    Write-Host "Stopping the previous copy (PID $id)..."
    Stop-Process -Id $id -Force
    Wait-Process -Id $id -Timeout 5 -ErrorAction SilentlyContinue
  } else {
    Write-Host "Port $port is used by another program: $($process.Name) (PID $id)."
    exit 1
  }
}
exit 0
