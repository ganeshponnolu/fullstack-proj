@echo off
echo Stopping old server...
taskkill /F /IM node.exe
echo.
echo Starting new server...
node server.js
pause
