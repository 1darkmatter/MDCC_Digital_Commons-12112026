@echo off
cd /d "%~dp0"
set "PORT=3000"
echo Starting MDCC at http://localhost:3000/#admin
node --use-system-ca --use-env-proxy --env-file=.env --env-file-if-exists=.env.local server.js
pause
