# Состав

Приложение-курс по уголовному праву (PWA). Сайт: https://shabanovdk0301-svg.github.io/sostav/

- `index.html`, `app.js`, `app.css`, `sw.js`, `manifest.webmanifest`, `icons/` — само приложение.
- `course.json` — материалы курса (собирается скриптом из `tools/`).
- `tools/build_course.py` + `tools/content_b.py` — источник содержимого курса. Запуск: `python3 tools/build_course.py course.json`.

При изменении `app.js` / `app.css` / `index.html` нужно увеличить `VERSION` в `sw.js`.
