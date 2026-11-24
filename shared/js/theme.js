// ============================================================
// shared/js/theme.js
// Pengaturan tema terang (light) dan gelap (dark).
// - Preferensi disimpan di localStorage ("theme"). Default: light.
// - Tema diterapkan lewat atribut data-theme pada <html>.
// - Skrip kecil di <head> setiap halaman menerapkan tema sebelum CSS dimuat,
//   sehingga tidak ada kedipan saat halaman dibuka.
// ============================================================
import { icon } from './icons.js';

const KEY = 'theme';

export function getTheme() {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
  document.documentElement.style.colorScheme = t;
}

export function setTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  try { localStorage.setItem(KEY, t); } catch { /* abaikan */ }
  applyTheme(t);
  document.querySelectorAll('.theme-toggle').forEach(syncToggle);
}

export function toggleTheme() {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

// Tombol tema: ikon matahari saat mode terang, ikon bulan saat mode gelap.
export function themeToggleHtml() {
  return `<button type="button" class="theme-toggle" aria-label="Ganti tema"></button>`;
}

function syncToggle(btn) {
  const dark = getTheme() === 'dark';
  // Ikon menunjukkan mode yang sedang aktif
  btn.innerHTML = dark ? icon('moon', 18) : icon('sun', 18);
  const label = dark ? 'Mode gelap aktif. Klik untuk mode terang' : 'Mode terang aktif. Klik untuk mode gelap';
  btn.setAttribute('aria-label', label);
  btn.title = label;
}

// Pasang klik pada semua tombol tema di halaman.
export function wireThemeToggles(root = document) {
  root.querySelectorAll('.theme-toggle').forEach((btn) => {
    syncToggle(btn);
    if (!btn.dataset.wired) {
      btn.dataset.wired = '1';
      btn.addEventListener('click', toggleTheme);
    }
  });
}

applyTheme(getTheme());
