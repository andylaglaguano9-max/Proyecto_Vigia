@echo off
chcp 65001 >nul
cd /d "%~dp0backend"
title Pruebas de VIGIA
if not exist "..\.venv\listo" call "..\INICIAR.bat" --instalar
cd /d "%~dp0backend"
title Pruebas de VIGIA
if not exist "..\.venv\listo" exit /b 1
set PYTHONUTF8=1
"..\.venv\Scripts\python.exe" -m pytest pruebas -v -W ignore -p no:cacheprovider
pause
