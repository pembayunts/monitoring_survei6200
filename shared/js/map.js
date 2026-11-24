// ============================================================
// shared/js/map.js
// Peta choropleth Kalimantan Tengah (Leaflet). Dipakai SKLNPT dan SKSPPI.
// Data peta: /shared/data/kalteng.geojson (diambil dari file GAS asli).
// ============================================================
import { loadScript } from './export.js';

const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';

let geoPromise = null;
function loadGeo() {
  if (!geoPromise) {
    geoPromise = fetch('/shared/data/kalteng.geojson').then((r) => {
      if (!r.ok) throw new Error('Data peta tidak dapat dimuat.');
      return r.json();
    });
  }
  return geoPromise;
}

async function ensureLeaflet() {
  if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = LEAFLET_CSS;
    document.head.appendChild(link);
  }
  await loadScript(LEAFLET_JS);
}

// Warna sesuai aturan di kode GAS asli: >=100% hijau, >=50% kuning, selain itu merah.
export function colorForPct(pct) {
  if (pct >= 100) return '#2E7D32';
  if (pct >= 50) return '#F9A825';
  return '#C62828';
}

// rows: [{ kabupaten, pct }]. Menggambar peta di elemen el.
export async function renderChoropleth(el, rows, { label = '' } = {}) {
  await ensureLeaflet();
  const geo = await loadGeo();
  const byName = {};
  rows.forEach((r) => { byName[String(r.kabupaten).toUpperCase()] = r; });

  el.innerHTML = '';
  const map = window.L.map(el, { attributionControl: false, scrollWheelZoom: false });
  const layer = window.L.geoJSON(geo, {
    style: (feature) => {
      const row = byName[String(feature.properties.KAB_KOTA).toUpperCase()];
      const pct = row ? Number(row.pct) : 0;
      return { color: '#ffffff', weight: 1, fillColor: colorForPct(pct), fillOpacity: 0.85 };
    },
    onEachFeature: (feature, lyr) => {
      const nama = feature.properties.KAB_KOTA;
      const row = byName[String(nama).toUpperCase()];
      const pct = row ? Math.round(Number(row.pct)) : 0;
      lyr.bindTooltip(`<b>${nama}</b><br>${label}: ${pct}%`);
    },
  }).addTo(map);
  map.fitBounds(layer.getBounds(), { padding: [10, 10] });
  return map;
}
