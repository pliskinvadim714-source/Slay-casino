import { createClient } from '@supabase/supabase-js';
import './style.css';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured = Boolean(SUPABASE_URL && SUPABASE_KEY &&
  !SUPABASE_URL.includes('YOUR-PROJECT') &&
  !SUPABASE_KEY.includes('YOUR_SUPABASE'));

const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const app = document.querySelector('#app');

const games = [
  { id: 'slots', icon: '🎰', ru: 'Слоты', en: 'Slots', desc: 'Демо-вращение без ставок.' },
  { id: 'roulette', icon: '🎡', ru: 'Рулетка', en: 'Roulette', desc: 'Случайный результат для развлечения.' },
  { id: 'blackjack', icon: '🃏', ru: 'Блэкджек', en: 'Blackjack', desc: 'Карточная мини-игра в деморежиме.' },
  { id: 'poker', icon: '♠️', ru: 'Покер', en: 'Poker', desc: 'Демо-режим с виртуальными картами.' }
];

let lang = 'ru';
let session = null;
let profile = null;
let selectedGame = null;
let gameEnabled = true;

const t = (ru, en) => lang === 'ru' ? ru : en;
const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[c]));

function header() {
  return `<header><a class="brand" href="#" data-action="home"><span>♛</span> SLAY</a>
    <nav>
      <button class="ghost" data-action="lang">${lang.toUpperCase()}</button>
      ${session
        ? `<button class="ghost" data-action="profile">${t('Профиль','Profile')}</button>
           ${profile?.role === 'owner' ? `<button class="gold-btn" data-action="admin">OWNER</button>` : ''}
           <button class="primary small" data-action="logout">${t('Выйти','Sign out')}</button>`
        : `<button class="primary small" data-action="auth">${t('Войти','Sign in')}</button>`}
    </nav></header>`;
}

function render() {
  document.documentElement.lang = lang;
  app.innerHTML = `${header()}<main>
    <section class="hero">
      <div class="crown">♛</div>
      <p class="eyebrow">PREMIUM GAMING CLUB · DEMO</p>
      <h1>SLAY <span>CASINO</span></h1>
      <p class="muted">${t('Твоя игра. Только виртуальные токены.','Your game. Virtual tokens only.')}</p>
      <div class="hero-actions">
        <button class="primary" data-action="games">${t('Смотреть игры','Explore games')}</button>
        ${!session ? `<button class="outline" data-action="auth">${t('Создать аккаунт','Create account')}</button>` : ''}
      </div>
    </section>

    ${!configured ? `<section class="notice"><b>${t('Настройка подключения','Connection setup')}</b>
      <p>${t('Сайт запущен в режиме предварительного просмотра. Чтобы включить регистрацию и аккаунты онлайн, настрой Supabase по инструкции в README.','The site is in preview mode. Configure Supabase using README to enable online accounts.')}</p></section>` : ''}

    <section class="balance-card">
      <div><span class="eyebrow">${t('ВИРТУАЛЬНЫЙ БАЛАНС','VIRTUAL BALANCE')}</span>
      <strong>${profile ? Number(profile.demo_tokens).toLocaleString() : '10 000'} <small>SL</small></strong>
      <p class="muted">${t('Slay Tokens · без денежной стоимости','Slay Tokens · no cash value')}</p></div>
      <span class="token">SL</span>
    </section>

    <section id="games"><div class="section-heading"><div><p class="eyebrow">SLAY COLLECTION</p>
      <h2>${t('Выбери игру','Choose a game')}</h2></div><span class="pill">4 ${t('игры','GAMES')}</span></div>
      <div class="games-grid">${games.map(g => `<article class="game-card">
        <div class="game-icon">${g.icon}</div><h3>${t(g.ru,g.en)}</h3>
        <p>${t(g.desc, g.desc)}</p>
        <button class="outline full" data-game="${g.id}" ${gameEnabled ? '' : 'disabled'}>${t('Открыть демо','Open demo')}</button>
      </article>`).join('')}</div>
    </section>

    <section id="game-panel" class="game-panel hidden"></section>
    <section id="auth-panel" class="auth-panel hidden"></section>
    <section id="profile-panel" class="auth-panel hidden"></section>
    <section id="admin-panel" class="auth-panel hidden"></section>
  </main><footer>SLAY CASINO © 2026 · DEMO ONLY · NO REAL-MONEY GAMBLING</footer>`;
}

function showMessage(el, msg, error=false) {
  const box = el.querySelector('.message');
  if (box) { box.textContent = msg; box.className = `message ${error?'error':''}`; }
}

