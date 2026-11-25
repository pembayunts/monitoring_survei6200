// ============================================================
// sklnpt/js/sampel.js — Menu 2: Sampel SKLNPT
// Mengikuti loadSampel, renderSampelTable, renderSampelStats,
// renderRekapSampel, openAddSampel, saveSampel, deleteSampelByRow di JS.html.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction, triwulanList } from '/shared/js/forms.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { exportRowsToExcel } from '/shared/js/export.js';
import { formatPersen2 } from '/shared/js/helpers.js';
import { icon } from '/shared/js/icons.js';

const DEFAULT_TAHUN = '2026';
const DEFAULT_TRIWULAN = 'Tambahan';
let ref = null;
// pageSize 0 = tampilkan semua baris
let state = { tahun: DEFAULT_TAHUN, triwulan: DEFAULT_TRIWULAN, kode: '', search: '', rows: [], stats: null, page: 1, pageSize: 10 };
const SIZE_OPTIONS = [{ v: '10', l: '10 baris' }, { v: '20', l: '20 baris' }, { v: '50', l: '50 baris' }, { v: 'all', l: 'Semua baris' }];

export async function init(ctx) {
  ref = await loadRef('sklnpt');
  const years = ref.tahunOptions;
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Sampel SKLNPT</h1><p>Daftar sampel LNPRT</p></div>
    ${filterBar(`
      <select class="form-select" id="s-tahun" style="width:120px">${options(years, state.tahun)}</select>
      <select class="form-select" id="s-triwulan" style="width:150px"></select>
      <select class="form-select" id="s-kab" style="width:220px">${kabOptions(ref.kabupatenMonitoring, '', 'Semua Kab/Kota')}</select>
      <input class="form-control" id="s-search" type="text" placeholder="Cari nama LNPRT..." style="width:200px">
      <button class="btn btn-primary" id="s-add">${icon('plus')}Tambah Sampel</button>
      <button class="btn btn-outline" id="s-refresh">${icon('refresh')}Refresh</button>
      <button class="btn btn-outline" id="s-xls">${icon('download')}Download Excel</button>`)}
    <div class="sampel-layout">
      <div class="card">
        <div class="card-title">Daftar Sampel <span id="s-total" class="badge badge-primary" style="margin-left:6px"></span></div>
        <div id="s-table"></div>
        <div id="s-pager" class="pager"></div>
      </div>
      <div class="sampel-side">
        <div class="card"><div class="card-title">Per Kabupaten</div><div id="s-kab-stats" class="small-list"></div></div>
        <div class="card"><div class="card-title">Per Jenis LNPRT</div><div id="s-jenis-stats" class="small-list"></div></div>
      </div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-title">Rekapitulasi Target vs Realisasi Sampel per Kabupaten/Kota
        <span id="s-rekap-label" class="form-hint" style="margin-left:8px"></span></div>
      <div id="s-rekap-kab"></div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-title">Rekapitulasi Target vs Realisasi — Selisih Statistik</div>
      <div id="s-rekap-prov"></div>
    </div>`;

  const triEl = ctx.content.querySelector('#s-triwulan');
  const tahunEl = ctx.content.querySelector('#s-tahun');
  const syncTri = () => {
    triEl.innerHTML = options(triwulanList(tahunEl.value), state.triwulan);
    if (!triwulanList(tahunEl.value).includes(state.triwulan)) triEl.value = 'Triwulan IV';
    state.triwulan = triEl.value;
  };
  syncTri();
  tahunEl.addEventListener('change', () => { state.tahun = tahunEl.value; state.page = 1; syncTri(); load(ctx); });
  triEl.addEventListener('change', () => { state.triwulan = triEl.value; state.page = 1; load(ctx); });
  ctx.content.querySelector('#s-kab').addEventListener('change', (e) => { state.kode = e.target.value; state.page = 1; load(ctx); });

  let timer = null;
  ctx.content.querySelector('#s-search').addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.search = e.target.value.trim(); state.page = 1; load(ctx); }, 300);
  });
  ctx.content.querySelector('#s-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#s-add').addEventListener('click', () => openForm(ctx, null));
  ctx.content.querySelector('#s-xls').addEventListener('click', () => {
    // Excel berisi seluruh data sampel yang difilter (bukan hanya halaman yang tampil)
    exportRowsToExcel(state.rows.map((r) => ({
      Tahun: r.tahun, Triwulan: r.triwulan, NUS: r.nus, 'Kabupaten/Kota': r.kabupaten,
      'Nama LNPRT': r.namaLNPRT, 'Jenis LNPRT': r.jenisLembaga, Status: r.statusSampel, Keterangan: r.keterangan,
    })), 'Sampel_SKLNPT', 'Sampel')
      .catch((e) => toast(e.message, 'error'));
  });

  onRowAction(ctx.content.querySelector('#s-table'), {
    edit: (row) => openForm(ctx, state.rows.find((r) => r.rowNumber === row)),
    del: (row) => removeRow(ctx, row),
  });

  await load(ctx);
}

async function load(ctx) {
  try {
    const q = { tahun: state.tahun, triwulan: state.triwulan, kode: state.kode, search: state.search };
    const res = await api('/api/sklnpt/sampel', { query: q });
    state.rows = res.data;
    state.stats = res.stats;
    render(ctx);
  } catch (e) {
    toast(`Gagal memuat sampel: ${e.message}`, 'error');
  }
}

// Kolom Tahun, NUS, Status, dan Aksi rata tengah; kolom lain rata kiri.
function renderSampelRows(ctx) {
  const total = state.rows.length;
  const size = state.pageSize;
  const pages = size ? Math.max(1, Math.ceil(total / size)) : 1;
  if (state.page > pages) state.page = pages;
  const start = size ? (state.page - 1) * size : 0;
  const pageRows = size ? state.rows.slice(start, start + size) : state.rows;

  const rows = pageRows.map((r) => `<tr>
      <td class="tc">${escapeHtml(r.tahun)}</td><td>${escapeHtml(r.triwulan)}</td><td class="tc">${escapeHtml(r.nus)}</td>
      <td class="wrap">${escapeHtml(r.kabupaten)}</td><td class="wrap">${escapeHtml(r.namaLNPRT)}</td><td class="wrap">${escapeHtml(r.jenisLembaga)}</td>
      <td class="tc"><span class="badge ${r.statusSampel === 'Aktif' ? 'badge-success' : 'badge-warning'}">${escapeHtml(r.statusSampel)}</span></td>
      <td class="wrap ket-cell"><span class="ket-text">${escapeHtml(r.keterangan)}</span></td>
      <td class="tc">${rowActions([{ act: 'edit', label: 'Edit' }, { act: 'del', label: 'Hapus' }], r.rowNumber)}</td>
    </tr>`);
  ctx.content.querySelector('#s-table').innerHTML = table(
    [{ label: 'Tahun' }, { label: 'Triwulan' }, { label: 'NUS' }, { label: 'Kabupaten/Kota' }, { label: 'Nama LNPRT' },
      { label: 'Jenis LNPRT' }, { label: 'Status' }, { label: 'Keterangan' }, { label: 'Aksi' }],
    rows, { id: 's-data-table', cls: 'tbl-sampel', widths: ['72px', '110px', '64px', '170px', null, '190px', '96px', null, '176px'], filtered: !!(state.kode || state.search),
      empty: state.kode || state.search ? null : 'Belum ada data sampel untuk periode ini.' });

  // Pilihan jumlah baris dan navigasi halaman
  const sizeOpts = SIZE_OPTIONS.map((o) => `<option value="${o.v}"${(o.v === 'all' ? 0 : Number(o.v)) === size ? ' selected' : ''}>${o.l}</option>`).join('');
  ctx.content.querySelector('#s-pager').innerHTML = `
    <div class="pager-size"><label for="s-size">Tampilkan</label><select class="form-select" id="s-size" style="width:auto">${sizeOpts}</select></div>
    <div class="pager-nav">
      <button class="btn btn-outline btn-sm" id="s-prev" ${state.page <= 1 || !size ? 'disabled' : ''}>‹ Sebelumnya</button>
      <span class="form-hint">Halaman ${size ? state.page : 1} dari ${pages} · ${formatAngka(total)} data</span>
      <button class="btn btn-outline btn-sm" id="s-next" ${!size || state.page >= pages ? 'disabled' : ''}>Berikutnya ›</button>
    </div>`;
  ctx.content.querySelector('#s-size').addEventListener('change', (e) => {
    state.pageSize = e.target.value === 'all' ? 0 : Number(e.target.value);
    state.page = 1;
    renderSampelRows(ctx);
  });
  ctx.content.querySelector('#s-prev').addEventListener('click', () => { state.page -= 1; renderSampelRows(ctx); });
  ctx.content.querySelector('#s-next').addEventListener('click', () => { state.page += 1; renderSampelRows(ctx); });
}

function render(ctx) {
  ctx.content.querySelector('#s-total').textContent = formatAngka(state.stats.total);
  renderSampelRows(ctx);

  const list = (obj) => Object.keys(obj).sort().map((k) =>
    `<div class="small-row"><span>${escapeHtml(k)}</span><b>${formatAngka(obj[k])}</b></div>`).join('') || '<div class="form-hint">Tidak ada data</div>';
  ctx.content.querySelector('#s-kab-stats').innerHTML = list(state.stats.byKabupaten);
  ctx.content.querySelector('#s-jenis-stats').innerHTML = list(state.stats.byJenis);
  renderRekap(ctx);
}

// Rekap target vs realisasi per kab (kolom = jenis LNPRT), dihitung dari data sampel periode ini.
function renderRekap(ctx) {
  const jenis = Object.keys(ref.sampelTargetKab);
  const real = {};
  ref.kabupatenMonitoring.forEach((k) => { real[k.nama] = {}; });
  state.rows.forEach((r) => {
    real[r.kabupaten] = real[r.kabupaten] || {};
    real[r.kabupaten][r.jenisLembaga] = (real[r.kabupaten][r.jenisLembaga] || 0) + 1;
  });
  ctx.content.querySelector('#s-rekap-label').textContent = `Periode: ${state.triwulan} ${state.tahun}`;

  const head = `<tr><th>Kabupaten/Kota</th>${jenis.map((j) => `<th>${escapeHtml(j)}</th>`).join('')}</tr>`;
  const targetRow = `<tr style="background:var(--primary-soft);font-weight:700"><td>TARGET</td>${jenis.map((j) => `<td class="num">${ref.sampelTargetKab[j]}</td>`).join('')}</tr>`;
  const body = ref.kabupatenMonitoring.map((k) => `<tr><td>${escapeHtml(k.nama)}</td>${jenis.map((j) => {
    const v = (real[k.nama] || {})[j] || 0;
    const t = ref.sampelTargetKab[j];
    const cls = v >= t ? 'badge-success' : v > 0 ? 'badge-warning' : 'badge-danger';
    return `<td class="num"><span class="badge ${cls}">${v}/${t}</span></td>`;
  }).join('')}</tr>`).join('');
  ctx.content.querySelector('#s-rekap-kab').innerHTML = `<div class="table-wrap"><table class="table tbl-rekap"><thead>${head}</thead><tbody>${targetRow}${body}</tbody></table></div>`;

  // Rumus sama dengan renderRekapSampel di GAS: persentase terhadap total target / total realisasi provinsi
  const totalTarget = jenis.reduce((s, j) => s + ref.sampelTargetProvinsi[j], 0);
  const perJenis = {};
  jenis.forEach((j) => { perJenis[j] = state.rows.filter((r) => r.jenisLembaga === j).length; });
  const totalReal = Object.values(perJenis).reduce((a, b) => a + b, 0);
  // Nilai persen dihitung seperti sebelumnya (dua desimal); hanya tampilannya yang memakai koma.
  const provRows = jenis.map((j) => {
    const target = ref.sampelTargetProvinsi[j];
    const realisasi = perJenis[j] || 0;
    const pctTarget = ((target / totalTarget) * 100).toFixed(2);
    const pctReal = totalReal > 0 ? ((realisasi / totalReal) * 100).toFixed(2) : '0.00';
    const selisih = Number(pctReal) - Number(pctTarget);
    const abs = Math.abs(selisih);
    const warna = abs === 0 ? 'var(--success)' : abs < 5 ? 'var(--warning)' : 'var(--danger)';
    return `<tr><td>${escapeHtml(j)}</td><td>${target}</td><td>${formatPersen2(Number(pctTarget))}</td>
      <td>${realisasi}</td><td>${formatPersen2(Number(pctReal))}</td>
      <td style="color:${warna};font-weight:700">${selisih > 0 ? '+' : ''}${formatPersen2(selisih).replace('%', '')}%</td></tr>`;
  }).join('');
  ctx.content.querySelector('#s-rekap-prov').innerHTML = `<div class="table-wrap"><table class="table tbl-rekap">
    <thead><tr><th>Jenis LNPRT</th><th>Target Provinsi</th><th>Persentase Target</th><th>Realisasi</th><th>Persentase Realisasi</th><th>Selisih</th></tr></thead>
    <tbody>${provRows}</tbody></table></div>`;
}

function formSampel(row) {
  const r = row || {};
  return `<div class="form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
    ${field('Tahun', select('f-tahun', options(ref.tahunOptions, r.tahun || state.tahun)), { required: true })}
    ${field('Triwulan', select('f-triwulan', options(triwulanList(r.tahun || state.tahun), r.triwulan || state.triwulan)), { required: true })}
  </div>
  ${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupatenMonitoring, r.kode || '', '-- Pilih --')), { required: true })}
  ${field('NUS', input('f-nus', { value: row ? r.nus : 'Otomatis', disabled: true }), { hint: 'Diisi otomatis, urut per tahun dan triwulan. Triwulan Tambahan mulai dari 145.' })}
  ${field('Nama LNPRT', input('f-nama', { value: r.namaLNPRT || '', placeholder: 'Nama LNPRT' }), { required: true })}
  ${field('Jenis LNPRT', select('f-jenis', options(ref.jenisLembaga, r.jenisLembaga || '')), { required: true })}
  ${field('Status Sampel', select('f-status', options(ref.statusSampel, r.statusSampel || 'Aktif')))}
  ${field('Keterangan', textarea('f-ket', r.keterangan || '', { rows: 2 }))}`;
}

function openForm(ctx, row) {
  const editing = !!row;
  const m = openModal({
    title: editing ? 'Edit Sampel' : 'Tambah Sampel',
    bodyHtml: formSampel(row),
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  // Ubah triwulan saat tahun diganti di dalam modal
  m.body.querySelector('#f-tahun').addEventListener('change', (e) => {
    m.body.querySelector('#f-triwulan').innerHTML = options(triwulanList(e.target.value), 'Triwulan I');
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-tahun', 'f-triwulan', 'f-kab', 'f-nama', 'f-jenis', 'f-status', 'f-ket']);
    try {
      await api('/api/sklnpt/sampel', {
        method: 'POST',
        body: {
          action: editing ? 'update' : 'add',
          rowNumber: editing ? row.rowNumber : undefined,
          tahun: v['f-tahun'], triwulan: v['f-triwulan'], kode: v['f-kab'],
          namaLNPRT: v['f-nama'], jenisLembaga: v['f-jenis'], statusSampel: v['f-status'], keterangan: v['f-ket'],
        },
      });
      m.close();
      toast(editing ? 'Data sampel diperbarui.' : 'Sampel berhasil ditambahkan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, rowNumber) {
  const ok = await confirmDialog('Hapus data sampel ini? Nomor urut (NUS) akan diurutkan ulang.');
  if (!ok) return;
  try {
    await api('/api/sklnpt/sampel', { method: 'POST', body: { action: 'delete', rowNumber } });
    toast('Data sampel dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
