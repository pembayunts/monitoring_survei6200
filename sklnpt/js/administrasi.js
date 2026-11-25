// ============================================================
// sklnpt/js/administrasi.js — Menu 7: Arsip Administrasi SKLNPT
// Mengikuti loadAdministrasi, openAddAdministrasi, saveAdministrasi,
// deleteAdministrasiByRow di JS.html. File PDF disimpan ke Google Drive.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatTanggalIndo } from '/shared/js/helpers.js';
import { options, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { validateArsipFile, readAsDataUrl, fileLinkHtml, ARSIP_ACCEPT } from '/shared/js/files.js';
import { cocokArsip, searchBoxHtml } from '/shared/js/arsip-search.js';

let ref = null;
let state = { tahun: '2026', rows: [], q: '' };

export async function init(ctx) {
  ref = await loadRef('sklnpt');
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Arsip Administrasi</h1>
      <p>Manajemen upload dan penyimpanan dokumen, surat, dan materi (berbagai format file)</p></div>
    ${filterBar(`
      <select class="form-select" id="adm-tahun" style="width:120px">${options(ref.tahunOptions, state.tahun)}</select>
      ${searchBoxHtml('adm-q')}
      <button class="btn btn-primary" id="adm-add">${icon('plus')}File Baru</button>
      <button class="btn btn-outline" id="adm-refresh">${icon('refresh')}Refresh</button>`)}
    <div class="card"><div class="card-title">Daftar Arsip</div><div id="adm-table"></div></div>`;

  let qTimer = null;
  ctx.content.querySelector('#adm-q').addEventListener('input', (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = e.target.value.trim(); drawTable(ctx); }, 120);
  });
  ctx.content.querySelector('#adm-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#adm-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#adm-add').addEventListener('click', () => openForm(ctx));
  onRowAction(ctx.content.querySelector('#adm-table'), {
    del: (row) => removeRow(ctx, row),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const res = await api('/api/sklnpt/administrasi', { query: { tahun: state.tahun } });
    state.rows = res.data;
    drawTable(ctx);
  } catch (e) { toast(`Gagal memuat arsip: ${e.message}`, 'error'); }
}

// Tabel dari seluruh data arsip yang dimuat, difilter oleh kata kunci pencarian.
function drawTable(ctx) {
  const hasil = state.rows.filter((r) => cocokArsip(state.q, {
    judul: r.judul, keterangan: r.keterangan, kategori: r.kategori, fileName: r.fileName || '',
  }));
  const rows = hasil.map((r, i) => `<tr>
    <td class="num tc">${i + 1}</td><td class="tc">${escapeHtml(r.tahun)}</td><td class="wrap" style="min-width:200px"><span style="font-weight:700">${escapeHtml(r.judul)}</span></td>
    <td class="tc"><span class="chip line">${escapeHtml(r.kategori)}</span></td><td class="wrap" style="max-width:260px"><span class="ket-text">${escapeHtml(r.keterangan)}</span></td>
    <td class="tc">${escapeHtml(r.createdAt ? formatTanggalIndo(r.createdAt.slice(0, 10)) : '')}</td>
    <td>${fileLinkHtml(r.fileUrl, r.fileName || 'arsip.pdf', escapeHtml)}</td>
    <td>${rowActions([{ act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.rowNumber)}</td></tr>`);
  const cari = !!state.q;
  ctx.content.querySelector('#adm-table').innerHTML = table(
    [{ label: 'No' }, { label: 'Tahun' }, { label: 'Judul Arsip' }, { label: 'Kategori' }, { label: 'Keterangan' },
      { label: 'Tanggal Upload' }, { label: 'File' }, { label: 'Aksi' }].map((c) => ({ ...c, align: 'center' })),
    rows, {
      filtered: cari,
      emptyTitle: cari ? 'Arsip tidak ditemukan' : null,
      empty: cari ? 'Coba kata kunci lain atau periksa tahun yang dipilih.' : 'Belum ada arsip yang diunggah untuk tahun ini.',
    });
}

function openForm(ctx) {
  const m = openModal({
    title: 'File Baru',
    bodyHtml: `
      ${field('Tahun', select('f-tahun', options(ref.tahunOptions, state.tahun)), { required: true })}
      ${field('Judul Surat / Materi', input('f-judul', { placeholder: 'Masukkan judul arsip' }), { required: true })}
      ${field('Kategori', select('f-kat', options(ref.kategoriArsip, ref.kategoriArsip[0])), { required: true })}
      ${field('Keterangan Tambahan', textarea('f-ket', '', { rows: 2, placeholder: 'Catatan opsional' }))}
      ${field('File Arsip', `<input type="file" id="f-file" class="form-control" accept="${ARSIP_ACCEPT}">`, { hint: 'PDF, Excel (xls, xlsx, xlsm, csv), Word (doc, docx), PowerPoint (ppt, pptx), gambar (png, jpg, jpeg), txt, ZIP, RAR. Maksimal 3 MB', required: true })}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Upload &amp; Simpan</button>`,
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-tahun', 'f-judul', 'f-kat', 'f-ket']);
    const file = m.body.querySelector('#f-file').files[0];
    try {
      if (!v['f-judul']) throw new Error('Judul arsip wajib diisi.');
      validateArsipFile(file);
      const base64 = await readAsDataUrl(file);
      await api('/api/sklnpt/administrasi', { method: 'POST', body: {
        action: 'upload', tahun: v['f-tahun'], judul: v['f-judul'], kategori: v['f-kat'],
        keterangan: v['f-ket'], filename: file.name, base64,
      } });
      m.close();
      toast('Arsip berhasil diunggah.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, rowNumber) {
  const ok = await confirmDialog('Hapus arsip ini? File PDF akan dipindah ke Tempat Sampah Drive.');
  if (!ok) return;
  try {
    await api('/api/sklnpt/administrasi', { method: 'POST', body: { action: 'delete', rowNumber } });
    toast('Arsip dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
