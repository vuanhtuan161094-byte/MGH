@echo off
chcp 65001 >nul
title Mong Huyen Giang Ho V4.0 — Full 146 Tuong Offline
echo ============================================================
echo   MONG HUYEN GIANG HO V4.0 — BAN GOC FULL 146 TUONG OFFLINE
echo ============================================================
echo Dang khoi dong may chu noi bo (100%% Offline, khong can Internet)...
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8765/index.html
  python -m http.server 8765 --bind 127.0.0.1
  goto :eof
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8765/index.html
  py -m http.server 8765 --bind 127.0.0.1
  goto :eof
)
where node >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8765/index.html
  npx --yes http-server -a 127.0.0.1 -p 8765 -c-1
  goto :eof
)
echo [LUU Y] Hay cai Python 3 hoac Node.js, hoac mo truc tiep qua GitHub Pages!
pause
