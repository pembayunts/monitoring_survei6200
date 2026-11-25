// ============================================================
// sklnpt/js/dashboard.js — Menu 1: Dashboard Monitoring SKLNPT
// Mengikuti loadDashboard, renderMonitoringTable, renderChoroplethMaps,
// openEditMonitoring, saveEditMonitoring di JS.html asli.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka, badgeClassPersen, formatPersen2, persenOf } from '/shared/js/helpers.js';
import { options, filterBar, field, input, readValues, rowActions, onRowAction, triwulanList } from '/shared/js/forms.js';
import { openModal, toast } from '/shared/js/ui.js';
import { exportTableToExcel, exportElementToPdf } from '/shared/js/export.js';
import { icon } from '/shared/js/icons.js';
import { emptyRow } from '/shared/js/empty.js';
import { renderProgressMap, legendHtml } from '/shared/js/kmap.js';
import { progressKpiHtml, countKpiHtml } from '/shared/js/kpi.js';

const DEFAULT_TAHUN = '2026';
const DEFAULT_TRIWULAN = 'Tambahan';
let state = { tahun: DEFAULT_TAHUN, triwulan: DEFAULT_TRIWULAN, rows: [], periode: null, mapMetric: 'cacah' };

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
      <button class="btn btn-primary" id="dash-refresh">${icon('refresh')}Refresh</button>
      <button class="btn btn-outline" id="dash-xls">${icon('download')}Export Excel</button>
      <button class="btn btn-outline" id="dash-pdf">${icon('pdf')}Export PDF</button>`)}
    <div class="g-hero">
      <section class="card map-card">
        <div class="card-h">
          <div><h2 class="card-t">Peta progres per kabupaten/kota</h2>
            <p class="card-s">Progress <span id="dash-map-label">Pencacahan</span> SKLNPT · arahkan kursor ke wilayah untuk rincian</p></div>
          <div class="seg" id="dash-map-seg" role="tablist"><button class="on" data-m="cacah">Pencacahan</button><button data-m="olah">Pengolahan</button></div>
        </div>
        <div id="dash-map"></div>
        <div class="legend-wrap">${legendHtml()}</div>
      </section>
      <div class="stack" id="dash-stats"></div>
    </div>
    <div id="dash-update" class="card" style="margin-top:14px;padding:12px 16px;display:none"></div>
    <div class="card" id="dash-table-card" style="margin-top:14px">
      <div class="card-title" style="text-align:center;display:flex;align-items:center;justify-content:center;min-height:36px">Tabel Monitoring Per Kabupaten/Kota</div>
      <div class="legend-status" style="margin-bottom:12px">
        <span><i class="ok"></i>Selesai (≥100%)</span>
        <span><i class="mid"></i>Dalam Proses (1–99%)</span>
        <span><i class="no"></i>Belum Dikerjakan (0%)</span>
      </div>
      <div id="dash-table"></div>
      <p class="form-hint" style="margin-top:10px">Pencacahan: submitted by pencacah · Pengolahan: approved/completed by admin kab</p>
    </div>`;

  ctx.content.querySelectorAll('#dash-map-seg button').forEach((b) => b.addEventListener('click', () => {
    state.mapMetric = b.dataset.m;
    ctx.content.querySelectorAll('#dash-map-seg button').forEach((x) => x.classList.toggle('on', x === b));
    ctx.content.querySelector('#dash-map-label').textContent = b.dataset.m === 'olah' ? 'Pengolahan' : 'Pencacahan';
    drawMaps(ctx);
  }));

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
    exportElementToPdf(ctx.content.querySelector('#dash-table-card'), `Monitoring_SKLNPT_${state.tahun}_${state.triwulan}`, { fitWidth: true })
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
    ? `<span class="upd-chip"><span class="upd-ico">${icon('clock', 18)}</span><span class="upd-text"><span class="upd-label">Terakhir Update</span><b>${escapeHtml(lastUpdate)}</b></span></span>`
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
  const pc = persenOf(t.rc, t.tc);
  const po = persenOf(t.ro, t.to);
  ctx.content.querySelector('#dash-stats').innerHTML = [
    progressKpiHtml({ label: '% Pencacahan', value: formatPersen2(pc), pct: pc,
      note: `Realisasi <b class="num">${formatAngka(t.rc)}</b> dari target <b class="num">${formatAngka(t.tc)}</b><br>se-Kalimantan Tengah` }),
    progressKpiHtml({ label: '% Pengolahan', value: formatPersen2(po), pct: po,
      note: `Realisasi <b class="num">${formatAngka(t.ro)}</b> dari target <b class="num">${formatAngka(t.to)}</b><br>se-Kalimantan Tengah` }),
    countKpiHtml({ label: 'Fenomena SKLNPT', value: formatAngka(t.rf),
      note: `Target <b class="num">${formatAngka(t.tf)}</b> · ${state.rows.length} kabupaten/kota` }),
  ].join('');
}

