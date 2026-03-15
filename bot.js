/**
 * Telegram бот для конвертации валют.
 * Пользователь выбирает валюту "из" и "в", вводит сумму и получает результат по текущему курсу.
 */

import "dotenv/config";
import TelegramBot from "node-telegram-bot-api";
import axios from "axios";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("Установи переменную окружения TELEGRAM_BOT_TOKEN");
  console.error("Получить токен: https://t.me/BotFather");
  process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });

// Популярные валюты
const CURRENCIES = {
  RUB: "Рубль",
  USD: "Доллар",
  EUR: "Евро",
  GBP: "Фунт",
  CNY: "Юань",
  JPY: "Иена",
  CHF: "Франк",
  KZT: "Тенге",
  TRY: "Лира",
};

// Состояния пользователей: { chatId: { step, fromCurrency, toCurrency } }
const userState = new Map();

async function getExchangeRates(base) {
  try {
    const { data } = await axios.get(
      `https://open.er-api.com/v6/latest/${base}`,
      { timeout: 10000 }
    );
    if (data?.result === "success") {
      return data.rates;
    }
    return null;
  } catch (err) {
    console.error("Ошибка получения курсов:", err.message);
    return null;
  }
}

function createCurrencyKeyboard(prefix, exclude = null) {
  const buttons = [];
  let row = [];
  for (const code of Object.keys(CURRENCIES)) {
    if (exclude && code === exclude) continue;
    row.push({ text: code, callback_data: `${prefix}:${code}` });
    if (row.length === 3) {
      buttons.push(row);
      row = [];
    }
  }
  if (row.length) buttons.push(row);
  return { inline_keyboard: buttons };
}

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  userState.delete(chatId);
  bot.sendMessage(
    chatId,
    "👋 Привет! Я бот для конвертации валют.\n\n" +
      "Используй /convert чтобы узнать курс и перевести сумму.\n" +
      "Выбери валюту «из», валюту «в» и введи сумму — получишь результат по текущему курсу.\n\n" +
      "/rates — курсы популярных валют к рублю"
  );
});

bot.onText(/\/convert/, async (msg) => {
  const chatId = msg.chat.id;
  userState.set(chatId, { step: "from" });
  await bot.sendMessage(chatId, "Выбери валюту, **из** которой конвертируешь:", {
    reply_markup: createCurrencyKeyboard("from"),
    parse_mode: "Markdown",
  });
});

bot.onText(/\/rates/, async (msg) => {
  const chatId = msg.chat.id;
  const rates = await getExchangeRates("RUB");
  if (!rates) {
    await bot.sendMessage(chatId, "Не удалось получить курсы. Попробуй позже.");
    return;
  }
  const lines = ["💱 **Курсы к рублю (1 валюта = X ₽)**\n"];
  for (const [code, name] of Object.entries(CURRENCIES)) {
    if (code === "RUB") continue;
    const rateToRub = 1 / rates[code];
    lines.push(`• 1 ${code} = ${rateToRub.toFixed(2)} ₽`);
  }
  lines.push("\n_Курсы обновляются раз в сутки_");
  lines.push("[Rates by Exchange Rate API](https://www.exchangerate-api.com)");
  await bot.sendMessage(chatId, lines.join("\n"), { parse_mode: "Markdown" });
});

bot.onText(/\/cancel/, (msg) => {
  const chatId = msg.chat.id;
  userState.delete(chatId);
  bot.sendMessage(
    chatId,
    "Конвертация отменена. Используй /convert для нового расчёта."
  );
});

bot.on("callback_query", async (query) => {
  const chatId = query.message.chat.id;
  const [prefix, currency] = query.data.split(":");
  const state = userState.get(chatId);

  await bot.answerCallbackQuery(query.id);

  if (prefix === "from" && state?.step === "from") {
    userState.set(chatId, {
      step: "to",
      fromCurrency: currency,
    });
    const exclude = currency;
    const keyboard = createCurrencyKeyboard("to", exclude);
    await bot.editMessageText(
      `✅ Из: **${currency}**\n\nТеперь выбери валюту, **в** которую конвертируешь:`,
      {
        chat_id: chatId,
        message_id: query.message.message_id,
        reply_markup: keyboard,
        parse_mode: "Markdown",
      }
    );
  } else if (prefix === "to" && state?.step === "to") {
    userState.set(chatId, {
      step: "amount",
      fromCurrency: state.fromCurrency,
      toCurrency: currency,
    });
    await bot.editMessageText(
      `✅ Из: **${state.fromCurrency}** → В: **${currency}**\n\nВведи целое число (например: 80):`,
      {
        chat_id: chatId,
        message_id: query.message.message_id,
        parse_mode: "Markdown",
      }
    );
  }
});

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text?.trim();
  const state = userState.get(chatId);

  if (!state || state.step !== "amount" || !text) return;
  if (text.startsWith("/")) return;

  const amountStr = text.replace(",", ".");
  const amount = parseFloat(amountStr);

  if (isNaN(amount) || amount <= 0 || !Number.isInteger(amount)) {
    await bot.sendMessage(chatId, "Введи целое положительное число (например: 80)");
    return;
  }

  const { fromCurrency, toCurrency } = state;
  userState.delete(chatId);

  const rates = await getExchangeRates(fromCurrency);
  if (!rates) {
    await bot.sendMessage(chatId, "Не удалось получить курсы валют. Попробуй позже.");
    return;
  }

  if (!rates[toCurrency]) {
    await bot.sendMessage(chatId, `Валюта ${toCurrency} не найдена.`);
    return;
  }

  const rate = rates[toCurrency];
  const result = amount * rate;

  await bot.sendMessage(
    chatId,
    `💱 **Результат конвертации**\n\n` +
      `📤 ${amount.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ${fromCurrency}\n` +
      `📥 ${result.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ${toCurrency}\n\n` +
      `Курс: 1 ${fromCurrency} = ${rate.toFixed(4)} ${toCurrency}\n\n` +
      `_Курсы обновляются раз в сутки_\n` +
      `[Rates by Exchange Rate API](https://www.exchangerate-api.com)`,
    { parse_mode: "Markdown" }
  );
});

console.log("Бот запущен...");
