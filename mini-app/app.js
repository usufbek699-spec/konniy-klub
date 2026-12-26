const CONFIG = {
  BOT_TOKEN: '9105207648:AAFsfXjV0f7zkQJpNn4cXR3x9tmgrKPDoxM',
  DEFAULT_ADMIN_CHAT_ID: '',
  ADMIN_SECRET_CODE: 'HORSE2026'
};

const SERVICES = [
  {
    id: 'walk_1h',
    name: 'Прогулка по лесу и виноградникам (1 час)',
    price: 1500,
    perPerson: true,
    desc: 'Спокойный шаговый маршрут с инструктором. Подходит новичкам и детям.'
  },
  {
    id: 'walk_1_5h',
    name: 'Маршрут на смотровую Маркотхского хребта (1,5 часа)',
    price: 2200,
    perPerson: true,
    desc: 'Подъём на видовую точку с панорамой на Геленджикскую и Цемесскую бухты.'
  },
  {
    id: 'photo_white',
    name: 'Фотосессия со светлой лошадью (1 час)',
    price: 4000,
    perPerson: false,
    desc: 'Аренда подготовленной светлой лошади и сопровождение коновода на локации.'
  },
  {
    id: 'photo_dark',
    name: 'Фотосессия с тёмной лошадью (1 час)',
    price: 2700,
    perPerson: false,
    desc: 'Выезд на живописную поляну в Марьиной Роще. Можно со своим фотографом.'
  },
  {
    id: 'lesson',
    name: 'Индивидуальное обучение верховой езде',
    price: 2000,
    perPerson: true,
    desc: 'Занятие на плацу с тренером: посадка, управление, базовые аллюры.'
  }
];

const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

let selectedService = SERVICES[0];
let guests = 1;
let selectedTime = 'Утро (09:00 – 12:00)';

const dateInput = document.getElementById('bookingDate');
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
dateInput.value = tomorrow.toISOString().split('T')[0];

function renderServices() {
  const container = document.getElementById('servicesList');
  container.innerHTML = SERVICES.map(srv => `
    <div class="service-card ${srv.id === selectedService.id ? 'active' : ''}" onclick="selectService('${srv.id}')">
      <div class="service-top">
        <div class="service-name">${srv.name}</div>
        <div class="service-price">${srv.price.toLocaleString('ru-RU')} ₽${srv.perPerson ? '/чел' : ''}</div>
      </div>
      <div class="service-desc">${srv.desc}</div>
    </div>
  `).join('');
  updateTotal();
}

function selectService(id) {
  selectedService = SERVICES.find(s => s.id === id);
  renderServices();
}

function changeCount(delta) {
  guests = Math.max(1, Math.min(10, guests + delta));
  document.getElementById('guestsCount').textContent = guests;
  updateTotal();
}

function updateTotal() {
  const total = selectedService.perPerson ? selectedService.price * guests : selectedService.price;
  document.getElementById('totalPrice').textContent = `${total.toLocaleString('ru-RU')} ₽`;
}

document.querySelectorAll('#timeChips .chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#timeChips .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    selectedTime = chip.dataset.val;
  });
});

function getTgUser() {
  const user = tg?.initDataUnsafe?.user;
  if (!user) return { id: null, name: 'Гость из браузера', username: '' };
  return {
    id: user.id,
    name: [user.first_name, user.last_name].filter(Boolean).join(' '),
    username: user.username ? `@${user.username}` : `id:${user.id}`
  };
}