function showAuth(mode='login') {
  const panel = document.querySelector('#auth-panel');
  document.querySelectorAll('.game-panel,.profile-panel,.admin-panel').forEach(x=>x.classList.add('hidden'));
  panel.classList.remove('hidden');
  panel.innerHTML = `<p class="eyebrow">SLAY ACCOUNT</p><h2>${mode==='signup'?t('Создать аккаунт','Create account'):t('Войти','Sign in')}</h2>
    <form id="auth-form"><label>Email<input name="email" type="email" required autocomplete="email"></label>
    <label>${t('Пароль','Password')}<input name="password" type="password" minlength="8" required autocomplete="${mode==='signup'?'new-password':'current-password'}"></label>
    <button class="primary full" type="submit">${mode==='signup'?t('Зарегистрироваться','Register'):t('Войти','Sign in')}</button></form>
    <p class="message"></p><button class="text-btn" id="switch-auth">${mode==='signup'?t('Уже есть аккаунт? Войти','Already registered? Sign in'):t('Нет аккаунта? Создать','No account? Create one')}</button>`;
  document.querySelector('#switch-auth').onclick = () => showAuth(mode==='signup'?'login':'signup');
  document.querySelector('#auth-form').onsubmit = async e => {
    e.preventDefault();
    if (!supabase) return showMessage(panel,t('Сначала настрой Supabase по README.','Configure Supabase first using README.'),true);
    const data = new FormData(e.currentTarget);
    const email = data.get('email').trim();
    const password = data.get('password');
    const result = mode==='signup'
      ? await supabase.auth.signUp({email,password})
      : await supabase.auth.signInWithPassword({email,password});
    if (result.error) return showMessage(panel,result.error.message,true);
    if (mode==='signup' && !result.data.session) {
      showMessage(panel,t('Проверь почту и подтверди регистрацию.','Check your email to confirm registration.'));
    } else {
      await refreshSession();
      render();
    }
  };
  panel.scrollIntoView({behavior:'smooth'});
}

async function refreshSession() {
  if (!supabase) return;
  const {data} = await supabase.auth.getSession();
  session = data.session;
  profile = null;
  if (session) {
    const {data: p, error} = await supabase.from('profiles')
      .select('id,email,role,demo_tokens').eq('id',session.user.id).single();
    if (!error) profile = p;
  }
}

function showProfile() {
  const p = document.querySelector('#profile-panel');
  document.querySelectorAll('.game-panel,.auth-panel').forEach(x=>x.classList.add('hidden'));
  p.classList.remove('hidden');
  p.innerHTML = `<p class="eyebrow">MY ACCOUNT</p><h2>${t('Профиль','Profile')}</h2>
    <p>${t('Email','Email')}: ${esc(session.user.email)}</p>
    <p>${t('Роль','Role')}: <b>${profile?.role==='owner'?'OWNER':'USER'}</b></p>
    <p>${t('Виртуальный баланс','Virtual balance')}: <b>${Number(profile?.demo_tokens ?? 10000).toLocaleString()} SL</b></p>`;
  p.scrollIntoView({behavior:'smooth'});
}

async function showAdmin() {
  if (profile?.role !== 'owner') return alert(t('Нет доступа.','Access denied.'));
  const p = document.querySelector('#admin-panel');
  document.querySelectorAll('.game-panel,.auth-panel').forEach(x=>x.classList.add('hidden'));
  p.classList.remove('hidden');
  p.innerHTML = `<p class="eyebrow">PRIVATE CONTROL ROOM</p><h2>♛ SLAY OWNER</h2>
    <p class="muted">${t('Доступ только для владельца.','Owner-only access.')}</p>
    <div class="admin-stat"><span>${t('Твой аккаунт','Your account')}</span><b>${esc(session.user.email)}</b></div>
    <div class="admin-stat"><span>${t('Роль','Role')}</span><b>OWNER</b></div>
    <div class="admin-stat"><span>${t('Виртуальные токены','Virtual tokens')}</span><b>${Number(profile.demo_tokens).toLocaleString()} SL</b></div>
    <p class="muted">${t('Управление пользователями и настройками можно добавить после подключения базы данных и серверных политик.','User and settings management can be added after database and server policies are configured.')}</p>`;
  p.scrollIntoView({behavior:'smooth'});
}

function openGame(id) {
  if (!gameEnabled) return;
  selectedGame = games.find(g=>g.id===id);
  const p = document.querySelector('#game-panel');
  document.querySelectorAll('.auth-panel').forEach(x=>x.classList.add('hidden'));
  p.classList.remove('hidden');
  p.innerHTML = `<p class="eyebrow">SLAY DEMO GAME</p><h2>${selectedGame.icon} ${t(selectedGame.ru,selectedGame.en)}</h2>
    <p class="muted">${t('Демонстрация случайных результатов. Здесь нет ставок и выигрышей.','Random-result demo. No wagers or prizes.')}</p>
    <div class="game-result" id="game-result">♛</div>
    <button class="primary" id="demo-play">${t('Сгенерировать результат','Generate result')}</button>`;
  document.querySelector('#demo-play').onclick = () => {
    const symbols = ['♛','♦','♠','♥','♣','⭐','💎','🎉'];
    document.querySelector('#game-result').textContent = symbols[Math.floor(Math.random()*symbols.length)];
  };
  p.scrollIntoView({behavior:'smooth'});
}

app.addEventListener('click', async e => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  const game = e.target.closest('[data-game]')?.dataset.game;
  if (game) return openGame(game);
  if (!action) return;
  if (action==='home') { render(); return; }
  if (action==='lang') { lang=lang==='ru'?'en':'ru'; render(); return; }
  if (action==='auth') return showAuth('login');
  if (action==='games') { document.querySelector('#games').scrollIntoView({behavior:'smooth'}); return; }
  if (action==='profile') return showProfile();
  if (action==='admin') return showAdmin();
  if (action==='logout') {
    if (supabase) await supabase.auth.signOut();
    session=null; profile=null; render();
  }
});

async function start() {
  if (supabase) {
    await refreshSession();
    supabase.auth.onAuthStateChange(async () => {
      await refreshSession();
      render();
    });
  }
  render();
}
start();