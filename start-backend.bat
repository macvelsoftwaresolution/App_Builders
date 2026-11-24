@echo off
echo ===================================================
echo Starting Macvel Laravel Backend (PHP / Laravel)...
echo Backend URL: http://localhost:8000
echo ===================================================
cd /d "%~dp0backend"
php -c php.ini -S 127.0.0.1:8000 server.php
pause
