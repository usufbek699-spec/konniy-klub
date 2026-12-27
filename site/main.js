const BOT_USERNAME = 'konnye_progulki_gelendzhik_bot';
const APP_SHORT_NAME = 'booking';

const TELEGRAM_MINI_APP_URL = `https://t.me/${BOT_USERNAME}/${APP_SHORT_NAME}`;

document.querySelectorAll('.js-tg-app').forEach(btn => {
  btn.href = TELEGRAM_MINI_APP_URL;
  btn.target = '_blank';
  btn.rel = 'noopener noreferrer';
});
