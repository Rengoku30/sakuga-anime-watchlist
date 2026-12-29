@echo off
title Sakuga Anime Watchlist - Setup
echo ============================================
echo   Sakuga Anime Watchlist - Dependency Setup
echo ============================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Please install Node.js 18+ from https://nodejs.org/
  pause
  exit /b 1
)

echo Installing npm dependencies...
call npm install
if %errorlevel% neq 0 (
  echo [ERROR] npm install failed.
  pause
  exit /b 1
)

echo.
echo Building production bundle to verify setup...
call npm run build
if %errorlevel% neq 0 (
  echo [ERROR] Build failed.
  pause
  exit /b 1
)

echo.
echo Setup complete! Run start.bat to launch the website.
pause
