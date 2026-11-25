// ============================================================
// shared/js/kpi.js
// Kartu statistik (adopsi desain lokal): angka besar, cincin progres,
// dan chip status. Hanya menampilkan nilai yang sudah dihitung pemanggil.
// ============================================================
import { escapeHtml } from './helpers.js';
import { chipHtml, statusOf } from './kmap.js';

// Cincin progres. p = persen (0–100+). label=false menyembunyikan angka.
export function ringHtml(p, size = 84, stroke = 10, label = null, delay = 0.2) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(p, 100)) / 100;
  const fs = Math.round(size * 0.2);
  return `<div class="ring ${statusOf(p)}" style="width:${size}px;height:${size}px;--d:${delay}s">
    <svg viewBox="0 0 ${size} ${size}"><circle class="trk" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>
    <g class="arcg">${v > 0 ? `<circle class="arc" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${(c * v).toFixed(2)} ${c.toFixed(2)}"/>` : ''}</g></svg>
    ${label === false ? '' : `<b class="num" style="font-size:${fs}px">${escapeHtml(label ?? Math.round(p) + '%')}</b>`}</div>`;
}

// Kartu persentase: label + chip, angka besar, keterangan, dan cincin.
export function progressKpiHtml({ label, value, pct, note, footer = '' }) {
  return `<section class="card kpi-card">
    <div class="kpi-l"><span>${escapeHtml(label)}</span>${chipHtml(statusOf(pct))}</div>
    <div class="kpi-row">
      <div><div class="kpi-v num">${escapeHtml(value)}</div><p class="kpi-m">${note}</p></div>
      ${ringHtml(pct, 84, 10, false, 0.3)}
    </div>
    ${footer ? `<div class="kpi-f">${footer}</div>` : ''}
  </section>`;
}

// Kartu angka tunggal (tanpa cincin).
export function countKpiHtml({ label, value, note = '' }) {
  return `<section class="card kpi-card sm">
    <div class="kpi-l"><span>${escapeHtml(label)}</span></div>
    <div class="kpi-v num">${escapeHtml(value)}</div>
    ${note ? `<p class="kpi-m">${note}</p>` : ''}
  </section>`;
}
