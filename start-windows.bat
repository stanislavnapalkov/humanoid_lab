@echo off
REM Двойной клик: запускает сайт на http://localhost:8000
cd /d "%~dp0"
where py >nul 2>nul && (set PY=py) || (where python >nul 2>nul && (set PY=python) || (set PY=))
if "%PY%"=="" (
  echo Не найден Python. Установите его с https://www.python.org/downloads/ ^(поставьте галочку "Add Python to PATH"^) и запустите этот файл снова.
  pause
  exit /b 1
)
echo Сайт запущен: http://localhost:8000   ^(чтобы остановить, закройте это окно^)
start "" "http://localhost:8000/"
%PY% -m http.server 8000
