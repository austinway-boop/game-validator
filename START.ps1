# Game Validator - Start Servers
# Run this script to start both backend and frontend servers

Write-Host "🎮 Starting Game Validator..." -ForegroundColor Cyan

# Kill any existing processes on the ports
$existingBackend = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -First 1
$existingFrontend = Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -First 1

if ($existingBackend) {
    Write-Host "Stopping existing backend process ($existingBackend)..."
    Stop-Process -Id $existingBackend -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
}

if ($existingFrontend) {
    Write-Host "Stopping existing frontend process ($existingFrontend)..."
    Stop-Process -Id $existingFrontend -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
}

# Start backend server
Write-Host "Starting backend server on port 3000..."
$backend = Start-Process -FilePath "node" -ArgumentList "src/server/index.js" -WorkingDirectory "C:\Users\austi\clawd\game-validator" -WindowStyle Hidden -PassThru

# Start frontend dev server
Write-Host "Starting frontend server on port 5173..."
$frontend = Start-Process -FilePath "cmd" -ArgumentList "/c cd C:\Users\austi\clawd\game-validator\src\client && npm run dev" -WindowStyle Hidden -PassThru

Start-Sleep -Seconds 3

# Verify servers are running
$backendUp = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
$frontendUp = Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue

if ($backendUp -and $frontendUp) {
    Write-Host ""
    Write-Host "✅ Game Validator is running!" -ForegroundColor Green
    Write-Host ""
    Write-Host "  Backend API:  http://localhost:3000" -ForegroundColor Yellow
    Write-Host "  Frontend UI:  http://localhost:5173" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  Backend PID:  $($backend.Id)"
    Write-Host "  Frontend PID: $($frontend.Id)"
    Write-Host ""
} else {
    Write-Host "❌ Failed to start servers!" -ForegroundColor Red
    if (-not $backendUp) { Write-Host "  Backend not running" -ForegroundColor Red }
    if (-not $frontendUp) { Write-Host "  Frontend not running" -ForegroundColor Red }
}
