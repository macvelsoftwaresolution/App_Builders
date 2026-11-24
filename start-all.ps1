# Launch Both Services
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "Launching Macvel Full Stack (Angular + Laravel)..." -ForegroundColor Green
Write-Host "Backend API:  http://localhost:8000" -ForegroundColor Yellow
Write-Host "Frontend App: http://localhost:4200" -ForegroundColor Yellow
Write-Host "===================================================" -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-File", "$PSScriptRoot\start-backend.ps1"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList "-NoExit", "-File", "$PSScriptRoot\start-frontend.ps1"

Write-Host "Both services started in dedicated terminal windows." -ForegroundColor Green
Write-Host "Open http://localhost:4200 in your browser to access the portal." -ForegroundColor Cyan
