@echo off
setlocal
set "PATH=C:\Users\duddu\AppData\Local\Programs\nodejs;%PATH%"
cd /d "%~dp0"
echo Starting Kavach on http://localhost:8080 ...
node backend/server.js
