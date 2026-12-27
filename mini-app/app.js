const CONFIG = {
  BOT_TOKEN: '9105207648:AAFsfXjV0f7zkQJpNn4cXR3x9tmgrKPDoxM',
  DEFAULT_ADMIN_CHAT_ID: '',
  DEFAULT_ADMIN_PASSWORDS: ['юсуфбек', 'usufbek']
};

const STORAGE_KEYS = {
  BOOKINGS: 'club_bookings',
  ADMIN_CHAT_ID: 'club_admin_chat_id',
  ADMIN_CHAT_LABEL: 'club_admin_chat_label',
  ADMIN_PASSWORD: 'club_admin_password_v3'
};

function checkAdminPassword(entered) {
  const clean = entered.trim().toLowerCase();
  const customPass = localStorage.getItem(STORAGE_KEYS.ADMIN_PASSWORD);
  if (customPass) {
    return clean === customPass.toLowerCase();
  }
  return CONFIG.DEFAULT_ADMIN_PASSWORDS.includes(clean);
}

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
    desc: 'Аренда подготовленной светлой лошади и сопровождение коновода.'
  },
  {
    id: 'photo_dark',
    name: 'Фотосессия с тёмной лошадью (1 час)',
    price: 2700,
    perPerson: false,
    desc: 'Выезд на живописную лесную поляну в Марьиной Роще.'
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
let selectedLevel = 'Первый раз (новички)';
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

function getSelectedAddons() {
  const list = [];
  document.querySelectorAll('.js-addon:checked').forEach(el => {
    list.push({ name: el.dataset.name, price: Number(el.dataset.price || 0) });
  });
  return list;
}

function calculateTotal() {
  const base = selectedService.perPerson ? selectedService.price * guests : selectedService.price;
  const addonsSum = getSelectedAddons().reduce((sum, item) => sum + item.price, 0);
  return base + addonsSum;
}

function updateTotal() {
  document.getElementById('totalPrice').textContent = `${calculateTotal().toLocaleString('ru-RU')} ₽`;
}

document.querySelectorAll('#levelChips .chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#levelChips .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    selectedLevel = chip.dataset.val;
  });
});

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
  if (!CONFIG.BOT_TOKEN || !chatId) return;
  const apiUrl = 'https://' + 'api.telegram.org' + `/bot${CONFIG.BOT_TOKEN}/sendMessage`;
  await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' })
  });
}

