// ============================================================
// sksppi/js/pelatihan.js — Menu 3: Pelatihan dan Laporan SKSPPI (Revisi #11)
//   1. Informasi bahan ajar: link ditampilkan sebagai tombol, keterangan sebagai teks baca.
//      Edit lewat tombol "Edit Informasi" (tetap bisa diubah oleh pengguna berhak edit).
//   2. Tabel gabungan Jadwal + Laporan: satu baris per kabupaten/kota untuk setiap tahun.
//      Baris tanpa data tampil dengan "-". Edit membuat jadwal bila belum ada.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatTanggalIndo } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { validatePdf, readAsDataUrl, fileLinkHtml } from '/shared/js/files.js';
import { uploaderHtml, mountUploader, postJsonWithProgress } from '/shared/js/uploader.js';

let ref = null;
let state = { tahun: '', bahan: null, jadwal: [], laporan: [] };
const DASH = '-';
const orDash = (v) => (v === undefined || v === null || String(v).trim() === '' ? DASH : String(v));

export async function init(ctx) {
  ref = await loadRef('sksppi');
  state.tahun = ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Pelatihan dan Laporan</h1><p>Bahan ajar, jadwal, dan laporan pelatihan per kabupaten/kota</p></div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Tahun:</label>
      <select class="form-select" id="p-tahun" style="width:130px">${options(ref.tahunOptions, state.tahun)}</select>
      <button class="btn btn-outline" id="p-refresh">${icon('refresh')}Refresh</button>`)}
    <div class="card">
      <div class="card-title">Informasi &amp; Bahan Ajar</div>
      <div id="p-bahan"></div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-title">Jadwal dan Laporan Pelatihan</div>
      <div id="p-table"></div>
    </div>`;

  ctx.content.querySelector('#p-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#p-refresh').addEventListener('click', () => load(ctx));
  onRowAction(ctx.content.querySelector('#p-table'), {
    edit: (kode) => openRowForm(ctx, String(kode)),
    upload: (kode) => openUpload(ctx, String(kode)),
    del: (kode) => removeRow(ctx, String(kode)),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const [bahan, jadwal, laporan] = await Promise.all([
      api('/api/sksppi/pelatihan', { query: { bahan: 1, tahun: state.tahun } }),
      api('/api/sksppi/pelatihan', { query: { jadwal: 1, tahun: state.tahun } }),
      api('/api/sksppi/pelatihan', { query: { laporan: 1, tahun: state.tahun } }),
    ]);
    state.bahan = bahan.data;
    state.jadwal = jadwal.data;
    state.laporan = laporan.data;
    renderBahan(ctx);
    renderTable(ctx);
  } catch (e) { toast(`Gagal memuat pelatihan: ${e.message}`, 'error'); }
}

// ---------- 1. Informasi & bahan ajar ----------
function renderBahan(ctx) {
  const b = state.bahan || {};
  const link = (b.link_bahan_ajar || '').trim();
  const el = ctx.content.querySelector('#p-bahan');
  el.innerHTML = `
    <div style="display:grid;grid-template-columns:200px 1fr;gap:10px 16px;align-items:start;margin-bottom:12px">
      <div class="form-label" style="margin:0">Link Bahan Ajar</div>
      <div>${link
        ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(link)}" target="_blank" rel="noopener">Buka Bahan Ajar</a>`
        : `<span class="form-hint">${DASH}</span>`}</div>
      <div class="form-label" style="margin:0">Keterangan / Lokasi / Link Meeting</div>
      <div style="white-space:pre-wrap">${escapeHtml(orDash(b.deskripsi))}</div>
    </div>
    <button class="btn btn-outline btn-sm" id="b-edit">Edit Informasi</button>`;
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
      // Link Upload Laporan tidak dikirim (form sudah dihapus); nilai lama di database tetap dipertahankan
      await api('/api/sksppi/pelatihan', { method: 'POST', body: {
        action: 'saveBahan', tahun: state.tahun, link_bahan_ajar: v['b-bahan'], deskripsi: v['b-desk'],
      } });
      m.close();
      toast('Informasi pelatihan disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

// ---------- 2. Tabel gabungan jadwal dan laporan ----------
// Satu baris per kabupaten/kota (master, urut kode ascending), termasuk yang belum punya data.
function buildRows() {
  return ref.kabupaten
    .filter((k) => k.kode !== '6200')
    .slice()
    .sort((a, b) => a.kode.localeCompare(b.kode))
    .map((k) => {
      const jadwal = state.jadwal.find((j) => j.kode_kab === k.kode) || null;
      const laporan = state.laporan.find((l) => l.kode_kab === k.kode) || null;
      return { kode: k.kode, nama: k.nama, jadwal, laporan };
    });
}

function renderTable(ctx) {
  const rows = buildRows().map(({ kode, nama, jadwal, laporan }) => {
    const aksi = [
      { act: 'edit', label: 'Edit' },
      { act: 'upload', label: laporan && laporan.file_url ? 'Ganti Laporan' : 'Upload Laporan', cls: 'btn-act btn-act-soft', icon: 'upload' },
    ];
    if (jadwal || (laporan && laporan.file_url)) aksi.push({ act: 'del', label: 'Hapus' });
    const laporanCell = laporan && laporan.file_url
      ? fileLinkHtml(laporan.file_url, laporan.file_name, escapeHtml)
      : '<span class="chip line">Belum ada</span>';
    return `<tr>
      <td class="kab-left"><span class="kab-n">${escapeHtml(nama)}</span></td>
      <td class="ctr nw">${jadwal ? escapeHtml(formatTanggalIndo(jadwal.tanggal)) : DASH}</td>
      <td class="ctr">${jadwal ? `<span class="chip ${jadwal.metode === 'Online' ? 'mid' : 'ok'}">${escapeHtml(jadwal.metode)}</span>` : DASH}</td>
      <td class="wrap" style="max-width:300px"><span class="ket-text">${escapeHtml(jadwal ? orDash(jadwal.keterangan) : DASH)}</span></td>
      <td class="ctr">${laporanCell}</td>
      <td class="ctr">${rowActions(aksi, kode)}</td></tr>`;
  });
  ctx.content.querySelector('#p-table').innerHTML = table(
    [{ label: 'Kabupaten/Kota' }, { label: 'Tanggal', align: 'center' }, { label: 'Metode', align: 'center' }, { label: 'Keterangan' },
      { label: 'Laporan (PDF)', align: 'center' }, { label: 'Aksi', align: 'center' }],
    rows, { cls: 'tbl-pelatihan' });
}

function formJadwal(kode, jadwal) {
  const r = jadwal || {};
  return `${field('Kabupaten/Kota', select('j-kab', kabOptions(ref.kabupaten, kode, '-- Pilih --')), { required: true })}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Tanggal Pelaksanaan', `<input class="form-control" id="j-tgl" type="date" value="${escapeHtml(r.tanggal || '')}">`, { required: true, hint: `Harus di dalam tahun ${state.tahun}` })}
      ${field('Metode', select('j-metode', options(ref.metodePelatihan, r.metode || 'Offline')))}
    </div>
    ${field('Keterangan', textarea('j-ket', r.keterangan || '', { rows: 2 }))}`;
}

function openRowForm(ctx, kode) {
  const row = buildRows().find((x) => x.kode === kode);
  if (!row) return;
  const jadwal = row.jadwal;
  const m = openModal({
    title: jadwal ? `Edit Jadwal — ${row.nama}` : `Isi Jadwal — ${row.nama}`,
    bodyHtml: formJadwal(kode, jadwal),
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="j-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#j-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['j-kab', 'j-tgl', 'j-metode', 'j-ket']);
    if (v['j-tgl'] && !v['j-tgl'].startsWith(String(state.tahun))) {
      toast(`Tanggal harus di dalam tahun ${state.tahun}.`, 'error');
      return;
    }
    try {
      // Mengubah jadwal tidak mengubah laporan PDF yang sudah ada
      await api('/api/sksppi/pelatihan', { method: 'POST', body: {
        action: jadwal ? 'updateJadwal' : 'addJadwal', id: jadwal ? jadwal.id : undefined,
        tahun: state.tahun, kode_kab: v['j-kab'], tanggal: v['j-tgl'], metode: v['j-metode'], keterangan: v['j-ket'],
      } });
      m.close();
      toast('Jadwal disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, kode) {
  const row = buildRows().find((x) => x.kode === kode);
  if (!row) return;
  const adaLaporan = !!(row.laporan && row.laporan.file_url);
  const pesan = `Hapus jadwal ${row.nama} tahun ${state.tahun}?` + (adaLaporan ? ' Laporan PDF-nya juga akan dipindah ke Tempat Sampah Drive.' : '');
  const ok = await confirmDialog(pesan);
  if (!ok) return;
  try {
    if (row.jadwal) await api('/api/sksppi/pelatihan', { method: 'POST', body: { action: 'deleteJadwal', id: row.jadwal.id } });
    if (adaLaporan) await api('/api/sksppi/pelatihan', { method: 'POST', body: { action: 'hapusLaporan', tahun: state.tahun, kodeKab: kode } });
    toast('Data dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}

function openUpload(ctx, kode) {
  const nama = ref.kabupaten.find((k) => k.kode === kode)?.nama || kode;
  const m = openModal({
    title: `Upload Laporan — ${nama}`,
    bodyHtml: uploaderHtml({ id: 'u-file', accept: 'application/pdf', hint: 'Format PDF, ukuran maksimal 3 MB' }),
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
      await postJsonWithProgress('/api/sksppi/pelatihan', {
        action: 'uploadLaporan', kodeKab: kode, tahun: state.tahun, fileName: file.name, base64,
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
