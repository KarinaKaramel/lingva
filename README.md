# lingva.

Персональный преподаватель английского, немецкого, испанского, польского и арабского. PWA: ставится на экран «Домой» iPhone и работает на Mac.

**Сайт:** https://karinakaramel.github.io/lingva/

## Что внутри
- Отдельные для каждого языка уровень, программа (Pre-A1 → C2), словарь, ошибки, статистика, цели и настройки тьютора.
- Адаптивная диагностика: быстрая и углублённая, по частям.
- Уроки: цель → повторение → объяснение → лексика → примеры → диалог → практика → речь → письмо → экзамен → ошибки → метод Фейнмана → шпаргалка → план повторения. Длительность 5 / 15 / 30 / 60 / 120 мин, пауза с сохранением места.
- Интервальное повторение FSRS-6, отдельно по навыкам слова (узнавание, воспроизведение, на слух, в контексте).
- База ошибок с тренировкой слабых мест, проверка удержания, тесты «антииллюзии».
- AI-тьютор, голосовые диалоги, shadowing, анализ речи, письмо с разбором (через Cloudflare Worker → Gemini).
- Адаптивный планировщик: делит время между языками по аналитике.
- Local-first: всё хранится в IndexedDB; синхронизация через Google Drive — по желанию.

Подробнее: [PRODUCT_SPEC.md](PRODUCT_SPEC.md), [ARCHITECTURE.md](ARCHITECTURE.md), [PROGRESS.md](PROGRESS.md).

## Разработка
```bash
npm install
npm run dev      # http://localhost:5173/lingva/
npm test         # юнит-тесты (vitest)
npm run build    # сборка в dist/
```

## Настройка (один раз)

### 1. Вход через Google и синхронизация (≈5 минут)
1. https://console.cloud.google.com → создать проект **lingva**.
2. «APIs & Services» → «Library» → включить **Google Drive API**.
3. «OAuth consent screen» → External → заполнить название и e-mail → в «Test users» добавить свой Gmail.
4. «Credentials» → «Create credentials» → «OAuth client ID» → тип **Web application**.
   - Authorized JavaScript origins: `https://karinakaramel.github.io` и `http://localhost:5173`.
5. Client ID уже настроен: проект Google Cloud **lingva**, клиент встроен в приложение (`DEFAULT_GOOGLE_CLIENT_ID` в `src/core/sync.ts`). Другой можно указать в Настройках → Аккаунт Google.

Приложение запрашивает только `drive.appdata` — доступ к скрытой папке самого приложения, а не ко всему Drive.

### 2. AI и голос — Cloudflare Worker (≈10 минут)
1. Ключ Gemini: https://aistudio.google.com/apikey → «Create API key».
2. https://dash.cloudflare.com → **Workers & Pages** → **Create** → «Start with Hello World» → имя `lingva-ai` → Deploy.
3. «Edit code» → заменить весь код содержимым [`worker/worker.js`](worker/worker.js) → Deploy.
4. «Settings» → «Variables and Secrets»:
   - Secret `GEMINI_API_KEY` — ключ из шага 1;
   - Secret `APP_TOKEN` — любая длинная случайная строка;
   - Text `ALLOWED_ORIGINS` = `https://karinakaramel.github.io`.
5. В приложении: **Настройки → AI и голос** → адрес Worker (`https://lingva-ai.<ваш-аккаунт>.workers.dev`) и тот же `APP_TOKEN`.

Модели меняются переменными `MODEL_LITE` и `MODEL_SMART` (сейчас `gemini-3.1-flash-lite`: модель 2.5 Flash-Lite Google больше не выдаёт новым пользователям), `MODEL_TTS` (`gemini-3.1-flash-tts-preview`).

**Стоимость.** Большинство упражнений проверяется кодом, без AI. На бесплатном уровне Gemini обычно хватает личного использования (Google может использовать запросы бесплатного уровня для улучшения моделей). На платном при активных занятиях ≈ $2–4 в месяц (3.1 Flash-Lite: $0.25 / $1.50 за 1M токенов). Текущий расход виден в настройках.

### 3. Голос на iPhone
- Озвучка использует голоса iOS: Настройки → Универсальный доступ → Устный контент → Голоса — можно скачать улучшенные голоса для нужных языков.
- Бесплатное распознавание речи в Safari требует включённых Siri/Диктовки. Без них используется запись → Gemini.

## Публикация
Пуш в `main` → GitHub Actions собирает и публикует на GitHub Pages (Settings → Pages → Source: GitHub Actions).
