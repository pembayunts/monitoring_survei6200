// ============================================================
// sklnpt/js/dashboard.js — Menu 1: Dashboard Monitoring SKLNPT
// Mengikuti loadDashboard, renderMonitoringTable, renderChoroplethMaps,
// openEditMonitoring, saveEditMonitoring di JS.html asli.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka, badgeClassPersen } from '/shared/js/helpers.js';
import { options, filterBar, field, input, readValues, rowActions, onRowAction, triwulanList } from '/shared/js/forms.js';
import { openModal, toast } from '/shared/js/ui.js';
import { exportTableToExcel, exportElementToPdf } from '/shared/js/export.js';
import { renderChoropleth } from '/shared/js/map.js';

const DEFAULT_TAHUN = '2026';
const DEFAULT_TRIWULAN = 'Tambahan';
let state = { tahun: DEFAULT_TAHUN, triwulan: DEFAULT_TRIWULAN, rows: [], periode: null };

function pct(real, target) { return target > 0 ? Math.round((real / target) * 100) : 0; }

function periodeLabel(text, tahun) {
  if (!text) return '';
  return String(text).includes(String(tahun)) ? text : `${text} ${tahun}`;
}

export async function init(ctx) {
  const ref = await loadRef('sklnpt');
  const years = ref.tahunOptions;
  ctx.content.innerHTML = `
    <div class="page-head">
      <h1>Dashboard Monitoring</h1>
      <p>Monitoring Pencacahan, Pengolahan &amp; Fenomena</p>
    </div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Filter:</label>
      <select class="form-select" id="dash-tahun" style="width:120px">${options(years, state.tahun)}</select>
      <select class="form-select" id="dash-triwulan" style="width:150px"></select>
      <button class="btn btn-primary" id="dash-refresh">Refresh</button>
      <button class="btn btn-outline" id="dash-xls">Export Excel</button>
      <button class="btn btn-outline" id="dash-pdf">Export PDF</button>`)}
    <div class="stat-grid" id="dash-stats"></div>
    <div id="dash-update" class="card" style="margin-top:14px;padding:12px 16px;display:none"></div>
    <div class="card" id="dash-table-card" style="margin-top:14px">
      <div class="card-title" style="text-align:center;display:flex;align-items:center;justify-content:center;min-height:36px">Tabel Monitoring Per Kabupaten/Kota</div>
      <p class="form-hint" style="margin-bottom:10px">
        🟢 Selesai (≥100%) &nbsp; 🟡 Dalam Proses (1–99%) &nbsp; 🔴 Belum Dikerjakan (0%)
      </p>
      <div id="dash-table"></div>
      <p class="form-hint" style="margin-top:10px">Pencacahan: submitted by pencacah · Pengolahan: approved/completed by admin kab</p>
    </div>
    <div class="grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px">
      <div class="card"><div class="card-title">Progress Pencacahan SKLNPT</div>
        <div id="map-pencacahan" class="map-box"></div></div>
      <div class="card"><div class="card-title">Progress Pengolahan SKLNPT</div>
        <div id="map-pengolahan" class="map-box"></div></div>
    </div>`;

  const tahunEl = ctx.content.querySelector('#dash-tahun');
  const triEl = ctx.content.querySelector('#dash-triwulan');
  const refreshTri = () => {
    triEl.innerHTML = options(triwulanList(tahunEl.value), state.triwulan);
    if (!triwulanList(tahunEl.value).includes(state.triwulan)) triEl.value = 'Triwulan IV';
  };
  refreshTri();

  tahunEl.addEventListener('change', () => { state.tahun = tahunEl.value; refreshTri(); load(ctx); });
  triEl.addEventListener('change', () => { state.triwulan = triEl.value; load(ctx); });
  ctx.content.querySelector('#dash-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#dash-xls').addEventListener('click', () => {
    exportTableToExcel(ctx.content.querySelector('#dash-monitoring-table'), `Monitoring_SKLNPT_${state.tahun}_${state.triwulan}`)
      .catch((e) => toast(e.message, 'error'));
  });
  ctx.content.querySelector('#dash-pdf').addEventListener('click', () => {
    exportElementToPdf(ctx.content.querySelector('#dash-table-card'), `Monitoring_SKLNPT_${state.tahun}_${state.triwulan}`)
      .catch((e) => toast(e.message, 'error'));
  });

  onRowAction(ctx.content.querySelector('#dash-table'), {
    edit: (kode) => openEdit(ctx, kode),
  });

  await load(ctx);
}

async function load(ctx) {
  const { tahun, triwulan } = state;
  const [res, per] = await Promise.all([
    api('/api/sklnpt/monitoring', { query: { tahun, triwulan } }),
    api('/api/sklnpt/monitoring', { query: { periods: 1, tahun } }),
  ]).catch((e) => { toast(`Gagal memuat data: ${e.message}`, 'error'); return [null, null]; });
  if (!res) return;

  state.rows = res.data;
  state.periode = per.data[triwulan] || null;
  renderUpdate(ctx, res.lastUpdate);
  renderStats(ctx);
  renderTable(ctx);
  drawMaps(ctx);
}

function renderUpdate(ctx, lastUpdate) {
  const el = ctx.content.querySelector('#dash-update');
  el.style.display = 'block';
  el.innerHTML = lastUpdate
    ? `<span style="color:var(--primary-dark);font-weight:600">🕐 Terakhir Update: ${escapeHtml(lastUpdate)}</span>`
    : '<span style="color:var(--text-2)">Belum ada data untuk periode ini</span>';
}

function totals(rows) {
  const t = { tc: 0, rc: 0, to: 0, ro: 0, tf: 0, rf: 0 };
  rows.forEach((r) => {
    t.tc += r.targetCacah; t.rc += r.realisasiCacah;
    t.to += r.targetOlah; t.ro += r.realisasiOlah;
    t.tf += r.targetFenomena; t.rf += r.realisasiFenomena;
  });
  return t;
}

function renderStats(ctx) {
  const t = totals(state.rows);
  const pc = pct(t.rc, t.tc);
  const po = pct(t.ro, t.to);
  const cards = [
    ['Target Pencacahan', formatAngka(t.tc), `Realisasi: ${formatAngka(t.rc)}`],
    ['% Pencacahan', `${pc}%`, 'Se-Kalimantan Tengah'],
    ['Target Pengolahan', formatAngka(t.to), `Realisasi: ${formatAngka(t.ro)}`],
    ['% Pengolahan', `${po}%`, 'Se-Kalimantan Tengah'],
    ['Fenomena SKLNPT', formatAngka(t.rf), `Target: ${formatAngka(t.tf)}`],
  ];
  ctx.content.querySelector('#dash-stats').innerHTML = cards.map(([l, v, s]) =>
    `<div class="stat"><div class="stat-label">${escapeHtml(l)}</div><div class="stat-value">${escapeHtml(v)}</div><div class="form-hint">${escapeHtml(s)}</div></div>`
  ).join('');
}

// Persentase dengan 2 angka di belakang koma, pemisah koma (contoh: 85,25%)
function persenExact(real, target) { return target > 0 ? (real / target) * 100 : 0; }
function fmtPersen2(v) { return `${v.toFixed(2).replace('.', ',')}%`; }

function renderTable(ctx) {
  const p = state.periode || {};
  const subHead = (judul, sub) => `${judul}<br><small style="font-weight:500">(${escapeHtml(sub || '')})</small>`;
  const th = (html, attrs = '') => `<th ${attrs} style="text-align:center;vertical-align:middle">${html}</th>`;
  const thead = `<thead>
    <tr>
      ${th('Kode', 'rowspan="3"')}
      ${th('Kabupaten/Kota', 'rowspan="3"')}
      ${th('Pencacahan', 'colspan="3"')}
      ${th('Pengolahan', 'colspan="3"')}
      ${th('Fenomena', 'colspan="3"')}
      ${th('Keterangan', 'rowspan="3"')}
      ${th('Aksi', 'rowspan="3"')}
    </tr>
    <tr>
      ${th(subHead('Tanggal Pencacahan', periodeLabel(p.pencacahan, state.tahun)), 'colspan="3"')}
      ${th(subHead('Tanggal Pengolahan', periodeLabel(p.pengolahan, state.tahun)), 'colspan="3"')}
      ${th(subHead('Tanggal Fenomena', periodeLabel(p.fenomena, state.tahun)), 'colspan="3"')}
    </tr>
    <tr>
      ${th('Realisasi')}${th('Target')}${th('%')}
      ${th('Realisasi')}${th('Target')}${th('%')}
      ${th('Realisasi')}${th('Target')}${th('%')}
    </tr>
  </thead>`;

  const rowsHtml = state.rows.map((d) => {
    const pC = persenExact(d.realisasiCacah, d.targetCacah);
    const pO = persenExact(d.realisasiOlah, d.targetOlah);
    const pF = persenExact(d.realisasiFenomena, d.targetFenomena);
    const ket = d.jumlahFenomena ? `${d.jumlahFenomena} jenis lembaga` : '—';
    return `<tr>
      <td>${escapeHtml(d.kode)}</td><td>${escapeHtml(d.kabupaten)}</td>
      <td class="num">${formatAngka(d.realisasiCacah)}</td><td class="num">${formatAngka(d.targetCacah)}</td>
      <td><span class="badge ${badgeClassPersen(pC)}">${fmtPersen2(pC)}</span></td>
      <td class="num">${formatAngka(d.realisasiOlah)}</td><td class="num">${formatAngka(d.targetOlah)}</td>
      <td><span class="badge ${badgeClassPersen(pO)}">${fmtPersen2(pO)}</span></td>
      <td class="num">${formatAngka(d.realisasiFenomena)}</td><td class="num">${formatAngka(d.targetFenomena)}</td>
      <td><span class="badge ${badgeClassPersen(pF)}">${fmtPersen2(pF)}</span></td>
      <td>${escapeHtml(ket)}</td>
      <td>${rowActions([{ act: 'edit', label: 'Edit' }], d.kode)}</td>
    </tr>`;
  });
  const t = totals(state.rows);
  const tC = persenExact(t.rc, t.tc);
  const tO = persenExact(t.ro, t.to);
  const tF = persenExact(t.rf, t.tf);
  rowsHtml.push(`<tr style="background:var(--primary-soft);font-weight:700">
    <td colspan="2">TOTAL</td>
    <td class="num">${formatAngka(t.rc)}</td><td class="num">${formatAngka(t.tc)}</td><td>${fmtPersen2(tC)}</td>
    <td class="num">${formatAngka(t.ro)}</td><td class="num">${formatAngka(t.to)}</td><td>${fmtPersen2(tO)}</td>
    <td class="num">${formatAngka(t.rf)}</td><td class="num">${formatAngka(t.tf)}</td><td>${fmtPersen2(tF)}</td>
    <td></td><td></td></tr>`);

  const body = state.rows.length
    ? rowsHtml.join('')
    : '<tr><td colspan="13" class="empty">Tidak ada data.</td></tr>' + rowsHtml.slice(-1).join('');
  ctx.content.querySelector('#dash-table').innerHTML = `<div class="table-wrap"><table class="table" id="dash-monitoring-table">
    ${thead}<tbody>${body}</tbody></table></div>`;
}

function drawMaps(ctx) {
  // Peta memakai persentase asli (bukan dibulatkan) agar warna sesuai progres sebenarnya
  const pencacahan = state.rows.map((d) => ({ kabupaten: d.kabupaten, pct: persenExact(d.realisasiCacah, d.targetCacah) }));
  const pengolahan = state.rows.map((d) => ({ kabupaten: d.kabupaten, pct: persenExact(d.realisasiOlah, d.targetOlah) }));
  renderChoropleth(ctx.content.querySelector('#map-pencacahan'), pencacahan, { label: 'Pencacahan' })
    .catch((e) => toast(`Peta pencacahan gagal: ${e.message}`, 'error'));
  renderChoropleth(ctx.content.querySelector('#map-pengolahan'), pengolahan, { label: 'Pengolahan' })
    .catch((e) => toast(`Peta pengolahan gagal: ${e.message}`, 'error'));
}

function openEdit(ctx, kode) {
  const d = state.rows.find((r) => r.kode === String(kode));
  if (!d) return;
  const body = `
    <div style="font-weight:700;margin-bottom:12px;color:var(--primary-dark)">${escapeHtml(d.kabupaten)}</div>
    <div class="form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Target Pencacahan', input('e-tc', { type: 'number', min: 0, value: d.targetCacah }))}
      ${field('Realisasi Pencacahan', input('e-rc', { type: 'number', min: 0, value: d.realisasiCacah }))}
      ${field('Target Pengolahan', input('e-to', { type: 'number', min: 0, value: d.targetOlah }))}
      ${field('Realisasi Pengolahan', input('e-ro', { type: 'number', min: 0, value: d.realisasiOlah }))}
      ${field('Target Fenomena', input('e-tf', { type: 'number', min: 0, value: d.targetFenomena }))}
      ${field('Realisasi Fenomena', input('e-rf', { type: 'number', min: 0, value: d.realisasiFenomena }))}
    </div>`;
  const m = openModal({
    title: 'Edit Data Monitoring',
    bodyHtml: body,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button>
      <button class="btn btn-primary" id="e-save">Simpan &amp; Perbarui Tabel</button>`,
  });
  const btn = m.foot.querySelector('#e-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['e-tc', 'e-rc', 'e-to', 'e-ro', 'e-tf', 'e-rf']);
    try {
      await api('/api/sklnpt/monitoring', {
        method: 'POST',
        body: {
          tahun: state.tahun,
          triwulan: state.triwulan,
          data: [{
            kode: d.kode, kabupaten: d.kabupaten,
            targetCacah: v['e-tc'], realisasiCacah: v['e-rc'],
            targetOlah: v['e-to'], realisasiOlah: v['e-ro'],
            targetFenomena: v['e-tf'], realisasiFenomena: v['e-rf'],
          }],
        },
      });
      m.close();
      toast('Data monitoring berhasil disimpan.', 'success');
      await load(ctx);
    } catch (e) {
      toast(e.message, 'error');
    }
  }));
}
