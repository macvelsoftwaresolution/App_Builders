# Start Macvel Angular Frontend
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "Starting Macvel Angular Frontend..." -ForegroundColor Green
Write-Host "Frontend URL: http://localhost:4200" -ForegroundColor Yellow
Write-Host "===================================================" -ForegroundColor Cyan
Set-Location -Path "$PSScriptRoot\frontend"
npm start
