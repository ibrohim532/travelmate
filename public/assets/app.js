// Barcha sahifalar uchun umumiy: header, API, yordamchi funksiyalar.
export const $ = (selector, root = document) => root.querySelector(selector);

/** XSS'dan himoyalangan element yaratish: matnlar har doim textContent bo'lib qo'shiladi. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && !key.startsWith('aria')) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export async function api(url, method = 'GET', body) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.issues?.[0]?.message ?? data?.message ?? 'Server bilan aloqa yo‘q';
    const error = new Error(
      response.status === 429 ? 'Juda ko‘p urinish. Bir daqiqadan keyin qayta urinib ko‘ring.' : [message].flat()[0],
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

export function toast(text, isError = false) {
  $('.toast')?.remove();
  const node = el('div', { className: `toast${isError ? ' error' : ''}`, role: 'status' }, text);
  document.body.append(node);
  setTimeout(() => node.remove(), 3800);
}

export const money = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so‘m`;
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const dateText = (iso) => `${Number(iso.slice(8, 10))}-${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

export const avatar = (user) =>
  user.avatar
    ? el('img', { className: 'avatar', src: user.avatar, alt: '', referrerPolicy: 'no-referrer' })
    : el('span', { className: 'avatar', 'aria-hidden': 'true' }, user.name[0].toUpperCase());

export const loginUrl = () => `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;

const PAGES = [
  ['/', 'Bosh sahifa'],
  ['/flights.html', 'Reyslar'],
  ['/travelers.html', 'Hamrohlar'],
  ['/chat.html', 'Chat'],
  ['/profile.html', 'Kabinet'],
];

/** Header'ni chizadi va joriy foydalanuvchini qaytaradi. */
export async function setup({ requireAuth = false } = {}) {
  const session = await api('/auth/me').catch(() => ({ user: null, googleEnabled: false }));
  if (requireAuth && !session.user) {
    location.replace(loginUrl());
    return new Promise(() => {});
  }
  const here = location.pathname === '/index.html' ? '/' : location.pathname;
  const account = session.user
    ? [
        el('a', { href: '/profile.html', 'aria-label': 'Kabinet' }, avatar(session.user)),
        el('button', {
          className: 'btn ghost small',
          onclick: async () => {
            await api('/auth/logout', 'POST');
            location.href = '/';
          },
        }, 'Chiqish'),
      ]
    : [el('a', { className: 'btn small', href: '/login.html' }, 'Kirish')];

  document.body.prepend(
    el('header', { className: 'top' },
      el('div', { className: 'wrap' },
        el('a', { className: 'logo', href: '/' }, '✈ TravelMate'),
        el('nav', {}, PAGES.map(([href, title]) => el('a', { href, 'aria-current': href === here ? 'page' : undefined }, title))),
        el('div', { className: 'account' }, account),
      ),
    ),
  );
  document.body.append(el('footer', {}, el('div', { className: 'wrap' }, '© 2026 TravelMate. Demo loyiha: reyslar va narxlar haqiqiy emas, to‘lov olinmaydi.')));
  navigator.serviceWorker?.register('/sw.js').catch(() => {});
  return session;
}
