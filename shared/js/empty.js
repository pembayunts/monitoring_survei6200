// ============================================================
// shared/js/empty.js
// Empty state (adopsi desain lokal) untuk tabel dan daftar kosong.
// Dua kondisi dibedakan:
//   - belum ada data        -> "Belum ada data"
//   - hasil filter/cari kosong -> "Data tidak ditemukan"
// Warna mengikuti tema terang/gelap lewat variabel CSS (global.css).
// ============================================================
import { escapeHtml } from './helpers.js';

// Ilustrasi keadaan kosong: kartu dokumen dengan kaca pembesar.
const ART = `<svg class="empty-art" viewBox="0 0 200 120" aria-hidden="true">
  <ellipse cx="100" cy="108" rx="66" ry="6" class="e-shadow"/>
  <g class="e-float">
    <rect x="56" y="22" width="88" height="66" rx="14" class="e-back"/>
    <rect x="46" y="34" width="108" height="68" rx="16" class="e-card"/>
    <rect x="60" y="50" width="46" height="8" rx="4" class="e-line"/>
    <rect x="60" y="64" width="74" height="8" rx="4" class="e-line2"/>
    <rect x="60" y="78" width="32" height="8" rx="4" class="e-line2"/>
    <circle cx="136" cy="54" r="8" class="e-dot"/>
  </g>
  <g class="e-glass">
    <circle cx="148" cy="84" r="14" class="e-ring"/>
    <path d="M158 94 L 168 104" class="e-handle"/>
  </g>
</svg>`;

// filtered: true bila kosong karena filter/pencarian; false bila memang belum ada data.
export function emptyHtml({ filtered = false, title, sub } = {}) {
  const t = title || (filtered ? 'Data tidak ditemukan' : 'Belum ada data');
  const s = sub ?? (filtered ? 'Coba ubah filter atau kata kunci pencarian.' : '');
  return `<div class="empty-state${filtered ? ' is-filtered' : ''}">${ART}
    <h4>${escapeHtml(t)}</h4>${s ? `<p>${escapeHtml(s)}</p>` : ''}</div>`;
}

// Baris tabel kosong yang membentang di semua kolom.
export function emptyRow(colspan, opts = {}) {
  return `<tr class="empty-row"><td colspan="${colspan}">${emptyHtml(opts)}</td></tr>`;
}
