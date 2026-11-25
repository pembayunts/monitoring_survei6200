// ============================================================
// shared/js/kmap.js
// Peta Kalimantan Tengah berbasis SVG (adopsi desain lokal).
// Menggantikan peta Leaflet untuk kartu progres. Batas wilayah
// dari shared/js/data/map-kalteng.js (14 kabupaten/kota).
//
// Status memakai tingkatan satu warna (bukan merah-kuning-hijau):
//   >= 100%  Selesai          (warna penuh)
//   1–99%    Dalam proses     (warna muda)
//   0%       Belum dikerjakan (abu)
// Saat kursor masuk ke satu wilayah, wilayah itu terangkat, lalu kartu
// info muncul di atasnya. Hanya transform & opacity yang dianimasikan.
// ============================================================
import { KALTENG_MAP } from './data/map-kalteng.js';

const NS = 'http://www.w3.org/2000/svg';
const REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const STATUS_LABEL = { ok: 'Selesai', mid: 'Dalam proses', no: 'Belum dikerjakan' };
export function statusOf(p) { return p >= 100 ? 'ok' : p > 0 ? 'mid' : 'no'; }
export function chipHtml(s, text) {
  return `<span class="chip ${s}"><span class="dot"></span>${esc(text ?? STATUS_LABEL[s])}</span>`;
}
export function legendHtml() {
  return `<div class="legend">${chipHtml('ok', 'Selesai (≥100%)')}${chipHtml('mid', 'Dalam proses (1–99%)')}${chipHtml('no', 'Belum dikerjakan (0%)')}</div>`;
}

// SVG peta. toneOf(nama) -> kelas warna (ok | mid | no | q1..q4).
export function mapSvg(toneOf, extra = '') {
  const paths = Object.entries(KALTENG_MAP.kab).map(([name, g]) =>
    `<path class="rg ${toneOf(name)}" data-k="${esc(name)}" d="${g.d}" style="animation-delay:${Math.round(g.cx / 1000 * 500)}ms"/>`).join('');
  return `<svg class="kmap" viewBox="-6 -20 1012 874" role="img" aria-label="Peta 14 kabupaten/kota di Provinsi Kalimantan Tengah"><g class="regions">${paths}</g><g class="lift"></g>${extra}</svg>`;
}

// Pasang efek sorot + kartu info. tipFn(nama) -> HTML kartu info.
export function mapHover(wrap, tipFn) {
  const svg = wrap.querySelector('svg.kmap'), lift = svg.querySelector('.lift'), tip = wrap.querySelector('.map-tip');
  const NSG = NS;
  let cur = null;
  const drop = (c) => {
    if (!c) return;
    const [sh, up] = c.g.children;
    up.animate([{ transform: 'translateY(-16px)' }, { transform: 'translateY(0)' }], { duration: REDUCE ? 0 : 300, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
    sh.animate([{ opacity: 1 }, { opacity: 0 }], { duration: REDUCE ? 0 : 300, fill: 'forwards' }).onfinish = () => c.g.remove();
  };
  const show = (p) => {
    if (cur && cur.p === p) return;
    drop(cur);
    const g = document.createElementNS(NSG, 'g');
    const tone = [...p.classList].find((c) => c !== 'rg');
    g.innerHTML = `<path class="sh" d="${p.getAttribute('d')}"/><path class="up ${tone}" d="${p.getAttribute('d')}"/>`;
    lift.appendChild(g);
    const [sh, up] = g.children;
    up.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-16px)' }], { duration: REDUCE ? 0 : 520, easing: 'cubic-bezier(.34,1.45,.5,1)', fill: 'forwards' });
    sh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: REDUCE ? 0 : 260, fill: 'forwards' });
    cur = { p, g };
    svg.classList.add('hovering');
    const r = p.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    tip.innerHTML = tipFn(p.dataset.k);
    const half = Math.min(tip.offsetWidth / 2 + 8, w.width / 2);
    const x = Math.max(half, Math.min(w.width - half, r.left + r.width / 2 - w.left));
    const y = r.top - w.top + Math.min(r.height * .28, 70);
    tip.style.setProperty('--x', x + 'px'); tip.style.setProperty('--y', y + 'px');
    tip.classList.add('on');
  };
  svg.querySelectorAll('.regions .rg').forEach((p) => p.addEventListener('pointerenter', () => show(p)));
  svg.addEventListener('pointerleave', () => { drop(cur); cur = null; svg.classList.remove('hovering'); tip.classList.remove('on'); });
}

// Peta progres. items: [{ nama, p, rowsTip: [[label, nilai], ...] }]
export function renderProgressMap(el, items) {
  const byName = Object.fromEntries(items.map((r) => [r.nama, r]));
  el.innerHTML = `<div class="map-wrap">${mapSvg((n) => statusOf((byName[n] || { p: 0 }).p))}<div class="map-tip" role="status"></div></div>`;
  mapHover(el.querySelector('.map-wrap'), (k) => {
    const r = byName[k] || { p: 0 };
    return `<div class="t"><b>${esc(k)}</b>${chipHtml(statusOf(r.p))}</div>
      ${(r.rowsTip || []).map(([a, v]) => `<div class="r"><span>${esc(a)}</span><span class="num">${esc(v)}</span></div>`).join('')}`;
  });
}
