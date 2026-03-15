# exchange-rate-TG

Telegram бот для конвертации валют на Node.js.

## Команды

- `/start` — приветствие
- `/convert` — конвертация валют (выбор из → в → ввод суммы)
- `/rates` — курсы популярных валют к рублю
- `/cancel` — отмена текущей конвертации

## Запуск 24/7 (деплой)

Чтобы бот работал всегда, его нужно разместить на сервере.

### Вариант 1: VPS (DigitalOcean, Timeweb, Selectel и т.д.)

1. Арендуй VPS (от ~200 ₽/мес).
2. Подключись по SSH и установи Node.js.
3. Залей проект, создай `.env` с токеном.
4. Установи PM2 и запусти бота:
   ```bash
   npm install -g pm2
   pm2 start bot.js --name exchange-bot
   pm2 save
   pm2 startup   # автозапуск при перезагрузке сервера
   ```

### Вариант 2: Railway (бесплатный tier)

1. Зарегистрируйся на [railway.app](https://railway.app).
2. New Project → Deploy from GitHub (подключи репозиторий).
3. В настройках проекта добавь переменную `TELEGRAM_BOT_TOKEN`.
4. Railway сам соберёт и запустит бота. Бот будет работать пока есть бесплатные кредиты (~$5/мес).

### Вариант 3: Render (бесплатный tier)

1. Зарегистрируйся на [render.com](https://render.com).
2. New → Web Service → подключи GitHub-репозиторий.
3. Build: `npm install`, Start: `npm start`.
4. В Environment добавь `TELEGRAM_BOT_TOKEN`.
5. Бесплатные сервисы «засыпают» после 15 мин неактивности — для бота лучше выбрать платный план ($7/мес) или использовать Railway.

### Вариант 4: Домашний ПК / Raspberry Pi

Запусти бота через PM2 — он будет работать, пока включён компьютер:

```bash
npm install -g pm2
pm2 start bot.js --name exchange-bot
pm2 save
pm2 startup   # автозапуск при включении ПК
```