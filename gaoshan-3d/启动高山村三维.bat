@echo off
chcp 65001 >nul
title 高山村实景三维 - 本地服务
cd /d "%~dp0web"

echo ============================================
echo   高山村 · 实景三维展示
echo ============================================
echo.

set PY=python
where %PY% >nul 2>&1 || set PY=py

echo 正在启动本地服务 (端口 8123) ...
start "" http://127.0.0.1:8123/
"%PY%" -m http.server 8123 --bind 127.0.0.1

pause
