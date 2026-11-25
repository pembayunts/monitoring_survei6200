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
import { themeToggleHtml, wireThemeToggles } from './theme.js';
import { resumeLoaderIfPending, hideLoader, runWithRecovery } from './loader.js';

const body = document.body;
const dashKey = body.dataset.dashboard;
const pageKey = body.dataset.page;

const SIDEBAR_KEY = 'sidebar-collapsed';

// Pilihan survei di header (segmen SKLNPT | SKSPPI).
const SURVEY_LINKS = [
  { key: 'sklnpt', label: 'SKLNPT', href: '/sklnpt/pages/dashboard.html' },
  { key: 'sksppi', label: 'SKSPPI', href: '/sksppi/pages/monitoring.html' },
];
const mobileMQ = window.matchMedia('(max-width: 860px)');

// Membuat sidebar + header di dalam #app.
function renderShell(dash, activeKey) {
  const groups = dash.menuGroups.map((g) => `
    <div class="nav-label">${escapeHtml(g.label)}</div>
    ${g.items.map((key) => {
      const m = dash.menus[key];
      const active = key === activeKey ? ' active' : '';
      return `<a class="nav-item${active}" href="/${dash.key}/pages/${key}.html" title="${escapeHtml(m.label)}"${active ? ' aria-current="page"' : ''}>
        ${icon(m.icon)}<span>${escapeHtml(m.label)}</span></a>`;
    }).join('')}`).join('');

  // Status sidebar tertutup hanya berlaku di desktop; disimpan agar tetap saat pindah menu.
  let collapsed = false;
  try { collapsed = !mobileMQ.matches && localStorage.getItem(SIDEBAR_KEY) === '1'; } catch { /* abaikan */ }

  const current = dash.menus[activeKey];
  document.getElementById('app').innerHTML = `
    <div class="app${collapsed ? ' collapsed' : ''}" id="appShell">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-brand">
          <div class="brand-title">${escapeHtml(dash.title)}</div>
          <div class="brand-sub">${escapeHtml(dash.subtitle)}</div>
          <div class="brand-short">${escapeHtml(dash.short)}</div>
        </div>
        <nav class="nav">${groups}</nav>
        <div class="sidebar-footer">${escapeHtml(SHARED_BRAND.copyright)}</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button type="button" class="menu-toggle" id="menuToggle">${icon('menu')}</button>
          <div class="crumb">${escapeHtml(dash.short)} &nbsp;›&nbsp; <strong>${escapeHtml(current ? current.label : '')}</strong></div>
          <div class="spacer"></div>
          <nav class="seg switch" aria-label="Pilih survei">${SURVEY_LINKS.map((s) => `<a href="${s.href}" class="${s.key === dash.key ? 'on' : ''}"${s.key === dash.key ? ' aria-current="page"' : ''}>${s.label}</a>`).join('')}</nav>
          ${themeToggleHtml()}
          <a class="btn btn-outline btn-sm" href="/" aria-label="Beranda">${icon('home', 16)}<span class="t-lbl"> Beranda</span></a>
        </header>
        <main class="content" id="content">
          <div class="loading"><span class="spinner"></span> Memuat halaman…</div>
        </main>
      </div>
    </div>`;

  const appEl = document.getElementById('appShell');
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('menuToggle');
  let backdrop = null;

  // Layar kecil/tablet: sidebar menjadi laci (drawer) yang dibuka-tutup.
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
    syncToggle();
  };

  // Label tombol mengikuti kondisi saat ini (untuk pembaca layar dan tooltip).
  const syncToggle = () => {
    let label;
    if (mobileMQ.matches) label = sidebar.classList.contains('open') ? 'Tutup menu' : 'Buka menu';
    else label = appEl.classList.contains('collapsed') ? 'Lebarkan sidebar' : 'Kecilkan sidebar';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  };

  toggle.addEventListener('click', () => {
    if (mobileMQ.matches) {
      setOpen(!sidebar.classList.contains('open'));
      return;
    }
    const isCollapsed = appEl.classList.toggle('collapsed');
    try { localStorage.setItem(SIDEBAR_KEY, isCollapsed ? '1' : '0'); } catch { /* abaikan */ }
    syncToggle();
  });
  mobileMQ.addEventListener('change', () => { setOpen(false); syncToggle(); });
  sidebar.querySelectorAll('.nav-item').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  syncToggle();
  wireThemeToggles(document.getElementById('app'));
}

async function boot() {
  if (!dashKey || !pageKey) return; // halaman landing punya skripnya sendiri
  resumeLoaderIfPending(); // animasi perpindahan (Revisi #17) bila datang dari halaman lain

  const dashModule = await import(`/${dashKey}/js/navigation.js`);
  const dash = dashModule.DASHBOARD;
  renderShell(dash, pageKey);
  document.title = `${dash.menus[pageKey]?.label || ''} — ${dash.title}`;

  const content = document.getElementById('content');
  try {
    const pageModule = await import(`/${dashKey}/js/${pageKey}.js`);
    const target = { prefix: `/${dashKey}/`, title: `Menuju ke Dashboard Monitoring ${dash.short}...` };
    await runWithRecovery(() => pageModule.init({ dashboard: dashKey, page: pageKey, content, dash }), target);
    hideLoader();
  } catch (err) {
    console.error(err);
    hideLoader(true);
    content.innerHTML = `<div class="alert alert-danger">Halaman tidak dapat dimuat: ${escapeHtml(err.message)}</div>`;
  }
}

boot();
