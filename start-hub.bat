@echo off
cd /d "%~dp0"
echo Starting Tabletop Arcade Hub on http://localhost:3080 ...
start "" http://localhost:3080
node hub-server.js
pause
