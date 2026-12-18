@echo off
chcp 65001 >nul
cd /d "%~dp0"
title VIGIA
set "PY=py -3"
%PY% --version >nul 2>&1 || set "PY=python"
%PY% -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 (
  echo Falta Python 3.10 o superior. Instalelo desde python.org y marque "Add Python to PATH".
  pause
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  echo Primera vez: creando el entorno...
  %PY% -m venv .venv
)
if not exist ".venv\listo" (
  echo Instalando las librerias. Necesita internet solo esta vez...
  ".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r backend\requirements.txt
  if errorlevel 1 (
    echo No se pudieron instalar las librerias. Revise la conexion a internet.
    pause
    exit /b 1
  )
  echo ok> ".venv\listo"
)
if "%~1"=="--instalar" exit /b 0
".venv\Scripts\python.exe" iniciar.py
pause
