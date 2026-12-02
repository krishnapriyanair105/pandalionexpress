@echo off
title Pandalion local server
echo Starting Pandalion...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
pause
