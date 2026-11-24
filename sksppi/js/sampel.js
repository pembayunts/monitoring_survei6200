// ============================================================
// sksppi/js/sampel.js — Menu 2: Sampel SKSPPI
// Dua bagian (sama dengan halaman asli):
//   1. Alokasi target sampel per KBLI per kab/kota (sheet Sampel)
//   2. Daftar sampel perusahaan (sheet Daftar_Sampel), tambah/edit/hapus
// Mengikuti loadSampel, renderSamAlokasiTable, saveSampel,
// saveDaftarSampel, deleteDaftarSampel di versi GAS.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { exportTableToExcel } from '/shared/js/export.js';

let ref = null;
let state = { tahun: '', alokasi: null, daftar: [], kodeFilter: '', warning: null, idKosong: 0 };

const labelKbli = (kode, tahun) => {
  const map = Number(tahun) >= ref.tahunKbliBaruMulai ? ref.kbliLabelBaru : ref.kbliLabelLama;
  return map[kode] || kode;
};

export async function init(ctx) {
  ref = await loadRef('sksppi');
  state.tahun = ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Sampel SKSPPI</h1><p>Alokasi KBLI per kabupaten/kota dan daftar sampel perusahaan</p></div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Tahun:</label>
      <select class="form-select" id="s-tahun" style="width:130px">${options(ref.tahunOptions, state.tahun)}</select>
      <button class="btn btn-outline" id="s-refresh">Refresh</button>
      <button class="btn btn-outline" id="s-xls-a">Excel Alokasi</button>`)}
    <div class="card">
      <div class="card-title">Alokasi Target Sampel per KBLI</div>
      <div id="s-alokasi"></div>
      <div id="s-kpi" class="form-hint" style="margin-top:8px"></div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-title">Daftar Sampel Perusahaan</div>
      <div id="s-daftar-alert"></div>
      ${filterBar(`
        <select class="form-select" id="s-kab-d" style="width:240px">${kabOptions(ref.kabupaten, '', 'Semua Kab/Kota')}</select>
        <button class="btn btn-primary" id="s-add-d">Tambah Sampel</button>
        <button class="btn btn-outline" id="s-xls-d">Excel Daftar</button>`)}
      <div id="s-daftar"></div>
    </div>`;

  ctx.content.querySelector('#s-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#s-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#s-kab-d').addEventListener('change', (e) => { state.kodeFilter = e.target.value; loadDaftar(ctx); });
  ctx.content.querySelector('#s-add-d').addEventListener('click', () => openDaftarForm(ctx, null));
  ctx.content.querySelector('#s-xls-a').addEventListener('click', () => {
    exportTableToExcel(ctx.content.querySelector('#s-alokasi-table'), `Alokasi_KBLI_SKSPPI_${state.tahun}`).catch((e) => toast(e.message, 'error'));
  });
  ctx.content.querySelector('#s-xls-d').addEventListener('click', () => {
    exportTableToExcel(ctx.content.querySelector('#s-daftar-table'), `Daftar_Sampel_SKSPPI_${state.tahun}`).catch((e) => toast(e.message, 'error'));
  });
  onRowAction(ctx.content.querySelector('#s-alokasi'), { edit: (kode) => openAlokasiForm(ctx, String(kode)) });
  onRowAction(ctx.content.querySelector('#s-daftar'), {
    edit: (id) => openDaftarForm(ctx, state.daftar.find((r) => r.id === String(id))),
    del: (id) => removeDaftar(ctx, String(id)),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const res = await api('/api/sksppi/sampel', { query: { tahun: state.tahun } });
    state.alokasi = res;
    state.daftar = res.daftarSampelRows;
    state.warning = res.warning;
    renderAlokasi(ctx);
    renderDaftar(ctx);
  } catch (e) { toast(`Gagal memuat sampel: ${e.message}`, 'error'); }
}

async function loadDaftar(ctx) {
  const res = await api('/api/sksppi/sampel', { query: { daftar: 1, tahun: state.tahun, kode: state.kodeFilter } });
  state.daftar = res.data;
  state.warning = res.warning;
  renderDaftar(ctx);
}

function renderAlokasi(ctx) {
  const a = state.alokasi;
  const cols = a.kbliCols;
  const head = cols.map((k) => ({ label: `${k} ${labelKbli(k, state.tahun)}` }));
  const rows = a.rows.map((r) => `<tr>
    <td>${escapeHtml(r.nama_kab)}</td><td class="num">${r.target}</td><td class="num">${r.realisasi}</td>
    ${cols.map((k) => `<td class="num">${r[k]}</td>`).join('')}
    <td class="num">${r._totalKBLI}</td>
    <td><span class="badge ${r._valid ? 'badge-success' : 'badge-danger'}">${r._valid ? 'Sesuai' : 'Tidak sesuai'}</span></td>
    <td>${escapeHtml(r.catatan)}</td>
    <td>${rowActions([{ act: 'edit', label: 'Edit' }], r.kode_kab)}</td></tr>`);
  rows.push(`<tr style="background:var(--primary-soft);font-weight:700"><td>TOTAL</td>
    <td class="num">${a.totalTarget}</td><td class="num">${a.totalRealisasi}</td>
    ${cols.map((k) => `<td class="num">${a.kbliTotals[k]}</td>`).join('')}
    <td colspan="4"></td></tr>`);
  ctx.content.querySelector('#s-alokasi').innerHTML = table([
    { label: 'Kabupaten/Kota' }, { label: 'Target' }, { label: 'Realisasi' }, ...head,
    { label: 'Total KBLI' }, { label: 'Validasi' }, { label: 'Catatan' }, { label: 'Aksi', align: 'center' },
  ], rows, { id: 's-alokasi-table' });
  ctx.content.querySelector('#s-kpi').textContent =
    `Target provinsi: ${a.totalTarget} · Realisasi (dari Daftar Sampel): ${a.totalRealisasi}`;
}

function renderDaftar(ctx) {
  const alert = ctx.content.querySelector('#s-daftar-alert');
  const missingId = state.daftar.filter((r) => !r.id).length;
  alert.innerHTML = state.warning
    ? `<div class="alert alert-warning" style="margin-bottom:10px">${escapeHtml(state.warning)}</div>` : '';
  if (missingId) {
    alert.innerHTML += `<div class="alert alert-warning" style="margin-bottom:10px">
      ${missingId} baris belum punya ID. <button class="btn btn-outline btn-sm" id="s-isi-id">Isi ID otomatis</button></div>`;
    alert.querySelector('#s-isi-id').addEventListener('click', () => isiId(ctx));
  }
  const rows = state.daftar.map((r, i) => `<tr>
    <td class="num">${i + 1}</td><td>${escapeHtml(r.nomor_urut_sampel)}</td><td>${escapeHtml(r.nama_usaha)}</td>
    <td>${escapeHtml(r.kegiatan_utama_usaha)}</td><td>${escapeHtml(r.kode_kategori_usaha)}</td>
    <td>${escapeHtml(r.kategori_lapangan_usaha)}</td><td>${escapeHtml(r.nama_kab)}</td>
    <td>${escapeHtml(r.tahun_berdiri)}</td><td class="num">${formatAngka(r.total_nilai_produksi_2024)}</td>
    <td>${r.id ? rowActions([{ act: 'edit', label: 'Edit' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.id)
      : '<span class="form-hint">isi ID dulu</span>'}</td></tr>`);
  ctx.content.querySelector('#s-daftar').innerHTML = table([
    { label: 'No' }, { label: 'NUS' }, { label: 'Nama Usaha/Perusahaan' }, { label: 'Kegiatan Utama' },
    { label: 'Kode KBLI' }, { label: 'Kategori Lapangan Usaha' }, { label: 'Kabupaten/Kota' },
    { label: 'Tahun Berdiri' }, { label: 'Total Produksi 2024 (Rp)' }, { label: 'Aksi', align: 'center' },
  ], rows, { id: 's-daftar-table', empty: 'Belum ada daftar sampel untuk tahun ini.' });
}

async function isiId(ctx) {
  try {
    const res = await api('/api/sksppi/sampel', { method: 'POST', body: { action: 'isi-id' } });
    toast(`ID diisi untuk ${res.diisi} baris.`, 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}

function openAlokasiForm(ctx, kode) {
  const r = state.alokasi.rows.find((x) => x.kode_kab === kode);
  if (!r) return;
  const cols = state.alokasi.kbliCols;
  const kbliInputs = cols.map((k) => `<div>${field(`${k} · ${labelKbli(k, state.tahun)}`,
    input(`k-${k.replace(/[^A-Z0-9]/g, '_')}`, { type: 'number', min: 0, value: r[k] }))}</div>`).join('');
  const m = openModal({
    title: `Alokasi Sampel — ${r.nama_kab}`,
    bodyHtml: `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Target Sampel', input('a-target', { type: 'number', min: 0, value: r.target }), { required: true })}
        ${field('Realisasi (opsional)', input('a-real', { type: 'number', min: 0, value: r.realisasi }))}
      </div>
      <div class="form-hint" style="margin:6px 0">Total alokasi KBLI harus sama dengan target (jika target &gt; 0).</div>
      <div id="a-sum" class="form-hint" style="margin-bottom:8px"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${kbliInputs}</div>
      ${field('Catatan', textarea('a-catatan', r.catatan || '', { rows: 2 }))}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="a-save">Simpan</button>`,
  });
  const sumEl = m.body.querySelector('#a-sum');
  const updateSum = () => {
    const total = cols.reduce((s, k) => s + Number(m.body.querySelector(`#k-${k.replace(/[^A-Z0-9]/g, '_')}`).value || 0), 0);
    const target = Number(m.body.querySelector('#a-target').value || 0);
    sumEl.innerHTML = `Total KBLI: <b>${total}</b> / Target: <b>${target}</b> ${total === target || target === 0
      ? '<span class="badge badge-success">Sesuai</span>' : '<span class="badge badge-danger">Belum sesuai</span>'}`;
  };
  m.body.querySelectorAll('input').forEach((el) => el.addEventListener('input', updateSum));
  updateSum();

  const btn = m.foot.querySelector('#a-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const kbliData = {};
    cols.forEach((k) => { kbliData[k] = m.body.querySelector(`#k-${k.replace(/[^A-Z0-9]/g, '_')}`).value || 0; });
    const v = readValues(m.body, ['a-target', 'a-real', 'a-catatan']);
    try {
      await api('/api/sksppi/sampel', { method: 'POST', body: {
        action: 'saveAlokasi', tahun: state.tahun, kode_kab: kode,
        target: v['a-target'] || 0, realisasi: v['a-real'] || 0, catatan: v['a-catatan'], kbliData,
      } });
      m.close();
      toast('Alokasi sampel disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

function openDaftarForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Sampel Perusahaan' : 'Tambah Sampel Perusahaan',
    bodyHtml: `
      ${field('Kabupaten/Kota', select('d-kab', kabOptions(ref.kabupaten, r.kode_kab || '', '-- Pilih --')), { required: true })}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Nomor Urut Sampel (NUS)', input('d-nus', { value: r.nomor_urut_sampel || '' }))}
        ${field('Tahun Berdiri', input('d-berdiri', { value: r.tahun_berdiri || '' }))}
      </div>
      ${field('Nama Usaha/Perusahaan', input('d-nama', { value: r.nama_usaha || '' }), { required: true })}
      ${field('Kegiatan Utama Usaha', textarea('d-kegiatan', r.kegiatan_utama_usaha || '', { rows: 2 }))}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Kode Kategori Usaha', input('d-kode', { value: r.kode_kategori_usaha || '', placeholder: 'contoh: C' }), { hint: 'Huruf KBLI (A–V)' })}
        ${field('Total Nilai Produksi 2024 (Rp)', input('d-nilai', { type: 'number', min: 0, value: r.total_nilai_produksi_2024 || 0 }))}
      </div>
      ${field('Kategori Lapangan Usaha (KBLI)', input('d-kategori', { value: r.kategori_lapangan_usaha || '' }))}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="d-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#d-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['d-kab', 'd-nus', 'd-nama', 'd-kegiatan', 'd-kode', 'd-nilai', 'd-kategori', 'd-berdiri']);
    try {
      await api('/api/sksppi/sampel', { method: 'POST', body: {
        action: editing ? 'updateDaftar' : 'addDaftar', id: r.id,
        tahun_survey: state.tahun, kode_kab: v['d-kab'], nomor_urut_sampel: v['d-nus'],
        nama_usaha: v['d-nama'], kegiatan_utama_usaha: v['d-kegiatan'], kode_kategori_usaha: v['d-kode'],
        total_nilai_produksi_2024: v['d-nilai'], kategori_lapangan_usaha: v['d-kategori'], tahun_berdiri: v['d-berdiri'],
      } });
      m.close();
      toast('Data sampel disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeDaftar(ctx, id) {
  const ok = await confirmDialog('Hapus data sampel perusahaan ini?');
  if (!ok) return;
  try {
    await api('/api/sksppi/sampel', { method: 'POST', body: { action: 'deleteDaftar', id } });
    toast('Data sampel dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
