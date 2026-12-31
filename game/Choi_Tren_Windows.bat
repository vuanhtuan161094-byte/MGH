@echo off
cd /d "%~dp0"
if exist "%~dp0CHOI_GAME.exe" (
  start "" "%~dp0CHOI_GAME.exe"
  exit /b 0
)
echo Ban source chua co launcher. Hay tai ZIP MGH Portable tu GitHub Actions.
pause
