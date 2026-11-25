// ============================================================
// sksppi/js/monitoring.js — Menu 1: Monitoring SKSPPI (halaman utama)
// Mengikuti loadMonitoring, renderMonitoringKPI, renderMonitoringTable,
// openMonModal, saveMonitoring, renderChoroplethMaps di versi GAS.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka, formatPersen2, persenOf, badgeClassPersen } from '/shared/js/helpers.js';
import { options, filterBar, table, field, input, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { openModal, toast } from '/shared/js/ui.js';
import { exportTableToExcel, exportElementToPdf } from '/shared/js/export.js';
import { icon } from '/shared/js/icons.js';
import { renderProgressMap, legendHtml } from '/shared/js/kmap.js';
import { progressKpiHtml } from '/shared/js/kpi.js';

let ref = null;
let state = { tahun: '', rows: [], summary: null, mapMetric: 'cacah' };

export async function init(ctx) {
  ref = await loadRef('sksppi');
  state.tahun = ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Dashboard Monitoring</h1><p>Survei Khusus Studi Penyusunan Perubahan Inventori</p></div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Tahun:</label>
      <select class="form-select" id="m-tahun" style="width:130px">${options(ref.tahunOptions, state.tahun)}</select>
      <button class="btn btn-primary" id="m-refresh">${icon('refresh')}Refresh</button>
      <button class="btn btn-outline" id="m-xls">${icon('download')}Unduh Excel</button>
      <button class="btn btn-outline" id="m-pdf">${icon('pdf')}Unduh PDF</button>`)}
    <div class="g-hero">
      <section class="card map-card">
        <div class="card-h">
          <div><h2 class="card-t">Peta progres per kabupaten/kota</h2>
            <p class="card-s">Progress <span id="m-map-label">Pencacahan</span> SKSPPI · arahkan kursor ke wilayah untuk rincian</p></div>
          <div class="seg" id="m-map-seg" role="tablist"><button class="on" data-m="cacah">Pencacahan</button><button data-m="olah">Pengolahan</button></div>
        </div>
        <div id="m-map"></div>
        <div class="legend-wrap">${legendHtml()}</div>
      </section>
      <div class="stack" id="m-kpi"></div>
    </div>
    <div id="m-update" class="card" style="margin-top:14px;padding:12px 16px;display:none"></div>
    <div class="card" id="m-card" style="margin-top:14px">
      <div class="card-title">Tabel Monitoring per Kabupaten/Kota</div>
      <div class="legend-status" style="margin:8px 0 12px">
        <span><i class="ok"></i>Selesai (≥100%)</span>
        <span><i class="mid"></i>Dalam Proses (1–99%)</span>
        <span><i class="no"></i>Belum Dikerjakan (0%)</span>
      </div>
      <div id="m-table"></div>
    </div>`;

  ctx.content.querySelectorAll('#m-map-seg button').forEach((b) => b.addEventListener('click', () => {
    state.mapMetric = b.dataset.m;
    ctx.content.querySelectorAll('#m-map-seg button').forEach((x) => x.classList.toggle('on', x === b));
    ctx.content.querySelector('#m-map-label').textContent = b.dataset.m === 'olah' ? 'Pengolahan' : 'Pencacahan';
    renderMaps(ctx);
  }));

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
    renderUpdate(ctx, state.summary.lastUpdate);
    renderMaps(ctx);
  } catch (e) { toast(`Gagal memuat monitoring: ${e.message}`, 'error'); }
}

// Card "Terakhir Update" terpisah dari tabel (desain sama dengan SKLNPT).
function renderUpdate(ctx, lastUpdate) {
  const el = ctx.content.querySelector('#m-update');
  el.style.display = 'block';
  el.innerHTML = lastUpdate
    ? `<span class="upd-chip"><span class="upd-ico">${icon('clock', 18)}</span><span class="upd-text"><span class="upd-label">Terakhir Update</span><b>${escapeHtml(lastUpdate)}</b></span></span>`
    : '<span style="color:var(--text-2)">Belum ada data untuk tahun ini</span>';
}

