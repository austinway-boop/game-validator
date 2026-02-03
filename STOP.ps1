# Game Validator - Stop Servers

Write-Host "🛑 Stopping Game Validator servers..." -ForegroundColor Yellow

$backend = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -First 1
$frontend = Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -First 1

if ($backend) {
    Stop-Process -Id $backend -Force -ErrorAction SilentlyContinue
    Write-Host "  Stopped backend (PID $backend)"
}

if ($frontend) {
    Stop-Process -Id $frontend -Force -ErrorAction SilentlyContinue
    Write-Host "  Stopped frontend (PID $frontend)"
}

Write-Host "✅ Servers stopped" -ForegroundColor Green
