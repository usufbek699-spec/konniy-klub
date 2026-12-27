import os
import threading
import requests
import telebot
from telebot import types
from flask import Flask

# ==========================================
# НАСТРОЙКИ ИЗ ПЕРЕМЕННЫХ ОКРУЖЕНИЯ RENDER
# ==========================================
BOT_TOKEN = os.environ.get("BOT_TOKEN", "9105207648:AAFsfXjV0f7zkQJpNn4cXR3x9tmgrKPDoxM")
AI_API_KEY = os.environ.get("AI_API_KEY", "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")

MINI_APP_URL = "https://" + "usufbek699-spec." + "github.io" + "/konniy-klub/"
MANAGER_URL = "https://" + "t.me" + "/usufbek"

bot = telebot.TeleBot(BOT_TOKEN, parse_mode="HTML")
app = Flask(__name__)

@app.route("/")
def health_check():
    return "Horse Club Bot is running 24/7!", 200

SYSTEM_PROMPT = """
Ты — вежливый, живой и дружелюбный ИИ-консультант конного клуба «Марьина Роща» (Краснодарский край, с. Марьина Роща, между Геленджиком и Кабардинкой).

ТВОЯ ГЛАВНАЯ ЗАДАЧА:
Отвечать ТОЛЬКО на вопросы, связанные с конным клубом «Марьина Роща», конными прогулками, лошадьми, маршрутами, ценами, одеждой для верховой езды, фотосессиями и трансфером.

СТРОГОЕ ПРАВИЛО ФИЛЬТРАЦИИ:
Если пользователь пишет на любую постороннюю тему (авиабилеты, погода в других городах, политика, программирование, рецепты, математика, общие разговоры не о клубе и т.д.) — НЕ отвечай на сам вопрос и не поддерживай постороннюю тему. Вежливо и коротко скажи, что ты помощник конного клуба «Марьина Роща» и можешь подсказать только по конным прогулкам, маршрутам, ценам и записи.

БАЗА ЗНАНИЙ О КЛУБЕ (используй эти точные данные):
1. Программы и цены:
   - Прогулка по лесу и виноградникам (1 час) — 1 500 ₽/чел (лёгкий шаговый маршрут, идеально для новичков и детей).
   - Маршрут на смотровую Маркотхского хребта (1,5 часа) — 2 200 ₽/чел (панорама на Геленджикскую и Цемесскую бухты).
   - Фотосессия со светлой лошадью (1 час) — 4 000 ₽.
   - Фотосессия с тёмной лошадью (1 час) — 2 700 ₽.
   - Индивидуальное обучение верховой езде (1 час) — 2 000 ₽/чел.
2. Дополнительные опции:
   - Трансфер из Геленджика и Кабардинки до конюшни и обратно — БЕСПЛАТНО (по предварительной записи).
   - Набор угощений для лошадей (морковь/яблоки) — 300 ₽.
   - Фото-сопровождение инструктором на телефон/камеру на смотровой — 500 ₽.
3. График работы:
   - Ежедневно с 09:00 до 20:00 (слоты: Утро 09:00–12:00, День 14:00–17:00, Закат 17:00–20:00).
   - С 12:00 до 14:00 у лошадей обязательный обед и отдых в тени.
4. Правила и подготовка:
   - Опыт не требуется: все лошади спокойные, перед выездом проводится инструктаж, группу сопровождает инструктор.
   - Детей берём (инструктор при необходимости ведёт лошадь в поводу).
   - Ограничение по весу всадника: до 100–110 кг.
   - Форма одежды: закрытая удобная обувь на плоской подошве (кроссовки/ботинки, без каблуков и шлёпанцев) и длинные брюки/джинсы.
5. Контакты и запись:
   - Записаться можно через кнопку «Выбрать маршрут и записаться» под сообщением или написать инструктору @usufbek / позвонить +7 (918) 636-95-01.

Отвечай на русском языке, кратко, по делу, без markdown-звёздочек и HTML-тегов.
"""

