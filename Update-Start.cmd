@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python scripts\update.py watch
) else (
  py -3 scripts\update.py watch
)
if errorlevel 1 pause
