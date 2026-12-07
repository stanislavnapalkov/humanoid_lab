#!/bin/bash
# Двойной клик: запускает сайт на http://localhost:8000
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1; then
  echo "Не найден Python 3. Установите его с https://www.python.org/downloads/ и запустите этот файл снова."
  read -n 1 -s -r -p "Нажмите любую клавишу..."; exit 1
fi
echo "Сайт запущен: http://localhost:8000   (чтобы остановить, закройте это окно)"
( sleep 1; open "http://localhost:8000/" ) &
python3 -m http.server 8000
