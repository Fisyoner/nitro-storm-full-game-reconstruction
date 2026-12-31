@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is needed. Install it from https://nodejs.org and run this again. & pause & exit /b 1)
start "" http://localhost:8080
node server/index.js
pause
