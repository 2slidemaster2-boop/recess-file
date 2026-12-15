@echo off
title index.games
echo Starting index.games on your computer... (close this window to stop it)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1"
if errorlevel 1 pause
