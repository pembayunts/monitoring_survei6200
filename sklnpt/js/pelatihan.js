// ============================================================
// sklnpt/js/pelatihan.js — Menu 3: Pelatihan dan Laporan SKLNPT
// Revisi #11: satu baris per kabupaten/kota untuk setiap tahun.
//   - Daftar kabupaten diambil dari master (kode ascending), termasuk yang belum punya data.
//   - Baris tanpa data menampilkan "-" dan dibuat di sheet saat disimpan lewat Edit.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatTanggalIndo } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { validatePdf, readAsDataUrl, fileLinkHtml } from '/shared/js/files.js';
import { uploaderHtml, mountUploader, postJsonWithProgress } from '/shared/js/uploader.js';
import { namaLaporanPelatihan, tahunDari } from '/shared/js/laporan-nama.js';

let ref = null;
let state = { tahun: '', kode: '', rows: [] };

const DASH = '-';
const orDash = (v) => (v === undefined || v === null || String(v).trim() === '' ? DASH : String(v));

export async function init(ctx) {
  ref = await loadRef('sklnpt');
  // Tahun default: tahun terkini (jika tersedia), tanpa pilihan "Semua Tahun"
  const now = String(new Date().getFullYear());
  state.tahun = ref.tahunOptions.includes(now) ? now : ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Pelatihan dan Laporan</h1><p>Kelola jadwal pelatihan petugas per kabupaten/kota</p></div>
    ${filterBar(`
      <select class="form-select" id="p-tahun" style="width:150px">${options(ref.tahunOptions, state.tahun)}</select>
      <select class="form-select" id="p-kab" style="width:260px">${kabOptions(ref.kabupaten, '', 'Semua Kab/Kota')}</select>
      <button class="btn btn-outline" id="p-refresh">${icon('refresh')}Refresh</button>`)}
    <section class="card" style="margin-bottom:16px"><div class="card-h"><h2 class="card-t">Informasi &amp; Bahan Ajar</h2></div><div id="p-bahan"></div></section>
    <div class="card"><div class="card-title">Daftar Jadwal Pelatihan</div><div id="p-table"></div></div>`;

  ctx.content.querySelector('#p-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#p-kab').addEventListener('change', (e) => { state.kode = e.target.value; load(ctx); });
  ctx.content.querySelector('#p-refresh').addEventListener('click', () => load(ctx));

  onRowAction(ctx.content.querySelector('#p-table'), {
    // Baris kabupaten tanpa data memakai id "new:<kode>" dan membuka form baru untuk kabupaten itu
    edit: (row) => {
      const key = String(row);
      if (key.startsWith('new:')) return openForm(ctx, { kode: key.slice(4) });
      return openForm(ctx, find(row));
    },
    del: (row) => removeRow(ctx, row),
    upload: (row) => openUpload(ctx, find(row)),
    'hapus-laporan': (row) => removeLaporan(ctx, row),
  });
  await load(ctx);
}

function find(row) { return state.rows.find((r) => r.rowNumber === row); }

async function load(ctx) {
  try {
    // Data sheet untuk tahun ini; baris kabupaten dibentuk dari master di render()
    const res = await api('/api/sklnpt/pelatihan', { query: { tahun: state.tahun } });
    state.rows = res.data;
    const bahan = await api('/api/sklnpt/pelatihan', { query: { bahan: 1, tahun: state.tahun } });
    state.bahan = bahan.data;
    renderBahan(ctx);
    render(ctx);
  } catch (e) { toast(`Gagal memuat jadwal: ${e.message}`, 'error'); }
}

// Satu baris per kabupaten/kota (master, urut kode ascending). Kabupaten tanpa data tetap tampil.
function buildRows() {
  const masters = ref.kabupaten
    .filter((k) => k.kode !== '6200')
    .filter((k) => !state.kode || k.kode === state.kode)
    .sort((a, b) => a.kode.localeCompare(b.kode));
  const out = [];
  masters.forEach((k) => {
    const list = state.rows.filter((r) => r.kode === k.kode).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    if (list.length) list.forEach((r) => out.push({ kode: k.kode, nama: k.nama, data: r }));
    else out.push({ kode: k.kode, nama: k.nama, data: null });
  });
  return out;
}

function render(ctx) {
  const rows = buildRows().map(({ kode, nama, data }) => {
    const r = data;
    const laporanCell = r && r.laporanUrl
      ? fileLinkHtml(r.laporanUrl, namaLaporanPelatihan({ kode: r.kode, modul: 'SKLNPT', tahun: tahunDari(r.tanggal, new Date().getFullYear()) }), escapeHtml)
      : '<span class="chip line">Belum ada</span>';
    const aksi = [];
    if (r) {
      aksi.push({ act: 'upload', label: r.laporanUrl ? 'Ganti Laporan' : 'Upload Laporan', cls: 'btn-act btn-act-soft', icon: 'upload' });
      if (r.laporanUrl) aksi.push({ act: 'hapus-laporan', label: 'Hapus Laporan', cls: 'btn-act btn-act-del', icon: 'file' });
      aksi.push({ act: 'edit', label: 'Edit' });
      aksi.push({ act: 'del', label: 'Hapus', cls: 'btn-danger' });
    } else {
      aksi.push({ act: 'edit', label: 'Edit' });
    }
    const aksiId = r ? r.rowNumber : `new:${kode}`;
    return `<tr>
      <td class="kab-left"><span class="kab-n">${escapeHtml(nama)}</span></td>
      <td class="tc nw">${escapeHtml(r ? formatTanggalIndo(r.tanggal) || DASH : DASH)}</td>
      <td class="tc">${r ? `<span class="chip ${r.metode === 'Online' ? 'mid' : 'ok'}">${escapeHtml(r.metode)}</span>` : DASH}</td>
      <td class="wrap" style="max-width:300px"><span class="ket-text">${escapeHtml(orDash(r && r.keterangan))}</span></td>
      <td>${laporanCell}</td>
      <td>${rowActions(aksi, aksiId)}</td></tr>`;
  });
  ctx.content.querySelector('#p-table').innerHTML = table(
    [{ label: 'Kabupaten/Kota' }, { label: 'Tanggal' }, { label: 'Metode' }, { label: 'Keterangan' },
      { label: 'Laporan (PDF)' }, { label: 'Aksi' }],
    rows, { cls: 'tbl-pelatihan', empty: 'Tidak ada kabupaten/kota untuk filter ini.', filtered: !!state.kode });
}

function formJadwal(r) {
  return `${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupaten, r.kode || '', '-- Pilih --')), { required: true })}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Tanggal Pelatihan', `<input class="form-control" id="f-tgl" type="date" value="${escapeHtml(r.tanggal || '')}">`, { required: true, hint: `Harus di dalam tahun ${state.tahun}` })}
      ${field('Metode', select('f-metode', options(ref.metodePelatihan, r.metode || 'Offline')))}
    </div>
    ${field('Keterangan', textarea('f-ket', r.keterangan || '', { rows: 2, placeholder: 'Catatan tambahan tentang pelatihan' }))}`;
}

// row: data sheet (punya rowNumber) atau { kode } untuk kabupaten yang belum punya data
function openForm(ctx, row) {
  const editing = !!(row && row.rowNumber);
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Jadwal Pelatihan' : 'Isi Jadwal Pelatihan',
    bodyHtml: formJadwal(r),
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-kab', 'f-tgl', 'f-metode', 'f-ket']);
    if (v['f-tgl'] && !v['f-tgl'].startsWith(String(state.tahun))) {
      toast(`Tanggal harus di dalam tahun ${state.tahun}.`, 'error');
      return;
    }
    try {
      await api('/api/sklnpt/pelatihan', { method: 'POST', body: {
        action: editing ? 'update' : 'add', rowNumber: editing ? r.rowNumber : undefined,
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
      ${uploaderHtml({ id: 'u-file', accept: 'application/pdf', hint: 'Format PDF, ukuran maksimal 3 MB' })}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="u-save">Upload &amp; Simpan</button>`,
  });
  const up = mountUploader(m.body, { id: 'u-file', validate: validatePdf });
  const btn = m.foot.querySelector('#u-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const file = up.getFile();
    if (!file) { toast('Pilih file laporan terlebih dahulu.', 'error'); return; }
    if (up.isBusy()) return;
    try {
      validatePdf(file);
      const base64 = await readAsDataUrl(file);
      up.progress(0);
      await postJsonWithProgress('/api/sklnpt/pelatihan', {
        action: 'upload', rowNumber: row.rowNumber, filename: file.name, base64,
      }, { onProgress: (pct, selesai) => (selesai ? up.processing() : up.progress(pct)) });
      up.success('Berhasil diunggah dan disimpan');
      setTimeout(() => m.close(), 900);
      toast('Laporan berhasil diunggah.', 'success');
      await load(ctx);
    } catch (e) {
      up.failed(e.message);
      toast(e.message, 'error');
    }
  }));
}