// Persentase dihitung dari target dan realisasi (2 desimal). Nilai tersimpan tidak diubah.
const pctOfRow = (r, kind) => (kind === 'C'
  ? persenOf(r.realisasi_pencacahan, r.target_pencacahan)
  : persenOf(r.realisasi_pengolahan, r.target_pengolahan));

function renderKpi(ctx) {
  const s = state.summary;
  const pc = persenOf(s.realisasiPencacahan, s.targetPencacahan);
  const po = persenOf(s.realisasiPengolahan, s.targetPengolahan);
  ctx.content.querySelector('#m-kpi').innerHTML = [
    progressKpiHtml({ label: '% Pencacahan', value: formatPersen2(pc), pct: pc,
      note: `Realisasi <b class="num">${formatAngka(s.realisasiPencacahan)}</b> dari target <b class="num">${formatAngka(s.targetPencacahan)}</b><br>se-Kalimantan Tengah` }),
    progressKpiHtml({ label: '% Pengolahan', value: formatPersen2(po), pct: po,
      note: `Realisasi <b class="num">${formatAngka(s.realisasiPengolahan)}</b> dari target <b class="num">${formatAngka(s.targetPengolahan)}</b><br>se-Kalimantan Tengah` }),
  ].join('');
}

function renderTable(ctx) {
  const pctCell = (v) => `<td><span class="badge ${badgeClassPersen(v)}">${formatPersen2(v)}</span></td>`;
  const rows = state.rows.map((r) => `<tr>
    <td>${escapeHtml(r.kode_kab)}</td><td class="td-left">${escapeHtml(r.nama_kab)}</td>
    <td class="num">${formatAngka(r.target_pencacahan)}</td><td class="num">${formatAngka(r.realisasi_pencacahan)}</td>
    ${pctCell(pctOfRow(r, 'C'))}
    <td class="num">${formatAngka(r.target_pengolahan)}</td><td class="num">${formatAngka(r.realisasi_pengolahan)}</td>
    ${pctCell(pctOfRow(r, 'O'))}
    <td>${rowActions([{ act: 'edit', label: 'Edit', icon: 'edit', cls: 'btn-act btn-act-edit' }], r.kode_kab)}</td></tr>`);
  const s = state.summary;
  rows.push(`<tr style="background:var(--primary-soft);font-weight:700"><td colspan="2">TOTAL</td>
    <td class="num">${formatAngka(s.targetPencacahan)}</td><td class="num">${formatAngka(s.realisasiPencacahan)}</td>${pctCell(persenOf(s.realisasiPencacahan, s.targetPencacahan))}
    <td class="num">${formatAngka(s.targetPengolahan)}</td><td class="num">${formatAngka(s.realisasiPengolahan)}</td>${pctCell(persenOf(s.realisasiPengolahan, s.targetPengolahan))}<td></td></tr>`);
  ctx.content.querySelector('#m-table').innerHTML = table([
    { label: 'Kode' }, { label: 'Kabupaten/Kota' }, { label: 'Target Pencacahan' }, { label: 'Realisasi Pencacahan' },
    { label: '% Pencacahan' }, { label: 'Target Pengolahan' }, { label: 'Realisasi Pengolahan' }, { label: '% Pengolahan' },
    { label: 'Aksi', align: 'center' },
  ], rows, { id: 'm-data-table', cls: 'tbl-monitoring' });
}

function renderMaps(ctx) {
  const kind = state.mapMetric === 'olah' ? 'O' : 'C';
  renderProgressMap(ctx.content.querySelector('#m-map'), state.rows.map((r) => ({
    nama: r.nama_kab, p: pctOfRow(r, kind),
    rowsTip: [
      ['Pencacahan', `${r.realisasi_pencacahan}/${r.target_pencacahan} · ${formatPersen2(pctOfRow(r, 'C'))}`],
      ['Pengolahan', `${r.realisasi_pengolahan}/${r.target_pengolahan} · ${formatPersen2(pctOfRow(r, 'O'))}`],
    ],
  })));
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
