@echo off
setlocal

set PORT=%1
if "%PORT%"=="" set PORT=3000

cd /d "%~dp0"

echo Starting Next.js on http://127.0.0.1:%PORT% > next-server.log
call npm.cmd run dev -- --hostname 127.0.0.1 --port %PORT% >> next-server.log 2>> next-server.err.log
