# Start Macvel Laravel Backend
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "Starting Macvel Laravel Backend (PHP / Laravel)..." -ForegroundColor Green
Write-Host "Backend URL: http://localhost:8000" -ForegroundColor Yellow
Write-Host "===================================================" -ForegroundColor Cyan
Set-Location -Path "$PSScriptRoot\backend"
php -c php.ini -S 127.0.0.1:8000 server.php
