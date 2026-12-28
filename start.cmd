@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24.14 or newer.
  pause
  exit /b 1
)
if not exist node_modules\.bin\vite.cmd (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\stop-old.ps1
if errorlevel 1 goto failed
call npm.cmd run dev
if errorlevel 1 goto failed
exit /b 0
:failed
pause
exit /b 1
