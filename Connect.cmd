@echo off
setlocal
echo Connect blog links to this Windows account?
echo Only opens the local editor. No startup service is installed.
choice /C YN /N /M "Enable this link (Y/N)? "
if not "%errorlevel%"=="1" exit /b 0
powershell.exe -NoProfile -File "%~dp0tools\owner-link.ps1"
pause
