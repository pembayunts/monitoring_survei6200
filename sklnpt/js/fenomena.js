// ============================================================
// sklnpt/js/fenomena.js — Menu 6: Upload Fenomena SKLNPT
// Mengikuti loadFenomena, openAddFenomena, saveFenomena, deleteFenomenaByRow
// di JS.html. Tanggal bisa satu hari atau periode (tgl mulai & selesai).
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction, triwulanList } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { exportTableToExcel } from '/shared/js/export.js';

let ref = null;
let state = { tahun: '2026', triwulan: 'Tambahan', kode: '', jenis: '', rows: [] };

export async function init(ctx) {
  ref = await loadRef('sklnpt');
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Fenomena</h1>
      <p>Dokumentasi fenomena lapangan per triwulan — bukti dari berita, foto, dll.</p></div>
    ${filterBar(`
      <select class="form-select" id="f-tahun-s" style="width:120px">${options(ref.tahunOptions, state.tahun)}</select>
      <select class="form-select" id="f-tri-s" style="width:150px"></select>
      <select class="form-select" id="f-kab-s" style="width:220px">${kabOptions(ref.kabupatenMonitoring, '', 'Semua Kab/Kota')}</select>
      <select class="form-select" id="f-jenis-s" style="width:260px">${options(ref.jenisLembaga, '', { placeholder: 'Semua Jenis LNPRT' })}</select>
      <button class="btn btn-primary" id="fn-add">${icon('upload')}Upload Fenomena</button>
      <button class="btn btn-outline" id="fn-xls">${icon('download')}Download Excel</button>
      <button class="btn btn-outline" id="fn-refresh">${icon('refresh')}Refresh</button>`)}
    <div class="card"><div class="card-title">Daftar Fenomena Lapangan</div><div id="fn-table"></div></div>`;

  const tahunEl = ctx.content.querySelector('#f-tahun-s');
  const triEl = ctx.content.querySelector('#f-tri-s');
  const syncTri = () => {
    triEl.innerHTML = options(triwulanList(tahunEl.value), state.triwulan);
    if (!triwulanList(tahunEl.value).includes(state.triwulan)) triEl.value = 'Triwulan IV';
    state.triwulan = triEl.value;
  };
  syncTri();
  tahunEl.addEventListener('change', () => { state.tahun = tahunEl.value; syncTri(); load(ctx); });
  triEl.addEventListener('change', () => { state.triwulan = triEl.value; load(ctx); });
  ctx.content.querySelector('#f-kab-s').addEventListener('change', (e) => { state.kode = e.target.value; load(ctx); });
  ctx.content.querySelector('#f-jenis-s').addEventListener('change', (e) => { state.jenis = e.target.value; load(ctx); });
  ctx.content.querySelector('#fn-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#fn-add').addEventListener('click', () => openForm(ctx, null));
  ctx.content.querySelector('#fn-xls').addEventListener('click', () => {
    exportTableToExcel(ctx.content.querySelector('#fn-data-table'), 'Fenomena_SKLNPT').catch((e) => toast(e.message, 'error'));
  });
  onRowAction(ctx.content.querySelector('#fn-table'), {
    edit: (row) => openForm(ctx, state.rows.find((r) => r.rowNumber === row)),
    del: (row) => removeRow(ctx, row),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const res = await api('/api/sklnpt/fenomena', { query: {
      tahun: state.tahun, triwulan: state.triwulan, kode: state.kode, jenis: state.jenis,
    } });
    state.rows = res.data;
    const rows = state.rows.map((r, i) => `<tr>
      <td class="num">${i + 1}</td><td>${escapeHtml(r.tahun)}</td><td>${escapeHtml(r.triwulan)}</td>
      <td>${escapeHtml(r.kabupaten)}</td><td>${escapeHtml(r.judulFenomena)}</td><td>${escapeHtml(r.jenisLembaga)}</td>
      <td>${escapeHtml(r.tanggalDisplay)}</td>
      <td>${r.linkBukti ? `<a href="${escapeHtml(r.linkBukti)}" target="_blank" rel="noopener">Buka link</a>` : '—'}</td>
      <td>${rowActions([{ act: 'edit', label: 'Edit' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.rowNumber)}</td></tr>`);
    ctx.content.querySelector('#fn-table').innerHTML = table(
      [{ label: 'No' }, { label: 'Tahun' }, { label: 'Triwulan' }, { label: 'Kabupaten' }, { label: 'Judul Fenomena' },
        { label: 'Jenis LNPRT' }, { label: 'Tanggal Fenomena' }, { label: 'Link Bukti' }, { label: 'Aksi', align: 'center' }],
      rows, { id: 'fn-data-table', filtered: !!(state.kode || state.jenis), empty: state.kode || state.jenis ? null : 'Belum ada fenomena untuk periode ini. Unggah fenomena lapangan beserta tautan buktinya.' });
  } catch (e) { toast(`Gagal memuat fenomena: ${e.message}`, 'error'); }
}

function openForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Fenomena SKLNPT' : 'Upload Fenomena SKLNPT',
    bodyHtml: `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Tahun', select('f-tahun', options(ref.tahunOptions, r.tahun || state.tahun)))}
        ${field('Triwulan', select('f-triwulan', options(ref.triwulan, r.triwulan || state.triwulan)))}
      </div>
      ${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupatenMonitoring, r.kode || '', '-- Pilih --')), { required: true })}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Tanggal Mulai Fenomena', input('f-mulai', { type: 'date', value: r.tanggalMulai || '' }), { required: true })}
        ${field('Tanggal Selesai', input('f-selesai', { type: 'date', value: r.tanggalSelesai || '' }), { hint: 'Kosongkan jika hanya satu hari' })}
      </div>
      ${field('Jenis LNPRT', select('f-jenis', options(ref.jenisLembaga, r.jenisLembaga || '')), { required: true })}
      ${field('Judul Fenomena', input('f-judul', { value: r.judulFenomena || '', placeholder: 'Judul singkat fenomena lapangan' }), { required: true })}
      ${field('Deskripsi Fenomena', textarea('f-desk', r.deskripsiFenomena || '', { rows: 3, placeholder: 'Jelaskan fenomena yang terjadi...' }))}
      ${field('Link Bukti Fenomena', input('f-link', { type: 'url', value: r.linkBukti || '', placeholder: 'https://...' }), { hint: 'Bisa berupa link berita, foto, dokumen, atau sumber lainnya' })}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-tahun', 'f-triwulan', 'f-kab', 'f-mulai', 'f-selesai', 'f-jenis', 'f-judul', 'f-desk', 'f-link']);
    try {
      await api('/api/sklnpt/fenomena', { method: 'POST', body: {
        action: editing ? 'update' : 'add', rowNumber: r.rowNumber,
        tahun: v['f-tahun'], triwulan: v['f-triwulan'], kode: v['f-kab'],
        tanggalMulai: v['f-mulai'], tanggalSelesai: v['f-selesai'], jenisLembaga: v['f-jenis'],
        judulFenomena: v['f-judul'], deskripsiFenomena: v['f-desk'], linkBukti: v['f-link'],
      } });
      m.close();
      toast('Fenomena disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, rowNumber) {
  const ok = await confirmDialog('Hapus data fenomena ini?');
  if (!ok) return;
  try {
    await api('/api/sklnpt/fenomena', { method: 'POST', body: { action: 'delete', rowNumber } });
    toast('Fenomena dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
