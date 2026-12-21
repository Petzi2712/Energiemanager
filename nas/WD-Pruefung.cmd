@echo off
setlocal
powershell.exe -NoProfile -File "%~dp0WD-Pruefung.ps1"
if errorlevel 1 echo Pruefung unvollstaendig. Keine Installation ausgefuehrt.
pause
