require("dotenv").config();
const { Bot } = require("grammy");

let bot;

function startBot() {
  if (!process.env.BOT_TOKEN) {
    console.warn("BOT_TOKEN not set — Telegram bot will not be started");
    return null;
  }

  bot = new Bot(process.env.BOT_TOKEN);

  // Команда /start
  bot.command("start", async (ctx) => {
    await ctx.reply("Привет! Нажмите кнопку, чтобы открыть Склад", {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "Открыть Склад",
              web_app: { url: process.env.WEBAPP_URL },
            },
          ],
        ],
      },
    });
  });

  bot.start({
    onStart: ({ username }) =>
      console.log(`🤖 Бот @${username} запущен (polling)`),
  });

  return bot;
}

async function stopBot() {
  if (bot) {
    try {
      await bot.stop();
      console.log("🤖 Бот остановлен");
    } catch (err) {
      console.warn("Не удалось корректно остановить бота:", err);
    }
    bot = null;
  }
}

module.exports = { startBot, stopBot };
