// ============================================================
// sksppi/js/pelatihan.js — Menu 3: Pelatihan SKSPPI
// Tiga bagian (sama dengan halaman asli):
//   1. Bahan ajar & info tahun itu (link bahan ajar, link upload, deskripsi)
//   2. Jadwal pelatihan per kab/kota (tambah, edit, hapus)
//   3. Laporan PDF per kab/kota (upload, disimpan ke Google Drive)
// Mengikuti loadPelatihan, savePelatihan, saveJadwalPelatihan, doUploadLaporan
// di versi GAS.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatTanggalIndo } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { validatePdf, readAsDataUrl } from '/shared/js/files.js';

let ref = null;
let state = { tahun: '', bahan: null, jadwal: [], laporan: [] };

export async function init(ctx) {
  ref = await loadRef('sksppi');
  state.tahun = ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Pelatihan dan Laporan</h1><p>Bahan ajar, jadwal, dan laporan pelatihan per kabupaten/kota</p></div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Tahun:</label>
      <select class="form-select" id="p-tahun" style="width:130px">${options(ref.tahunOptions, state.tahun)}</select>
      <button class="btn btn-outline" id="p-refresh">Refresh</button>`)}
    <div class="card">
      <div class="card-title">Informasi &amp; Link Bahan Ajar</div>
      <div id="p-bahan"></div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-title">Jadwal Pelatihan</div>
      <div style="margin-bottom:10px"><button class="btn btn-primary" id="p-add-j">Tambah Jadwal</button></div>
      <div id="p-jadwal"></div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-title">Laporan Pelatihan (PDF)</div>
      <div id="p-laporan"></div>
    </div>`;

  ctx.content.querySelector('#p-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#p-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#p-add-j').addEventListener('click', () => openJadwalForm(ctx, null));
  onRowAction(ctx.content.querySelector('#p-jadwal'), {
    edit: (id) => openJadwalForm(ctx, state.jadwal.find((r) => r.id === String(id))),
    del: (id) => removeJadwal(ctx, String(id)),
  });
  onRowAction(ctx.content.querySelector('#p-laporan'), {
    upload: (kode) => openUpload(ctx, String(kode)),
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
    renderJadwal(ctx);
    renderLaporan(ctx);
  } catch (e) { toast(`Gagal memuat pelatihan: ${e.message}`, 'error'); }
}

function renderBahan(ctx) {
  const b = state.bahan || {};
  const el = ctx.content.querySelector('#p-bahan');
  el.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Link Bahan Ajar (Google Drive)', input('b-bahan', { type: 'url', value: b.link_bahan_ajar || '', placeholder: 'https://...' }))}
      ${field('Link Upload Laporan', input('b-upload', { type: 'url', value: b.link_upload_laporan || '', placeholder: 'https://...' }))}
    </div>
    ${field('Keterangan / Lokasi / Link Meeting', textarea('b-desk', b.deskripsi || '', { rows: 3 }))}
    <button class="btn btn-primary" id="b-save">Simpan Informasi</button>`;
  const btn = el.querySelector('#b-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(el, ['b-bahan', 'b-upload', 'b-desk']);
    try {
      await api('/api/sksppi/pelatihan', { method: 'POST', body: {
        action: 'saveBahan', tahun: state.tahun,
        link_bahan_ajar: v['b-bahan'], link_upload_laporan: v['b-upload'], deskripsi: v['b-desk'],
      } });
      toast('Informasi pelatihan disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

function renderJadwal(ctx) {
  const rows = state.jadwal.map((r) => `<tr>
    <td>${escapeHtml(r.nama_kab)}</td><td>${escapeHtml(formatTanggalIndo(r.tanggal))}</td>
    <td><span class="badge ${r.metode === 'Online' ? 'badge-primary' : 'badge-success'}">${escapeHtml(r.metode)}</span></td>
    <td>${escapeHtml(r.keterangan)}</td>
    <td>${r.id ? rowActions([{ act: 'edit', label: 'Edit' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.id) : ''}</td></tr>`);
  ctx.content.querySelector('#p-jadwal').innerHTML = table([
    { label: 'Kabupaten/Kota' }, { label: 'Tanggal' }, { label: 'Metode' }, { label: 'Keterangan' }, { label: 'Aksi', align: 'center' },
  ], rows, { empty: 'Belum ada jadwal pelatihan untuk tahun ini.' });
}

function renderLaporan(ctx) {
  const byKab = {};
  state.laporan.forEach((l) => { byKab[l.kode_kab] = l; });
  const rows = ref.kabupaten.map((k) => {
    const l = byKab[k.kode];
    return `<tr><td>${escapeHtml(k.nama)}</td>
      <td>${l && l.file_url ? `<a href="${escapeHtml(l.file_url)}" target="_blank" rel="noopener">${escapeHtml(l.file_name || 'Buka PDF')}</a>` : '<span class="form-hint">Belum ada</span>'}</td>
      <td>${rowActions([{ act: 'upload', label: l ? 'Ganti PDF' : 'Upload PDF', cls: 'btn-primary' }], k.kode)}</td></tr>`;
  });
  ctx.content.querySelector('#p-laporan').innerHTML = table([
    { label: 'Kabupaten/Kota' }, { label: 'File Laporan' }, { label: 'Aksi', align: 'center' },
  ], rows);
}

function openJadwalForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Jadwal Pelatihan' : 'Tambah Jadwal Pelatihan',
    bodyHtml: `
      ${field('Kabupaten/Kota', select('j-kab', kabOptions(ref.kabupaten, r.kode_kab || '', '-- Pilih --')), { required: true })}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Tanggal Pelaksanaan', input('j-tgl', { type: 'date', value: r.tanggal || '' }), { required: true })}
        ${field('Metode', select('j-metode', options(ref.metodePelatihan, r.metode || 'Offline')))}
      </div>
      ${field('Keterangan', textarea('j-ket', r.keterangan || '', { rows: 2 }))}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="j-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#j-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['j-kab', 'j-tgl', 'j-metode', 'j-ket']);
    try {
      await api('/api/sksppi/pelatihan', { method: 'POST', body: {
        action: editing ? 'updateJadwal' : 'addJadwal', id: r.id,
        tahun: state.tahun, kode_kab: v['j-kab'], tanggal: v['j-tgl'], metode: v['j-metode'], keterangan: v['j-ket'],
      } });
      m.close();
      toast('Jadwal disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeJadwal(ctx, id) {
  const ok = await confirmDialog('Hapus jadwal pelatihan ini?');
  if (!ok) return;
  try {
    await api('/api/sksppi/pelatihan', { method: 'POST', body: { action: 'deleteJadwal', id } });
    toast('Jadwal dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}

function openUpload(ctx, kode) {
  const nama = ref.kabupaten.find((k) => k.kode === kode)?.nama || kode;
  const m = openModal({
    title: `Upload Laporan — ${nama}`,
    bodyHtml: field('Pilih file laporan (.pdf)', '<input type="file" id="u-file" class="form-control" accept="application/pdf">', { hint: 'Ukuran maksimal 4 MB' }),
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="u-save">Upload &amp; Simpan</button>`,
  });
  const btn = m.foot.querySelector('#u-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const file = m.body.querySelector('#u-file').files[0];
    try {
      validatePdf(file);
      const base64 = await readAsDataUrl(file);
      await api('/api/sksppi/pelatihan', { method: 'POST', body: {
        action: 'uploadLaporan', kodeKab: kode, tahun: state.tahun, fileName: file.name, base64,
      } });
      m.close();
      toast('Laporan berhasil diunggah.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}
