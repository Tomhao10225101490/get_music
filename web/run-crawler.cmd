@echo off
setlocal

set CRAWLER=%~dp0scripts\score_crawler.py

where py >nul 2>nul
if not errorlevel 1 (
  py -3 "%CRAWLER%" %*
  exit /b %ERRORLEVEL%
)

where python >nul 2>nul
if not errorlevel 1 (
  python "%CRAWLER%" %*
  exit /b %ERRORLEVEL%
)

where python3 >nul 2>nul
if not errorlevel 1 (
  python3 "%CRAWLER%" %*
  exit /b %ERRORLEVEL%
)

echo Python runtime was not found. Install Python 3, then run npm run crawl again.
exit /b 1