function renderTable(ctx) {
  const p = state.periode || {};
  // Baris tanggal hanya berisi rentang periode, mis. "(15–30 November 2026)"
  const rentang = (sub) => (sub ? `<small style="font-weight:500">(${escapeHtml(sub)})</small>` : '');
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
      ${th(rentang(periodeLabel(p.pencacahan, state.tahun)), 'colspan="3"')}
      ${th(rentang(periodeLabel(p.pengolahan, state.tahun)), 'colspan="3"')}
      ${th(rentang(periodeLabel(p.fenomena, state.tahun)), 'colspan="3"')}
    </tr>
    <tr>
      ${th('Realisasi')}${th('Target')}${th('%')}
      ${th('Realisasi')}${th('Target')}${th('%')}
      ${th('Realisasi')}${th('Target')}${th('%')}
    </tr>
  </thead>`;

  const pctCell = (v) => `<td><span class="badge ${badgeClassPersen(v)}">${formatPersen2(v)}</span></td>`;
  const rowsHtml = state.rows.map((d) => {
    const pC = persenOf(d.realisasiCacah, d.targetCacah);
    const pO = persenOf(d.realisasiOlah, d.targetOlah);
    const pF = persenOf(d.realisasiFenomena, d.targetFenomena);
    const ket = d.jumlahFenomena ? `${d.jumlahFenomena} jenis lembaga` : '—';
    return `<tr>
      <td>${escapeHtml(d.kode)}</td><td class="td-left">${escapeHtml(d.kabupaten)}</td>
      <td class="num">${formatAngka(d.realisasiCacah)}</td><td class="num">${formatAngka(d.targetCacah)}</td>
      ${pctCell(pC)}
      <td class="num">${formatAngka(d.realisasiOlah)}</td><td class="num">${formatAngka(d.targetOlah)}</td>
      ${pctCell(pO)}
      <td class="num">${formatAngka(d.realisasiFenomena)}</td><td class="num">${formatAngka(d.targetFenomena)}</td>
      ${pctCell(pF)}
      <td>${d.jumlahFenomena ? `<span class="ket-chip">${escapeHtml(ket)}</span>` : `<span class="ket-dash">${escapeHtml(ket)}</span>`}</td>
      <td>${rowActions([{ act: 'edit', label: 'Edit', icon: 'edit', cls: 'btn-act btn-act-edit' }], d.kode)}</td>
    </tr>`;
  });
  const t = totals(state.rows);
  const tC = persenOf(t.rc, t.tc);
  const tO = persenOf(t.ro, t.to);
  const tF = persenOf(t.rf, t.tf);
  rowsHtml.push(`<tr style="background:var(--primary-soft);font-weight:700">
    <td colspan="2">TOTAL</td>
    <td class="num">${formatAngka(t.rc)}</td><td class="num">${formatAngka(t.tc)}</td>${pctCell(tC)}
    <td class="num">${formatAngka(t.ro)}</td><td class="num">${formatAngka(t.to)}</td>${pctCell(tO)}
    <td class="num">${formatAngka(t.rf)}</td><td class="num">${formatAngka(t.tf)}</td>${pctCell(tF)}
    <td></td><td></td></tr>`);

  const body = state.rows.length
    ? rowsHtml.join('')
    : emptyRow(13, { sub: 'Data monitoring untuk periode ini belum tersedia.' }) + rowsHtml.slice(-1).join('');
  ctx.content.querySelector('#dash-table').innerHTML = `<div class="table-wrap"><table class="table tbl-monitoring" id="dash-monitoring-table">
    ${thead}<tbody>${body}</tbody></table></div>`;
}

function drawMaps(ctx) {
  // Peta memakai persentase asli (bukan dibulatkan) agar warna sesuai progres sebenarnya
  const olah = state.mapMetric === 'olah';
  renderProgressMap(ctx.content.querySelector('#dash-map'), state.rows.map((d) => {
    const pc = persenOf(d.realisasiCacah, d.targetCacah), po = persenOf(d.realisasiOlah, d.targetOlah);
    return {
      nama: d.kabupaten, p: olah ? po : pc,
      rowsTip: [
        ['Pencacahan', `${d.realisasiCacah}/${d.targetCacah} · ${formatPersen2(pc)}`],
        ['Pengolahan', `${d.realisasiOlah}/${d.targetOlah} · ${formatPersen2(po)}`],
        ['Fenomena', `${d.realisasiFenomena}/${d.targetFenomena}`],
      ],
    };
  }));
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