async function sendTelegramMessage(chatId, text) {
  if (!CONFIG.BOT_TOKEN || CONFIG.BOT_TOKEN === 'ВСТАВЬТЕ_СЮДА_ТОКЕН_ОТ_BOTFATHER' || !chatId) return;
  await fetch(`https://telegram.org{CONFIG.BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' })
  });
}

async function sendBooking() {
  const btn = document.getElementById('submitBtn');
  const total = selectedService.perPerson ? selectedService.price * guests : selectedService.price;
  const user = getTgUser();

  const record = {
    id: Date.now(),
    service: selectedService.name,
    guests,
    date: dateInput.value || 'Не указана',
    time: selectedTime,
    transfer: document.getElementById('needTransfer').checked ? 'Да, нужен трансфер' : 'Нет, доберёмся сами',
    phone: document.getElementById('clientPhone').value.trim() || 'Не указан',
    comment: document.getElementById('clientComment').value.trim() || 'Без комментариев',
    total,
    userName: user.name,
    userContact: user.username,
    status: 'Новая'
  };

  const existing = JSON.parse(localStorage.getItem('club_bookings') || '[]');
  existing.unshift(record);
  localStorage.setItem('club_bookings', JSON.stringify(existing));

  const adminChatId = localStorage.getItem('club_admin_chat_id') || CONFIG.DEFAULT_ADMIN_CHAT_ID;
  const msg =
    `🐎 <b>Новая заявка на прогулку!</b>\n\n` +
    `• <b>Услуга:</b> ${record.service}\n` +
    `• <b>Участников:</b> ${record.guests} чел.\n` +
    `• <b>Дата:</b> ${record.date}\n` +
    `• <b>Время:</b> ${record.time}\n` +
    `• <b>Трансфер:</b> ${record.transfer}\n` +
    `• <b>Сумма:</b> ~${record.total.toLocaleString('ru-RU')} ₽\n\n` +
    `👤 <b>Клиент:</b> ${record.userName} (${record.userContact})\n` +
    `📞 <b>Телефон:</b> ${record.phone}\n` +
    `💬 <b>Комментарий:</b> ${record.comment}`;

  btn.disabled = true;
  btn.textContent = 'Отправляем...';

  try {
    await sendTelegramMessage(adminChatId, msg);
    if (tg?.showAlert) {
      tg.showAlert('Заявка отправлена! Инструктор свяжется с вами для подтверждения времени.');
    } else {
      alert('Заявка принята! Мы скоро свяжемся с вами.');
    }
  } catch (e) {
    alert('Заявка сохранена, но возникла ошибка сети при отправке в Telegram.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Записаться';
  }
}

function toggleAdminAuth() {
  document.getElementById('adminAuthBox').classList.toggle('hidden');
}

function verifyAdminCode() {
  const input = document.getElementById('adminCodeInput');
  if (input.value.trim() === CONFIG.ADMIN_SECRET_CODE) {
    input.value = '';
    document.getElementById('adminAuthBox').classList.add('hidden');
    document.getElementById('clientView').classList.add('hidden');
    document.getElementById('adminView').classList.remove('hidden');
    updateAdminChatStatus();
    renderAdminBookings();
  } else {
    alert('Неверный код доступа');
  }
}

function closeAdmin() {
  document.getElementById('adminView').classList.add('hidden');
  document.getElementById('clientView').classList.remove('hidden');
}

function updateAdminChatStatus() {
  const savedId = localStorage.getItem('club_admin_chat_id') || CONFIG.DEFAULT_ADMIN_CHAT_ID;
  document.getElementById('adminChatStatus').innerHTML = savedId
    ? `✅ Активный чат приёма заявок: <b>${savedId}</b>`
    : `⚠️ Чат ещё не привязан. Нажмите кнопку ниже, чтобы заявки приходили вам в этот чат.`;
}

async function bindCurrentAdminChat() {
  const user = getTgUser();
  if (!user.id) {
    alert('Откройте приложение внутри Telegram, чтобы определить ваш Chat ID.');
    return;
  }
  localStorage.setItem('club_admin_chat_id', String(user.id));
  updateAdminChatStatus();
  await sendTelegramMessage(user.id, '✅ <b>Админ-чат успешно привязан!</b>\nТеперь все заявки из Mini App будут приходить сюда.');
  alert(`Готово! Ваш ID (${user.id}) привязан.`);
}

function renderAdminBookings() {
  const list = JSON.parse(localStorage.getItem('club_bookings') || '[]');
  document.getElementById('bookingsCounter').textContent = list.length;
  const container = document.getElementById('adminBookingsList');

  if (!list.length) {
    container.innerHTML = `<div class="sub-muted" style="text-align:center; padding:20px 0;">Заявок пока нет.</div>`;
    return;
  }

  container.innerHTML = list.map(item => `
    <div class="booking-item">
      <div class="booking-item-head">
        <span>${item.date} • ${item.time}</span>
        <span class="status-pill ${item.status === 'Отменена' ? 'canceled' : ''}">${item.status}</span>
      </div>
      <div><b>${item.service}</b> (${item.guests} чел. — ${item.total.toLocaleString('ru-RU')} ₽)</div>
      <div class="top-gap-sm">👤 ${item.userName} (${item.userContact}) | 📞 ${item.phone}</div>
      <div class="sub-muted">🚗 ${item.transfer} • 💬 ${item.comment}</div>
      <div class="admin-actions">
        <button onclick="setBookingStatus(${item.id}, 'Подтверждена')">✅ Подтвердить</button>
        <button onclick="setBookingStatus(${item.id}, 'Отменена')">❌ Отменить</button>
      </div>
    </div>
  `).join('');
}

function setBookingStatus(id, status) {
  const list = JSON.parse(localStorage.getItem('club_bookings') || '[]');
  const item = list.find(b => b.id === id);
  if (item) {
    item.status = status;
    localStorage.setItem('club_bookings', JSON.stringify(list));
    renderAdminBookings();
  }
}

function clearBookings() {
  if (confirm('Очистить историю тестовых заявок?')) {
    localStorage.removeItem('club_bookings');
    renderAdminBookings();
  }
}

renderServices();