async function sendBooking() {
  const btn = document.getElementById('submitBtn');
  const total = calculateTotal();
  const user = getTgUser();
  const addons = getSelectedAddons();
  const addonsText = addons.length ? addons.map(a => a.name).join(', ') : 'Без доп. опций';

  const record = {
    id: Date.now(),
    service: selectedService.name,
    guests,
    level: selectedLevel,
    date: dateInput.value || 'Не указана',
    time: selectedTime,
    addons: addonsText,
    phone: document.getElementById('clientPhone').value.trim() || 'Не указан',
    comment: document.getElementById('clientComment').value.trim() || 'Без комментариев',
    total,
    userName: user.name,
    userContact: user.username,
    status: 'Новая'
  };

  const existing = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKINGS) || '[]');
  existing.unshift(record);
  localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(existing));

  const adminChatId = localStorage.getItem(STORAGE_KEYS.ADMIN_CHAT_ID) || CONFIG.DEFAULT_ADMIN_CHAT_ID;
  const msg =
    `🐎 <b>Новая заявка на прогулку!</b>\n\n` +
    `• <b>Программа:</b> ${record.service}\n` +
    `• <b>Участников:</b> ${record.guests} чел. (${record.level})\n` +
    `• <b>Дата:</b> ${record.date}\n` +
    `• <b>Время:</b> ${record.time}\n` +
    `• <b>Опции:</b> ${record.addons}\n` +
    `• <b>Итого:</b> ~${record.total.toLocaleString('ru-RU')} ₽\n\n` +
    `👤 <b>Клиент:</b> ${record.userName} (${record.userContact})\n` +
    `📞 <b>Телефон:</b> ${record.phone}\n` +
    `💬 <b>Комментарий:</b> ${record.comment}`;

  btn.disabled = true;
  btn.textContent = 'Отправляем...';

  try {
    await sendTelegramMessage(adminChatId, msg);
    if (tg?.showAlert) {
      tg.showAlert('Заявка отправлена! Инструктор скоро напишет вам для подтверждения.');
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

let secretTapCount = 0;
let secretTapTimer = null;

const headerEl = document.getElementById('secretHeaderTrigger');
if (headerEl) {
  headerEl.style.touchAction = 'manipulation';
  headerEl.addEventListener('click', (e) => {
    e.preventDefault();
    secretTapCount++;
    clearTimeout(secretTapTimer);
    secretTapTimer = setTimeout(() => { secretTapCount = 0; }, 2500);
    if (secretTapCount >= 5) {
      secretTapCount = 0;
      const modal = document.getElementById('secretModal');
      const input = document.getElementById('adminCodeInput');
      if (modal && input) {
        modal.classList.remove('hidden');
        setTimeout(() => input.focus(), 100);
      }
    }
  });
}

function closeSecretModal() {
  document.getElementById('secretModal').classList.add('hidden');
  document.getElementById('adminCodeInput').value = '';
}

function verifyAdminCode() {
  const input = document.getElementById('adminCodeInput');
  if (checkAdminPassword(input.value)) {
    closeSecretModal();
    document.getElementById('clientView').classList.add('hidden');
    document.getElementById('adminView').classList.remove('hidden');
    updateAdminChatStatus();
    renderAdminBookings();
  } else {
    alert('Неверный пароль доступа');
  }
}

function closeAdmin() {
  document.getElementById('adminView').classList.add('hidden');
  document.getElementById('changePassBox').classList.add('hidden');
  document.getElementById('clientView').classList.remove('hidden');
}

function updateAdminChatStatus() {
  const savedId = localStorage.getItem(STORAGE_KEYS.ADMIN_CHAT_ID) || CONFIG.DEFAULT_ADMIN_CHAT_ID;
  const savedLabel = localStorage.getItem(STORAGE_KEYS.ADMIN_CHAT_LABEL) || '';
  const statusEl = document.getElementById('adminChatStatus');
  const unbindBtn = document.getElementById('unbindChatBtn');

  if (savedId) {
    const labelPart = savedLabel ? ` (${savedLabel})` : '';
    statusEl.innerHTML = `✅ Привязан чат: <b>${savedId}${labelPart}</b>`;
    unbindBtn.classList.remove('hidden');
  } else {
    statusEl.innerHTML = `⚠️ Чат не привязан. Нажмите кнопку привязки ниже, чтобы получать заявки.`;
    unbindBtn.classList.add('hidden');
  }
}

async function bindCurrentAdminChat() {
  const user = getTgUser();
  if (!user.id) {
    alert('Откройте приложение внутри Telegram, чтобы определить ваш аккаунт.');
    return;
  }
  localStorage.setItem(STORAGE_KEYS.ADMIN_CHAT_ID, String(user.id));
  localStorage.setItem(STORAGE_KEYS.ADMIN_CHAT_LABEL, user.username || user.name);
  updateAdminChatStatus();
  await sendTelegramMessage(user.id, '✅ <b>Админ-чат привязан!</b>\nВсе новые заявки из Mini App теперь будут приходить сюда.');
  alert(`Готово! Аккаунт ${user.username || user.id} привязан для получения заявок.`);
}

async function unbindAdminChat() {
  const savedId = localStorage.getItem(STORAGE_KEYS.ADMIN_CHAT_ID);
  if (!savedId) return;

  if (!confirm('Отвязать этот Telegram-аккаунт от получения заявок?')) return;

  try {
    await sendTelegramMessage(savedId, '🚫 <b>Уведомления отключены.</b>\nЭтот чат отвязан от приёма заявок из Mini App.');
  } catch (e) {}

  localStorage.removeItem(STORAGE_KEYS.ADMIN_CHAT_ID);
  localStorage.removeItem(STORAGE_KEYS.ADMIN_CHAT_LABEL);
  updateAdminChatStatus();
  alert('Юзернейм и чат успешно отвязаны от получения заявок.');
}

function toggleChangePassBox() {
  const box = document.getElementById('changePassBox');
  box.classList.toggle('hidden');
  document.getElementById('oldPassInput').value = '';
  document.getElementById('newPassInput').value = '';
  document.getElementById('confirmPassInput').value = '';
}

function saveNewAdminPassword() {
  const oldPass = document.getElementById('oldPassInput').value;
  const newPass = document.getElementById('newPassInput').value.trim().toLowerCase();
  const confirmPass = document.getElementById('confirmPassInput').value.trim().toLowerCase();

  if (!checkAdminPassword(oldPass)) {
    alert('Ошибка: текущий пароль введён неверно.');
    return;
  }
  if (newPass.length < 4) {
    alert('Новый пароль должен содержать минимум 4 символа.');
    return;
  }
  if (newPass !== confirmPass) {
    alert('Ошибка: новый пароль и подтверждение не совпадают.');
    return;
  }

  localStorage.setItem(STORAGE_KEYS.ADMIN_PASSWORD, newPass);
  toggleChangePassBox();
  alert('✅ Пароль администратора успешно изменён!');
}

function renderAdminBookings() {
  const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKINGS) || '[]');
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
      <div class="sub-muted">✨ ${item.addons} • 💬 ${item.comment}</div>
      <div class="admin-actions">
        <button onclick="setBookingStatus(${item.id}, 'Подтверждена')">✅ Подтвердить</button>
        <button onclick="setBookingStatus(${item.id}, 'Отменена')">❌ Отменить</button>
      </div>
    </div>
  `).join('');
}

function setBookingStatus(id, status) {
  const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKINGS) || '[]');
  const item = list.find(b => b.id === id);
  if (item) {
    item.status = status;
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(list));
    renderAdminBookings();
  }
}

function clearBookings() {
  if (confirm('Очистить журнал заявок?')) {
    localStorage.removeItem(STORAGE_KEYS.BOOKINGS);
    renderAdminBookings();
  }
}

(function initNightAnimation() {
  const canvas = document.getElementById('nightScene');
  const ctx = canvas.getContext('2d');
  let W, H;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  const stars = Array.from({ length: 55 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.55,
    r: Math.random() * 1.5 + 0.4,
    phase: Math.random() * Math.PI * 2
  }));

  const fireflies = Array.from({ length: 18 }, () => ({
    x: Math.random() * 800,
    y: Math.random() * 600,
    vx: -0.4 - Math.random() * 0.6,
    vy: (Math.random() - 0.5) * 0.4,
    phase: Math.random() * Math.PI * 2
  }));

  let tick = 0;
  let passingRiderX = -150;
  let passingTimer = 0;

  function drawHorseRider(x, y, scale, gallopPhase, dir = 1, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * dir, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#040806';

    const bounce = Math.sin(gallopPhase) * 3;
    ctx.translate(0, bounce);

    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 12, -0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(18, -4);
    ctx.lineTo(34, -24 + Math.cos(gallopPhase) * 2);
    ctx.lineTo(43, -17 + Math.cos(gallopPhase) * 2);
    ctx.lineTo(25, 4);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.quadraticCurveTo(-40, 2 + Math.sin(gallopPhase) * 4, -36, 20);
    ctx.lineTo(-28, 17);
    ctx.closePath();
    ctx.fill();

    const legs = [
      { ox: -16, phase: 0 },
      { ox: -10, phase: 1.2 },
      { ox: 12, phase: 2.5 },
      { ox: 18, phase: 3.7 }
    ];
    legs.forEach(leg => {
      const swing = Math.sin(gallopPhase + leg.phase) * 0.55;
      ctx.save();
      ctx.translate(leg.ox, 8);
      ctx.rotate(swing);
      ctx.fillRect(-2.5, 0, 5, 24);
      ctx.restore();
    });

    ctx.fillRect(-5, -26, 10, 18);
    ctx.beginPath();
    ctx.arc(1, -33, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function animate() {
    tick += 0.08;
    ctx.clearRect(0, 0, W, H);

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#04090c');
    sky.addColorStop(0.5, '#0b1b18');
    sky.addColorStop(1, '#060c09');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    stars.forEach(s => {
      const a = 0.3 + 0.5 * Math.sin(tick * 0.4 + s.phase);
      ctx.fillStyle = `rgba(255, 248, 225, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    const moonX = W * 0.78;
    const moonY = H * 0.16;
    const glow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 95);
    glow.addColorStop(0, 'rgba(248, 232, 180, 0.45)');
    glow.addColorStop(1, 'rgba(248, 232, 180, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 95, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fdf3d0';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0d211b';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 40; x += 40) {
      const y = H * 0.58 - Math.sin((x + tick * 4) * 0.004) * 45 - Math.cos((x + tick * 4) * 0.009) * 20;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#081611';
    const treeStep = 34;
    const treeOffset = (tick * 16) % treeStep;
    const baseForestY = H * 0.74;
    ctx.fillRect(0, baseForestY, W, H - baseForestY);

    for (let x = -treeStep; x < W + treeStep; x += treeStep) {
      const tx = x - treeOffset;
      const th = 36 + ((Math.floor((x + tick * 16) / treeStep) % 3) * 10);
      ctx.beginPath();
      ctx.moveTo(tx, baseForestY - th);
      ctx.lineTo(tx - 15, baseForestY + 4);
      ctx.lineTo(tx + 15, baseForestY + 4);
      ctx.closePath();
      ctx.fill();
    }

    const groundY = H * 0.84;
    ctx.fillStyle = '#040907';
    ctx.fillRect(0, groundY, W, H - groundY);

    drawHorseRider(W * 0.35, groundY - 22, 0.95, tick * 1.4, 1, 0.95);

    passingTimer++;
    if (passingTimer > 220) {
      passingRiderX = W + 80;
      passingTimer = 0;
    }
    if (passingRiderX > -100) {
      passingRiderX -= 2.4;
      drawHorseRider(passingRiderX, baseForestY - 12, 0.55, tick * 1.6, -1, 0.65);
    }

    fireflies.forEach(f => {
      f.x += f.vx;
      f.y += f.vy + Math.sin(tick + f.phase) * 0.3;
      if (f.x < -10) f.x = W + 10;
      if (f.y < H * 0.4 || f.y > H) f.y = H * 0.6 + Math.random() * (H * 0.3);
      const a = 0.25 + 0.65 * Math.sin(tick * 0.8 + f.phase);
      ctx.fillStyle = `rgba(243, 198, 122, ${a})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    requestAnimationFrame(animate);
  }

  animate();
})();

renderServices();

