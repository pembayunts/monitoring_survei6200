// ============================================================
// shared/js/layout.js
// Kerangka halaman dashboard (dipakai SKLNPT dan SKSPPI).
//
// Cara kerja:
//  1. Membaca <body data-dashboard="sklnpt" data-page="sampel">.
//  2. Membuat sidebar, header, dan tombol kembali dari
//     <dashboard>/js/navigation.js (daftar menu asli aplikasi).
//  3. Memuat modul menu <dashboard>/js/<page>.js dan memanggil init().
//
// Setiap menu punya file JS sendiri, jadi perbaikan satu menu
// tidak mengganggu menu lain.
// ============================================================
import { escapeHtml } from './helpers.js';
import { icon } from './icons.js';
import { SHARED_BRAND } from './brand.js';

const body = document.body;
const dashKey = body.dataset.dashboard;
const pageKey = body.dataset.page;

// Membuat sidebar + header di dalam #app.
function renderShell(dash, activeKey) {
  const groups = dash.menuGroups.map((g) => `
    <div class="nav-label">${escapeHtml(g.label)}</div>
    ${g.items.map((key) => {
      const m = dash.menus[key];
      const active = key === activeKey ? ' active' : '';
      return `<a class="nav-item${active}" href="/${dash.key}/pages/${key}.html"${active ? ' aria-current="page"' : ''}>
        ${icon(m.icon)}<span>${escapeHtml(m.label)}</span></a>`;
    }).join('')}`).join('');

  const current = dash.menus[activeKey];
  document.getElementById('app').innerHTML = `
    <div class="app">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-brand">
          <div class="brand-title">${escapeHtml(dash.title)}</div>
          <div class="brand-sub">${escapeHtml(dash.subtitle)}</div>
        </div>
        <nav class="nav">${groups}</nav>
        <div class="sidebar-footer">${escapeHtml(SHARED_BRAND.copyright)}</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button type="button" class="menu-toggle" id="menuToggle" aria-label="Buka menu">${icon('menu')}</button>
          <div class="crumb">${escapeHtml(dash.short)} &nbsp;›&nbsp; <strong>${escapeHtml(current ? current.label : '')}</strong></div>
          <div class="spacer"></div>
          <a class="btn btn-outline btn-sm" href="/">${icon('home', 16)} Beranda</a>
        </header>
        <main class="content" id="content">
          <div class="loading"><span class="spinner"></span> Memuat halaman…</div>
        </main>
      </div>
    </div>`;

  // Sidebar untuk layar kecil (tablet/HP)
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('menuToggle');
  let backdrop = null;
  const setOpen = (open) => {
    sidebar.classList.toggle('open', open);
    if (open && !backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'backdrop-mobile';
      backdrop.addEventListener('click', () => setOpen(false));
      document.body.appendChild(backdrop);
    } else if (!open && backdrop) {
      backdrop.remove();
      backdrop = null;
    }
  };
  toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('open')));
  sidebar.querySelectorAll('.nav-item').forEach((a) => a.addEventListener('click', () => setOpen(false)));
}

async function boot() {
  if (!dashKey || !pageKey) return; // halaman landing punya skripnya sendiri

  const dashModule = await import(`/${dashKey}/js/navigation.js`);
  const dash = dashModule.DASHBOARD;
  renderShell(dash, pageKey);
  document.title = `${dash.menus[pageKey]?.label || ''} — ${dash.title}`;

  const content = document.getElementById('content');
  try {
    const pageModule = await import(`/${dashKey}/js/${pageKey}.js`);
    await pageModule.init({ dashboard: dashKey, page: pageKey, content, dash });
  } catch (err) {
    console.error(err);
    content.innerHTML = `<div class="alert alert-danger">Halaman tidak dapat dimuat: ${escapeHtml(err.message)}</div>`;
  }
}

boot();
