@echo off
echo ===================================================
echo Launching Macvel Full Stack (Angular + Laravel)
echo Backend API:  http://localhost:8000
echo Frontend App: http://localhost:4200
echo ===================================================
start "Macvel Laravel Backend" cmd /k "cd /d %~dp0backend && php -c php.ini -S 127.0.0.1:8000 server.php"
timeout /t 2 /nobreak >nul
start "Macvel Angular Frontend" cmd /k "cd /d %~dp0frontend && npm start"
echo Both servers have been launched in separate windows!
echo Visit http://localhost:4200 in your browser.
pause
