// ============================================================
// sklnpt/js/pelatihan.js — Menu 3: Jadwal Pelatihan SKLNPT
// Mengikuti loadPelatihan, openAddPelatihan, savePelatihan, deletePelatihan,
// openUploadLaporan, processUploadLaporan, hapusLaporan di JS.html.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatTanggalIndo } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { validatePdf, readAsDataUrl } from '/shared/js/files.js';

let ref = null;
let state = { tahun: '', kode: '', rows: [] };

export async function init(ctx) {
  ref = await loadRef('sklnpt');
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Jadwal Pelatihan SKLNPT</h1><p>Kelola jadwal pelatihan petugas per kabupaten/kota</p></div>
    ${filterBar(`
      <select class="form-select" id="p-tahun" style="width:150px">
        <option value="">Semua Tahun</option>${options(ref.tahunOptions, state.tahun)}</select>
      <select class="form-select" id="p-kab" style="width:260px">${kabOptions(ref.kabupaten, '', 'Semua Kab/Kota')}</select>
      <button class="btn btn-primary" id="p-add">Tambah Jadwal</button>
      <button class="btn btn-outline" id="p-refresh">Refresh</button>`)}
    <div class="card"><div class="card-title">Daftar Jadwal Pelatihan</div><div id="p-table"></div></div>`;

  ctx.content.querySelector('#p-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#p-kab').addEventListener('change', (e) => { state.kode = e.target.value; load(ctx); });
  ctx.content.querySelector('#p-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#p-add').addEventListener('click', () => openForm(ctx, null));

  onRowAction(ctx.content.querySelector('#p-table'), {
    edit: (row) => openForm(ctx, find(row)),
    del: (row) => removeRow(ctx, row),
    upload: (row) => openUpload(ctx, find(row)),
    'hapus-laporan': (row) => removeLaporan(ctx, row),
  });
  await load(ctx);
}

function find(row) { return state.rows.find((r) => r.rowNumber === row); }

async function load(ctx) {
  try {
    const res = await api('/api/sklnpt/pelatihan', { query: { tahun: state.tahun, kode: state.kode } });
    state.rows = res.data;
    render(ctx);
  } catch (e) { toast(`Gagal memuat jadwal: ${e.message}`, 'error'); }
}

function render(ctx) {
  const rows = state.rows.map((r) => `<tr>
      <td>${escapeHtml(r.kabupaten)}</td>
      <td>${escapeHtml(formatTanggalIndo(r.tanggal))}</td>
      <td><span class="badge ${r.metode === 'Online' ? 'badge-primary' : 'badge-success'}">${escapeHtml(r.metode)}</span></td>
      <td>${escapeHtml(r.keterangan)}</td>
      <td>${r.laporanUrl ? `<a href="${escapeHtml(r.laporanUrl)}" target="_blank" rel="noopener">Lihat laporan</a>` : '<span class="form-hint">Belum ada</span>'}</td>
      <td>${rowActions([
        { act: 'upload', label: r.laporanUrl ? 'Ganti Laporan' : 'Upload Laporan', cls: 'btn-primary' },
        ...(r.laporanUrl ? [{ act: 'hapus-laporan', label: 'Hapus Laporan', cls: 'btn-danger' }] : []),
        { act: 'edit', label: 'Edit' },
        { act: 'del', label: 'Hapus', cls: 'btn-danger' },
      ], r.rowNumber)}</td></tr>`);
  ctx.content.querySelector('#p-table').innerHTML = table(
    [{ label: 'Kabupaten/Kota' }, { label: 'Tanggal' }, { label: 'Metode' }, { label: 'Keterangan' },
      { label: 'Laporan (PDF)' }, { label: 'Aksi', align: 'center' }],
    rows, { empty: 'Tidak ada jadwal pelatihan.' });
}

function formJadwal(r) {
  return `${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupaten, r.kode || '', '-- Pilih --')), { required: true })}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Tanggal Pelatihan', input('f-tgl', { type: 'date', value: r.tanggal || '' }), { required: true })}
      ${field('Metode', select('f-metode', options(ref.metodePelatihan, r.metode || 'Offline')))}
    </div>
    ${field('Keterangan', textarea('f-ket', r.keterangan || '', { rows: 2, placeholder: 'Catatan tambahan tentang pelatihan' }))}`;
}

function openForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Jadwal Pelatihan' : 'Tambah Jadwal Pelatihan',
    bodyHtml: formJadwal(r),
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-kab', 'f-tgl', 'f-metode', 'f-ket']);
    try {
      await api('/api/sklnpt/pelatihan', { method: 'POST', body: {
        action: editing ? 'update' : 'add', rowNumber: r.rowNumber,
        kode: v['f-kab'], tanggal: v['f-tgl'], metode: v['f-metode'], keterangan: v['f-ket'],
      } });
      m.close();
      toast('Jadwal pelatihan disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, rowNumber) {
  const ok = await confirmDialog('Hapus jadwal pelatihan ini?');
  if (!ok) return;
  try {
    await api('/api/sklnpt/pelatihan', { method: 'POST', body: { action: 'delete', rowNumber } });
    toast('Jadwal dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}

async function removeLaporan(ctx, rowNumber) {
  const ok = await confirmDialog('Hapus laporan PDF ini? File akan dipindah ke Tempat Sampah Drive.');
  if (!ok) return;
  try {
    await api('/api/sklnpt/pelatihan', { method: 'POST', body: { action: 'hapus-laporan', rowNumber } });
    toast('Laporan dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}

function openUpload(ctx, row) {
  const m = openModal({
    title: 'Upload Laporan PDF',
    bodyHtml: `<div class="form-hint" style="margin-bottom:10px">${escapeHtml(row.kabupaten)} — ${escapeHtml(formatTanggalIndo(row.tanggal))}</div>
      ${field('Pilih file laporan kegiatan (.pdf)', '<input type="file" id="u-file" class="form-control" accept="application/pdf">', { hint: 'Ukuran maksimal 4 MB' })}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="u-save">Upload &amp; Simpan</button>`,
  });
  const btn = m.foot.querySelector('#u-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const file = m.body.querySelector('#u-file').files[0];
    try {
      validatePdf(file);
      const base64 = await readAsDataUrl(file);
      btn.textContent = 'Mengunggah…';
      await api('/api/sklnpt/pelatihan', { method: 'POST', body: {
        action: 'upload', rowNumber: row.rowNumber, filename: file.name, base64,
      } });
      m.close();
      toast('Laporan berhasil diunggah.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}
