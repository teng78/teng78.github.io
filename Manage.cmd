@echo off
setlocal
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 or later from https://nodejs.org/ before running this launcher.
  pause
  exit /b 1
)
where gh.exe >nul 2>&1
if errorlevel 1 (
  echo Install GitHub CLI from https://cli.github.com/ and run gh auth login.
  pause
  exit /b 1
)
node.exe "%~dp0manage.mjs" --personal
if errorlevel 1 pause