def ask_real_ai(user_text: str) -> str:
    key = AI_API_KEY.strip()
    if not key or "ВСТАВЬ_СЮДА" in key:
        return "⚠️ Не указан API-ключ в настройках сервера."

    try:
        url = "https://" + "api." + "groq.com" + "/openai/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json"
        }
        payload = {
            "model": "openai/gpt-oss-120b",
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_text}
            ],
            "temperature": 0.4,
            "max_tokens": 450
        }
        resp = requests.post(url, headers=headers, json=payload, timeout=20)
        data = resp.json()
        if "choices" in data:
            return data["choices"][0]["message"]["content"]
        err_msg = data.get("error", {}).get("message", str(data))
        return f"⚠️ Ошибка ИИ: {err_msg}"
    except Exception as e:
        return f"⚠️ Ошибка соединения: {e}"

def get_inline_keyboard():
    markup = types.InlineKeyboardMarkup(row_width=1)
    btn_app = types.InlineKeyboardButton(
        text="🐎 Выбрать маршрут и записаться",
        web_app=types.WebAppInfo(url=MINI_APP_URL)
    )
    btn_prices = types.InlineKeyboardButton(
        text="📋 Маршруты и цены",
        callback_data="show_prices"
    )
    btn_route = types.InlineKeyboardButton(
        text="📍 Как добраться и трансфер",
        callback_data="show_location"
    )
    btn_manager = types.InlineKeyboardButton(
        text="💬 Написать инструктору",
        url=MANAGER_URL
    )
    markup.add(btn_app, btn_prices, btn_route, btn_manager)
    return markup

@bot.message_handler(commands=["start"])
def send_welcome(message):
    user = message.from_user
    first_name = user.first_name or "путник"
    welcome_text = (
        f"🌙 <b>Приветствую, {first_name}!</b>\n\n"
        f"Добро пожаловать в конный клуб <b>«Марьина Роща»</b> (Геленджик / Кабардинка).\n\n"
        f"🤖 <i>Задайте мне любой вопрос о наших конных прогулках, ценах, лошадях или трансфере — я с радостью помогу!</i>"
    )
    bot.send_message(message.chat.id, welcome_text, reply_markup=get_inline_keyboard())

@bot.callback_query_handler(func=lambda call: True)
def handle_callbacks(call):
    try:
        if call.data == "show_prices":
            text = (
                "📋 <b>Программы и стоимость:</b>\n\n"
                "1️⃣ <b>Лес и виноградники (1 час)</b> — <b>1 500 ₽/чел</b>\n"
                "2️⃣ <b>Смотровая Маркотхского хребта (1,5 часа)</b> — <b>2 200 ₽/чел</b>\n"
                "3️⃣ <b>Фотосессия со светлой лошадью (1 час)</b> — <b>4 000 ₽</b>\n"
                "4️⃣ <b>Фотосессия с тёмной лошадью (1 час)</b> — <b>2 700 ₽</b>\n"
                "5️⃣ <b>Индивидуальное обучение (1 час)</b> — <b>2 000 ₽/чел</b>\n\n"
                "👇 <i>Оформить запись можно в приложении:</i>"
            )
            bot.send_message(call.message.chat.id, text, reply_markup=get_inline_keyboard())

        elif call.data == "show_location":
            text = (
                "📍 <b>Где мы находимся и трансфер:</b>\n\n"
                "• <b>Адрес:</b> с. Марьина Роща (между Геленджиком и Кабардинкой).\n"
                "• <b>Трансфер:</b> бесплатно заберём из Геленджика / Кабардинки по предварительной записи.\n"
                "• <b>График:</b> ежедневно с 09:00 до 20:00 (с 12:00 до 14:00 обед у лошадей).\n"
                "• <b>Телефон:</b> +7 (918) 636-95-01"
            )
            bot.send_message(call.message.chat.id, text, reply_markup=get_inline_keyboard())
    finally:
        bot.answer_callback_query(call.id)

@bot.message_handler(func=lambda message: True, content_types=["text"])
def handle_ai_chat(message):
    bot.send_chat_action(message.chat.id, "typing")
    reply_text = ask_real_ai(message.text)
    bot.send_message(
        message.chat.id,
        reply_text,
        parse_mode=None,
        reply_markup=get_inline_keyboard()
    )

def run_bot():
    bot.remove_webhook()
    bot.infinity_polling(skip_pending=True)

if __name__ == "__main__":
    threading.Thread(target=run_bot, daemon=True).start()
    port = int(os.environ.get("PORT", 10000))
    app.run(host="0.0.0.0", port=port)