// ---------- Informasi & bahan ajar (sama dengan SKSPPI) ----------
function renderBahan(ctx) {
  const b = state.bahan || {};
  const link = (b.link_bahan_ajar || '').trim();
  const isLink = /^https?:\/\//i.test(link);
  const el = ctx.content.querySelector('#p-bahan');
  el.innerHTML = `
    <div style="display:grid;grid-template-columns:200px 1fr;gap:10px 16px;align-items:start;margin-bottom:12px">
      <div class="form-label" style="margin:0">Link Bahan Ajar</div>
      <div>${isLink
        ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(link)}" target="_blank" rel="noopener">Buka Bahan Ajar</a>`
        : `<span class="form-hint">${DASH}</span>`}</div>
      <div class="form-label" style="margin:0">Keterangan / Lokasi / Link Meeting</div>
      <div style="white-space:pre-wrap">${escapeHtml(orDash(b.deskripsi))}</div>
    </div>
    <button class="btn btn-outline btn-sm" id="b-edit">${icon('edit', 15)}Edit Informasi</button>`;
  el.querySelector('#b-edit').addEventListener('click', () => openBahanForm(ctx));
}

function openBahanForm(ctx) {
  const b = state.bahan || {};
  const m = openModal({
    title: `Informasi Bahan Ajar ${state.tahun}`,
    bodyHtml: `
      ${field('Link Bahan Ajar (Google Drive)', input('b-bahan', { type: 'url', value: b.link_bahan_ajar || '', placeholder: 'https://...' }))}
      ${field('Keterangan / Lokasi / Link Meeting', textarea('b-desk', b.deskripsi || '', { rows: 3 }))}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="b-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#b-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['b-bahan', 'b-desk']);
    try {
      await api('/api/sklnpt/pelatihan', { method: 'POST', body: {
        action: 'saveBahan', tahun: state.tahun, link_bahan_ajar: v['b-bahan'], deskripsi: v['b-desk'],
      } });
      m.close();
      toast('Informasi bahan ajar disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}
