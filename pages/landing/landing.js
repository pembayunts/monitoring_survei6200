// ============================================================
// pages/landing/landing.js
// Halaman awal (beranda): tahun pada hak cipta, tombol ganti tema,
// dan peta wilayah kerja (tanpa data/angka).
// Tombol dashboard sudah berupa link biasa.
// ============================================================
import { wireThemeToggles } from '/shared/js/theme.js';
import { mapSvg, mapHover } from '/shared/js/kmap.js';
import { KALTENG_MAP } from '/shared/js/data/map-kalteng.js';
import '/shared/js/loader.js'; // animasi saat membuka dashboard

const yearEl = document.getElementById('copyright');
if (yearEl) {
  yearEl.textContent = `© ${new Date().getFullYear()} BPS Provinsi Kalimantan Tengah`;
}

// Peta dekoratif: warna berselang sebagai tingkatan aksen; penanda di ibu kota provinsi.
const tones = ['q1', 'q2', 'q3', 'q4'];
const names = Object.keys(KALTENG_MAP.kab);
const hq = KALTENG_MAP.kab['Kota Palangka Raya'];
const pin = hq
  ? `<g transform="translate(${hq.cx} ${hq.cy})"><g class="pin-hq"><path d="M0 4 C -9 -7 -17 -14 -17 -26 A17 17 0 0 1 17 -26 C 17 -14 9 -7 0 4Z"/><circle cy="-26" r="6"/></g></g>`
  : '';

const mapEl = document.getElementById('lp-map');
if (mapEl) {
  mapEl.innerHTML = `<div class="map-wrap">${mapSvg((n) => tones[(names.indexOf(n) * 3 + 1) % 4], pin)}<div class="map-tip" role="status"></div></div>`;
  mapHover(mapEl.querySelector('.map-wrap'), (k) => `<div class="t"><b>${k}</b></div>
    <div class="r"><span>${k === 'Kota Palangka Raya' ? 'Ibu kota provinsi' : 'Kabupaten/kota'}</span><span>Kalimantan Tengah</span></div>`);
}

wireThemeToggles(document);
