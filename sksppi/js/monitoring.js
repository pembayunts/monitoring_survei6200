// ============================================================
// sksppi/js/monitoring.js — Menu 1: Monitoring SKSPPI (halaman utama)
// Mengikuti loadMonitoring, renderMonitoringKPI, renderMonitoringTable,
// openMonModal, saveMonitoring, renderChoroplethMaps di versi GAS.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka } from '/shared/js/helpers.js';
import { options, filterBar, table, field, input, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { openModal, toast } from '/shared/js/ui.js';
import { exportTableToExcel, exportElementToPdf } from '/shared/js/export.js';
import { renderChoropleth } from '/shared/js/map.js';

let ref = null;
let state = { tahun: '', rows: [], summary: null };

export async function init(ctx) {
  ref = await loadRef('sksppi');
  state.tahun = ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Monitoring SKSPPI</h1><p>Survei Khusus Studi Penyusunan Perubahan Inventori</p></div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Tahun:</label>
      <select class="form-select" id="m-tahun" style="width:130px">${options(ref.tahunOptions, state.tahun)}</select>
      <button class="btn btn-primary" id="m-refresh">Refresh</button>
      <button class="btn btn-outline" id="m-xls">Unduh Excel</button>
      <button class="btn btn-outline" id="m-pdf">Unduh PDF</button>`)}
    <div class="stat-grid" id="m-kpi"></div>
    <div class="card" id="m-card" style="margin-top:14px">
      <div class="card-title">Tabel Monitoring per Kabupaten/Kota</div>
      <div id="m-update" class="form-hint" style="margin-bottom:8px"></div>
      <div id="m-table"></div>
    </div>
    <div class="grid-2" style="margin-top:16px">
      <div class="card"><div class="card-title">Progress Pencacahan SKSPPI</div><div id="m-map-p" style="height:340px;border-radius:8px"></div></div>
      <div class="card"><div class="card-title">Progress Pengolahan SKSPPI</div><div id="m-map-g" style="height:340px;border-radius:8px"></div></div>
    </div>`;

  ctx.content.querySelector('#m-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#m-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#m-xls').addEventListener('click', () => {
    exportTableToExcel(ctx.content.querySelector('#m-data-table'), `Monitoring_SKSPPI_${state.tahun}`).catch((e) => toast(e.message, 'error'));
  });
  ctx.content.querySelector('#m-pdf').addEventListener('click', () => {
    exportElementToPdf(ctx.content.querySelector('#m-card'), `Monitoring_SKSPPI_${state.tahun}`).catch((e) => toast(e.message, 'error'));
  });
  onRowAction(ctx.content.querySelector('#m-table'), {
    edit: (kode) => openEdit(ctx, String(kode)),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const res = await api('/api/sksppi/monitoring', { query: { tahun: state.tahun } });
    state.rows = res.rows;
    state.summary = res.summary;
    renderKpi(ctx);
    renderTable(ctx);
    const up = state.summary.lastUpdate;
    ctx.content.querySelector('#m-update').textContent = up ? `Terakhir update: ${up}` : 'Belum ada data untuk tahun ini';
    renderMaps(ctx);
  } catch (e) { toast(`Gagal memuat monitoring: ${e.message}`, 'error'); }
}

function renderKpi(ctx) {
  const s = state.summary;
  const cards = [
    ['Target Pencacahan', formatAngka(s.targetPencacahan), `Realisasi ${formatAngka(s.realisasiPencacahan)}`],
    ['% Pencacahan', `${s.persenPencacahan.toFixed(1)}%`, 'Se-Kalimantan Tengah'],
    ['Target Pengolahan', formatAngka(s.targetPengolahan), `Realisasi ${formatAngka(s.realisasiPengolahan)}`],
    ['% Pengolahan', `${s.persenPengolahan.toFixed(1)}%`, 'Se-Kalimantan Tengah'],
  ];
  ctx.content.querySelector('#m-kpi').innerHTML = cards.map(([l, v, sub]) =>
    `<div class="stat"><div class="stat-label">${escapeHtml(l)}</div><div class="stat-value">${escapeHtml(v)}</div><div class="form-hint">${escapeHtml(sub)}</div></div>`).join('');
}

function renderTable(ctx) {
  const rows = state.rows.map((r) => `<tr>
    <td>${escapeHtml(r.kode_kab)}</td><td>${escapeHtml(r.nama_kab)}</td>
    <td class="num">${formatAngka(r.target_pencacahan)}</td><td class="num">${formatAngka(r.realisasi_pencacahan)}</td>
    <td>${r.persen_pencacahan.toFixed(1)}%</td>
    <td class="num">${formatAngka(r.target_pengolahan)}</td><td class="num">${formatAngka(r.realisasi_pengolahan)}</td>
    <td>${r.persen_pengolahan.toFixed(1)}%</td>
    <td>${rowActions([{ act: 'edit', label: 'Edit' }], r.kode_kab)}</td></tr>`);
  const s = state.summary;
  rows.push(`<tr style="background:var(--primary-soft);font-weight:700"><td colspan="2">TOTAL</td>
    <td class="num">${formatAngka(s.targetPencacahan)}</td><td class="num">${formatAngka(s.realisasiPencacahan)}</td><td>${s.persenPencacahan.toFixed(1)}%</td>
    <td class="num">${formatAngka(s.targetPengolahan)}</td><td class="num">${formatAngka(s.realisasiPengolahan)}</td><td>${s.persenPengolahan.toFixed(1)}%</td><td></td></tr>`);
  ctx.content.querySelector('#m-table').innerHTML = table([
    { label: 'Kode' }, { label: 'Kabupaten/Kota' }, { label: 'Target Pencacahan' }, { label: 'Realisasi Pencacahan' },
    { label: '% Pencacahan' }, { label: 'Target Pengolahan' }, { label: 'Realisasi Pengolahan' }, { label: '% Pengolahan' },
    { label: 'Aksi', align: 'center' },
  ], rows, { id: 'm-data-table' });
}

function renderMaps(ctx) {
  renderChoropleth(ctx.content.querySelector('#m-map-p'),
    state.rows.map((r) => ({ kabupaten: r.nama_kab, pct: r.persen_pencacahan })), { label: 'Pencacahan' })
    .catch((e) => toast(`Peta gagal: ${e.message}`, 'error'));
  renderChoropleth(ctx.content.querySelector('#m-map-g'),
    state.rows.map((r) => ({ kabupaten: r.nama_kab, pct: r.persen_pengolahan })), { label: 'Pengolahan' })
    .catch((e) => toast(`Peta gagal: ${e.message}`, 'error'));
}

function openEdit(ctx, kode) {
  const r = state.rows.find((x) => x.kode_kab === kode);
  if (!r) return;
  const m = openModal({
    title: `Edit Monitoring — ${r.nama_kab}`,
    bodyHtml: `<div class="form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Target Pencacahan', input('e-tp', { type: 'number', min: 0, value: r.target_pencacahan }))}
      ${field('Realisasi Pencacahan', input('e-rp', { type: 'number', min: 0, value: r.realisasi_pencacahan }))}
      ${field('Target Pengolahan', input('e-tg', { type: 'number', min: 0, value: r.target_pengolahan }))}
      ${field('Realisasi Pengolahan', input('e-rg', { type: 'number', min: 0, value: r.realisasi_pengolahan }))}
    </div>`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="e-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#e-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['e-tp', 'e-rp', 'e-tg', 'e-rg']);
    try {
      await api('/api/sksppi/monitoring', { method: 'POST', body: {
        tahun: state.tahun, kode_kab: kode,
        targetPencacahan: v['e-tp'], realisasiPencacahan: v['e-rp'],
        targetPengolahan: v['e-tg'], realisasiPengolahan: v['e-rg'],
      } });
      m.close();
      toast('Data monitoring disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}
