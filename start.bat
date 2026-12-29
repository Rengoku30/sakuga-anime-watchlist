@echo off
title Sakuga Anime Watchlist - Server
echo ============================================
echo   Sakuga Anime Watchlist - Starting App
echo ============================================
echo.

if not exist "node_modules" (
  echo [INFO] Dependencies not installed yet. Running setup...
  call npm install
)

echo Starting Vite dev server at http://localhost:5173 ...
start "" "http://localhost:5173"
call npm run dev
pause
