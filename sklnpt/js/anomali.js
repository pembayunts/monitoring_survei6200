// ============================================================
// sklnpt/js/anomali.js — Menu 5: Pengecekan Anomali SKLNPT
// Dua tab: Anomali Provinsi dan Anomali Pusat (struktur form berbeda).
// Mengikuti loadAnomali, renderAnomaliTable, renderAnomaliSummary,
// openAddAnomali, saveAnomali, openTindakLanjut, saveTindakLanjut di JS.html.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction, triwulanList, linkFasihHtml } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { exportRowsToExcel } from '/shared/js/export.js';
import { paginate, renderPager } from '/shared/js/pager.js';

let ref = null;
let state = { tab: 'provinsi', tahun: '2026', triwulan: 'Tambahan', kode: '', status: '', rows: [], stats: null, perKab: {}, page: 1, pageSize: 10 };

const badge = (s) => {
  const cls = s === 'Selesai' ? 'badge-success' : s === 'Proses' ? 'badge-warning' : 'badge-danger';
  return `<span class="badge ${cls}">${escapeHtml(s)}</span>`;
};

export async function init(ctx) {
  ref = await loadRef('sklnpt');
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Anomali</h1><p>Monitoring dan tindak lanjut anomali data SKLNPT</p></div>
    <div class="tab-bar" style="display:flex;gap:8px;margin-bottom:16px">
      <button class="btn btn-outline" data-tab="provinsi">Anomali Provinsi</button>
      <button class="btn btn-outline" data-tab="pusat">Anomali Pusat</button>
    </div>
    ${filterBar(`
      <select class="form-select" id="an-tahun" style="width:120px">${options(ref.tahunOptions, state.tahun)}</select>
      <select class="form-select" id="an-triwulan" style="width:150px"></select>
      <select class="form-select" id="an-kab-sel" style="width:220px">${kabOptions(ref.kabupatenMonitoring, '', 'Semua Kab/Kota')}</select>
      <select class="form-select" id="an-status" style="width:200px">${options(ref.statusTindakLanjut, '', { placeholder: 'Semua Status' })}</select>
      <button class="btn btn-primary" id="an-add">${icon('plus')}Tambah Anomali</button>
      <button class="btn btn-outline" id="an-xls">${icon('download')}Download Excel</button>
      <button class="btn btn-outline" id="an-refresh">${icon('refresh')}Refresh</button>`)}
    <div class="stat-grid" id="an-stats"></div>
    <div class="card" style="margin-top:14px"><div class="card-title">Jumlah Anomali per Kabupaten/Kota
      <span class="form-hint" style="margin-left:8px">■ Belum TL &nbsp;■ Proses &nbsp;■ Selesai</span></div>
      <div id="an-kab"></div></div>
    <div class="card" style="margin-top:14px"><div class="card-title" id="an-title">Daftar Anomali Provinsi</div>
      <div id="an-table"></div>
      <div id="an-pager" class="pager"></div></div>`;

  const tahunEl = ctx.content.querySelector('#an-tahun');
  const triEl = ctx.content.querySelector('#an-triwulan');
  const syncTri = () => {
    triEl.innerHTML = options(triwulanList(tahunEl.value), state.triwulan);
    if (!triwulanList(tahunEl.value).includes(state.triwulan)) triEl.value = 'Triwulan IV';
    state.triwulan = triEl.value;
  };
  syncTri();
  // Mengganti filter kembali ke halaman 1; filter lain tetap
  const reset = () => { state.page = 1; load(ctx); };
  tahunEl.addEventListener('change', () => { state.tahun = tahunEl.value; syncTri(); reset(); });
  triEl.addEventListener('change', () => { state.triwulan = triEl.value; reset(); });
  ctx.content.querySelector('#an-kab-sel').addEventListener('change', (e) => { state.kode = e.target.value; reset(); });
  ctx.content.querySelector('#an-status').addEventListener('change', (e) => { state.status = e.target.value; reset(); });
  ctx.content.querySelector('#an-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#an-add').addEventListener('click', () => openForm(ctx, null));
  ctx.content.querySelector('#an-xls').addEventListener('click', () => {
    // Excel berisi seluruh data yang difilter, bukan hanya halaman yang tampil
    const pusat = state.tab === 'pusat';
    const data = state.rows.map((r) => (pusat ? {
      Tahun: r.tahun, Triwulan: r.triwulan, NUS: r.nus, 'Kab/Kota': r.kabupaten, 'Nama LNPRT': r.namaLNPRT,
      'Kode Anomali': r.kodeAnomali, Penjelasan: r.penjelasan, 'Tindak Lanjut': r.tindakan, 'Jawaban TL': r.jawabanTL, Status: r.statusTindakLanjut,
    } : {
      Tahun: r.tahun, Triwulan: r.triwulan, NUS: r.nus, 'Kab/Kota': r.kabupaten, 'Nama Sampel': r.namaLNPRT,
      'Keterangan Anomali': r.penjelasan, 'Jawaban Tindak Lanjut': r.jawabanTL, Status: r.statusTindakLanjut,
    }));
    exportRowsToExcel(data, pusat ? 'Anomali_Pusat' : 'Anomali_Provinsi', pusat ? 'Anomali Pusat' : 'Anomali Provinsi')
      .catch((e) => toast(e.message, 'error'));
  });
  ctx.content.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    state.tab = b.dataset.tab; state.status = '';
    ctx.content.querySelector('#an-status').value = '';
    reset();
  }));
  onRowAction(ctx.content.querySelector('#an-table'), {
    tl: (row) => openTindakLanjut(ctx, state.rows.find((r) => r.rowNumber === row)),
    del: (row) => removeRow(ctx, row),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const res = await api('/api/sklnpt/anomali', { query: {
      tab: state.tab, tahun: state.tahun, triwulan: state.triwulan, kode: state.kode, status: state.status,
    } });
    state.rows = res.data;
    state.stats = res.stats;
    state.perKab = res.perKab;
    ctx.content.querySelectorAll('[data-tab]').forEach((b) => {
      b.className = b.dataset.tab === state.tab ? 'btn btn-primary' : 'btn btn-outline';
    });
    ctx.content.querySelector('#an-title').textContent =
      state.tab === 'pusat' ? 'Daftar Anomali Pusat' : 'Daftar Anomali Provinsi';
    renderStats(ctx);
    renderKab(ctx);
    renderTable(ctx);
  } catch (e) { toast(`Gagal memuat anomali: ${e.message}`, 'error'); }
}

function renderStats(ctx) {
  const s = state.stats;
  const cards = [['Total Anomali', s.total], ['Belum Ditindaklanjuti', s.belum], ['Proses', s.proses], ['Selesai', s.selesai]];
  ctx.content.querySelector('#an-stats').innerHTML = cards.map(([l, v]) =>
    `<div class="stat"><div class="stat-label">${l}</div><div class="stat-value">${formatAngka(v)}</div></div>`).join('');
}

function renderKab(ctx) {
  const max = Math.max(1, ...Object.values(state.perKab).map((x) => x.total));
  const bars = ref.kabupatenMonitoring.map((k) => {
    const x = state.perKab[k.kode] || { total: 0, belum: 0, proses: 0, selesai: 0 };
    const w = (n) => `${(n / max) * 100}%`;
    return `<div style="display:grid;grid-template-columns:180px 1fr 40px;gap:10px;align-items:center;margin-bottom:6px">
      <span style="font-size:12.5px">${escapeHtml(k.nama)}</span>
      <div style="display:flex;height:12px;background:var(--gray-light);border-radius:6px;overflow:hidden">
        <div style="width:${w(x.belum)};background:#C62828"></div>
        <div style="width:${w(x.proses)};background:#F9A825"></div>
        <div style="width:${w(x.selesai)};background:#2E7D32"></div></div>
      <b style="font-size:12.5px">${x.total}</b></div>`;
  }).join('');
  ctx.content.querySelector('#an-kab').innerHTML = bars;
}

function renderTable(ctx) {
  let columns;
  let rows;
  if (state.tab === 'pusat') {
    columns = [{ label: 'Tahun' }, { label: 'Triwulan' }, { label: 'NUS' }, { label: 'Kab/Kota' }, { label: 'Nama LNPRT' }, { label: 'Link Fasih-SM', align: 'center' },
      { label: 'Kode Anomali' }, { label: 'Penjelasan' }, { label: 'Tindak Lanjut' }, { label: 'Jawaban TL' },
      { label: 'Status' }, { label: 'Aksi', align: 'center' }];
    rows = state.rows.map((r) => `<tr>
      <td>${escapeHtml(r.tahun)}</td><td>${escapeHtml(r.triwulan)}</td><td>${escapeHtml(r.nus)}</td>
      <td>${escapeHtml(r.kabupaten)}</td><td class="wrap">${escapeHtml(r.namaLNPRT)}</td><td class="ctr">${linkFasihHtml(r.linkFasih)}</td><td>${escapeHtml(r.kodeAnomali)}</td>
      <td class="wrap">${escapeHtml(r.penjelasan)}</td><td>${escapeHtml(r.tindakan)}</td><td class="wrap">${escapeHtml(r.jawabanTL)}</td>
      <td>${badge(r.statusTindakLanjut)}</td>
      <td>${rowActions([{ act: 'tl', label: 'Tindak Lanjut', cls: 'btn-primary' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.rowNumber)}</td></tr>`);
  } else {
    columns = [{ label: 'Tahun' }, { label: 'Triwulan' }, { label: 'NUS' }, { label: 'Kab/Kota' }, { label: 'Nama Sampel' }, { label: 'Link Fasih-SM', align: 'center' },
      { label: 'Keterangan Anomali' }, { label: 'Jawaban Tindak Lanjut' }, { label: 'Status' }, { label: 'Aksi', align: 'center' }];
    rows = state.rows.map((r) => `<tr>
      <td>${escapeHtml(r.tahun)}</td><td>${escapeHtml(r.triwulan)}</td><td>${escapeHtml(r.nus)}</td>
      <td>${escapeHtml(r.kabupaten)}</td><td class="wrap">${escapeHtml(r.namaLNPRT)}</td><td class="ctr">${linkFasihHtml(r.linkFasih)}</td><td class="wrap">${escapeHtml(r.penjelasan)}</td>
      <td class="wrap">${escapeHtml(r.jawabanTL)}</td><td>${badge(r.statusTindakLanjut)}</td>
      <td>${rowActions([{ act: 'tl', label: 'Tindak Lanjut', cls: 'btn-primary' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.rowNumber)}</td></tr>`);
  }
  // Pilihan jumlah baris dan halaman; data yang tampil selalu mengikuti filter yang aktif
  const pg = paginate(rows, state.page, state.pageSize);
  state.page = pg.page;
  ctx.content.querySelector('#an-table').innerHTML = table(columns, pg.rows, { id: 'an-data-table', filtered: !!(state.kode || state.status), empty: state.kode || state.status ? null : 'Belum ada data anomali untuk periode ini.' });
  // Revisi: isi kolom tertentu tengah vertikal (horizontal tetap sesuai kolom)
  const VMID = new Set(['Tahun', 'Triwulan', 'NUS', 'Kab/Kota', 'Link Fasih-SM', 'Status', 'Aksi']);
  const vmidIdx = columns.map((c) => VMID.has(c.label));
  ctx.content.querySelectorAll('#an-data-table tbody tr').forEach((tr) => {
    [...tr.children].forEach((td, k) => { if (vmidIdx[k]) td.classList.add('vmid'); });
  });
  renderPager(ctx.content.querySelector('#an-pager'), {
    total: pg.total, page: pg.page, pages: pg.pages, size: state.pageSize,
    onChange: ({ page, size }) => { state.page = page; state.pageSize = size; renderTable(ctx); },
  });
}

function formAnomali(tab, r) {
  if (tab === 'provinsi') {
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Tahun', select('f-tahun', options(ref.tahunOptions, r.tahun || state.tahun)))}
        ${field('Triwulan', select('f-triwulan', options(triwulanList(r.tahun || state.tahun), r.triwulan || state.triwulan)))}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('NUS', input('f-nus', { value: r.nus || '', placeholder: 'Nomor Unit Sampel' }), { required: true })}
        ${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupatenMonitoring, r.kode || '', '-- Pilih --')), { required: true })}
      </div>
      ${field('Nama Sampel', input('f-nama', { value: r.namaLNPRT || '', placeholder: 'Nama LNPRT / sampel' }), { required: true })}
      ${field('Keterangan Anomali', textarea('f-penjelasan', r.penjelasan || '', { rows: 3, placeholder: 'Jelaskan keterangan anomali yang ditemukan...' }))}
      ${field('Link Fasih-SM', input('f-link', { type: 'url', value: r.linkFasih || '', placeholder: 'https://...' }))}`;
  }
  return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Tahun', select('f-tahun', options(ref.tahunOptions, r.tahun || state.tahun)))}
      ${field('Triwulan', select('f-triwulan', options(triwulanList(r.tahun || state.tahun), r.triwulan || state.triwulan)))}
      ${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupatenMonitoring, r.kode || '', '-- Pilih --')), { required: true })}
      ${field('NUS', input('f-nus', { value: r.nus || '' }), { required: true })}
    </div>
    ${field('Nama LNPRT', input('f-nama', { value: r.namaLNPRT || '' }), { required: true })}
    ${field('Alamat LNPRT', input('f-alamat', { value: r.alamat || '' }))}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Assignment Date Modified', input('f-assign', { type: 'date', value: r.assignmentDate || '' }))}
      ${field('Kode Anomali', select('f-kode', options(ref.kodeAnomali, r.kodeAnomali || '', {
        label: (k) => `${k.kode} - ${k.penjelasan}`, value: (k) => k.kode, placeholder: '-- Pilih Kode Anomali --' })), { required: true })}
    </div>
    ${field('Penjelasan', textarea('f-penjelasan', r.penjelasan || '', { rows: 2 }))}
    ${field('Tindak Lanjut yang Harus Dilakukan', textarea('f-tindakan', r.tindakan || '', { rows: 2 }))}
    ${field('Catatan dari Pusat', textarea('f-catatan', r.catatanPusat || '', { rows: 2 }))}
    ${field('Link Fasih-SM', input('f-link', { type: 'url', value: r.linkFasih || '', placeholder: 'https://...' }))}`;
}

function openForm(ctx, row) {
  const tab = state.tab;
  const r = row || {};
  const m = openModal({
    title: tab === 'pusat' ? 'Tambah Anomali Pusat' : 'Tambah Anomali Provinsi',
    bodyHtml: formAnomali(tab, r),
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  // Pilihan Triwulan mengikuti Tahun: Tambahan hanya untuk 2026 (sama dengan menu Sampel)
  m.body.querySelector('#f-tahun').addEventListener('change', (e) => {
    m.body.querySelector('#f-triwulan').innerHTML = options(triwulanList(e.target.value), 'Triwulan IV');
  });
  const ids = tab === 'provinsi'
    ? ['f-tahun', 'f-triwulan', 'f-nus', 'f-kab', 'f-nama', 'f-penjelasan', 'f-link']
    : ['f-tahun', 'f-triwulan', 'f-kab', 'f-nus', 'f-nama', 'f-alamat', 'f-assign', 'f-kode', 'f-penjelasan', 'f-tindakan', 'f-catatan', 'f-link'];
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ids);
    try {
      await api('/api/sklnpt/anomali', { method: 'POST', body: {
        action: 'add', tab,
        tahun: v['f-tahun'], triwulan: v['f-triwulan'], kode: v['f-kab'], nus: v['f-nus'], namaLNPRT: v['f-nama'],
        penjelasan: v['f-penjelasan'],
        alamat: v['f-alamat'], assignmentDate: v['f-assign'], kodeAnomali: v['f-kode'],
        tindakan: v['f-tindakan'], catatanPusat: v['f-catatan'], linkFasih: v['f-link'],
      } });
      m.close();
      toast('Anomali berhasil disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

function openTindakLanjut(ctx, row) {
  const m = openModal({
    title: 'Tindak Lanjut Anomali',
    bodyHtml: `${field('Status Tindak Lanjut', select('t-status', options(ref.statusTindakLanjut, row.statusTindakLanjut)))}
      ${field('Jawaban Tindak Lanjut', textarea('t-jawaban', row.jawabanTL || '', { rows: 4, placeholder: 'Jelaskan tindak lanjut yang sudah dilakukan...' }))}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="t-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#t-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['t-status', 't-jawaban']);
    try {
      await api('/api/sklnpt/anomali', { method: 'POST', body: {
        action: 'tindaklanjut', tab: state.tab, rowNumber: row.rowNumber,
        statusTindakLanjut: v['t-status'], jawabanTL: v['t-jawaban'],
      } });
      m.close();
      toast('Tindak lanjut disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, rowNumber) {
  const ok = await confirmDialog('Hapus data anomali ini?');
  if (!ok) return;
  try {
    await api('/api/sklnpt/anomali', { method: 'POST', body: { action: 'delete', tab: state.tab, rowNumber } });
    toast('Data anomali dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
