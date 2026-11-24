// ============================================================
// shared/js/map.js
// Peta choropleth Kalimantan Tengah dengan Leaflet + OpenStreetMap.
// Dipakai SKLNPT dan SKSPPI. Data batas wilayah: /shared/data/kalteng.geojson
// (diambil dari file GAS asli, 14 kabupaten/kota).
//
// Aturan warna (sama dengan legend di aplikasi GAS):
//   >= 100%  hijau   (Selesai)
//   1–99%    kuning  (Dalam Proses)
//   0%       merah   (Belum Dikerjakan)
// ============================================================
import { loadScript } from './export.js';

const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const OSM_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
// Batas awal tampilan, sama dengan aplikasi GAS
const KALTENG_BOUNDS = [[-3.8, 111.0], [0.5, 115.5]];

const COLORS = { hijau: '#2E7D32', kuning: '#F9A825', merah: '#C62828' };

let geoPromise = null;
function loadGeo() {
  if (!geoPromise) {
    geoPromise = fetch('/shared/data/kalteng.geojson').then((r) => {
      if (!r.ok) throw new Error('Data batas wilayah tidak dapat dimuat.');
      return r.json();
    });
    geoPromise.catch(() => { geoPromise = null; });
  }
  return geoPromise;
}

let leafletPromise = null;
function ensureLeaflet() {
  if (!leafletPromise) {
    if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_CSS;
      document.head.appendChild(link);
    }
    leafletPromise = loadScript(LEAFLET_JS).then(() => {
      if (!window.L) throw new Error('Pustaka peta (Leaflet) tidak tersedia.');
    });
    leafletPromise.catch(() => { leafletPromise = null; });
  }
  return leafletPromise;
}

export function colorForPct(pct) {
  if (pct >= 100) return COLORS.hijau;
  if (pct > 0) return COLORS.kuning;
  return COLORS.merah;
}

// Teks legend (dipakai di bawah setiap peta)
export function legendHtml() {
  const item = (c, t) => `<span class="map-legend-item"><span class="map-legend-dot" style="background:${c}"></span>${t}</span>`;
  return `<div class="map-legend">${item(COLORS.hijau, 'Selesai (≥100%)')}${item(COLORS.kuning, 'Dalam Proses (1–99%)')}${item(COLORS.merah, 'Belum Dikerjakan (0%)')}</div>`;
}

// Kunci pencocokan nama: huruf besar, tanpa spasi berlebih.
const keyOf = (s) => String(s ?? '').toUpperCase().replace(/\s+/g, ' ').trim();

function ensureLegend(el) {
  const id = el.id ? `legend-${el.id}` : '';
  let legend = id ? document.getElementById(id) : null;
  if (!legend) {
    const wrap = document.createElement('div');
    wrap.innerHTML = legendHtml();
    legend = wrap.firstElementChild;
    if (id) legend.id = id;
    el.insertAdjacentElement('afterend', legend);
  }
  return legend;
}

// rows: [{ kabupaten, pct }] — pct dalam persen (contoh 85.25).
// opts.label: nama indikator untuk tooltip; opts.decimals: jumlah desimal di tooltip.
export async function renderChoropleth(el, rows, { label = '', decimals = 2 } = {}) {
  if (!el) return null;
  try {
    await ensureLeaflet();
    const geo = await loadGeo();
    const byName = new Map();
    rows.forEach((r) => byName.set(keyOf(r.kabupaten), Number(r.pct) || 0));
    const pctOf = (nama) => byName.get(keyOf(nama)) || 0;
    const fmt = (v) => `${v.toFixed(decimals).replace('.', ',')}%`;

    // Satu instans peta per elemen. Dibuat ulang bila elemen sudah diganti (pindah menu, dsb.).
    let map = el._choroMap;
    if (!map || map._container !== el || !el.isConnected) {
      if (map) { try { map.remove(); } catch { /* abaikan */ } }
      delete el._leaflet_id; // Leaflet menolak elemen yang sudah dipakai
      el._choroMap = null;
      el.innerHTML = '';
      map = window.L.map(el, { attributionControl: true, scrollWheelZoom: false, zoomSnap: 0.25 });
      window.L.tileLayer(OSM_URL, { attribution: OSM_ATTR, maxZoom: 12 }).addTo(map);
      map.fitBounds(KALTENG_BOUNDS);
      el._choroMap = map;
      // Ukuran peta menyesuaikan lebar layar dan saat kontainer baru tampil (tab, modal, dsb.)
      if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => map.invalidateSize());
        ro.observe(el);
        map._roObserver = ro;
      }
    }
    if (map._choroLayer) map.removeLayer(map._choroLayer);

    const layer = window.L.geoJSON(geo, {
      style: (feature) => ({
        color: '#FFFFFF',
        weight: 1.5,
        opacity: 1,
        fillColor: colorForPct(pctOf(feature.properties.KAB_KOTA)),
        fillOpacity: 0.85,
      }),
      onEachFeature: (feature, lyr) => {
        const nama = feature.properties.KAB_KOTA;
        const pct = pctOf(nama);
        lyr.bindTooltip(`<div style="text-align:center"><b>${nama}</b><br>${label ? `${label}: ` : ''}${fmt(pct)}</div>`, { sticky: true });
        lyr.on({
          mouseover: (e) => { e.target.setStyle({ weight: 3, color: '#FFF0E6', fillOpacity: 0.9 }); e.target.bringToFront(); },
          mouseout: (e) => layer.resetStyle(e.target),
        });
      },
    }).addTo(map);
    map._choroLayer = layer;
    map.fitBounds(layer.getBounds(), { padding: [10, 10] });
    map.invalidateSize();
    ensureLegend(el);
    return map;
  } catch (e) {
    el.innerHTML = `<div class="map-error">Peta tidak dapat dimuat: ${e.message}</div>`;
    throw e;
  }
}
