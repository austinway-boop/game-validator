# Auto-restart server script
Write-Host "Starting Game Validator Server with auto-restart..."
Write-Host "Press Ctrl+C to stop"

Set-Location $PSScriptRoot

while ($true) {
    Write-Host "`n[$(Get-Date -Format 'HH:mm:ss')] Starting server..."
    try {
        node src/server/index.js
    } catch {
        Write-Host "Server crashed: $_"
    }
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Server stopped. Restarting in 2 seconds..."
    Start-Sleep -Seconds 2
}
