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
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { exportTableToExcel, exportRowsToExcel } from '/shared/js/export.js';
import { kbliOptions, kbliValueFor, kbliLabel, pisahKbli } from './klasifikasi-kbli.js';

let ref = null;
// pageSize 0 = tampilkan semua baris
let state = { tahun: '', alokasi: null, daftar: [], kodeFilter: '', warning: null, idKosong: 0, page: 1, pageSize: 10, kbliFilter: '', search: '', alokFilter: 'all' };

// Baris daftar setelah filter Jenis KBLI dan pencarian (pencarian sebagian, semua kata harus cocok)
function filteredDaftar() {
  const q = state.search.trim().toLowerCase();
  const terms = q ? q.split(/\s+/) : [];
  return state.daftar.filter((r) => {
    if (state.kbliFilter && kbliValueFor(r.kode_kategori_usaha, state.tahun, ref.tahunKbliBaruMulai) !== state.kbliFilter) return false;
    if (!terms.length) return true;
    const hay = [
      r.nomor_urut_sampel, r.nama_kab, r.nama_usaha, r.kode_kategori_usaha, r.kategori_lapangan_usaha,
      kbliLabel(r.kode_kategori_usaha, state.tahun, ref.tahunKbliBaruMulai, r.kategori_lapangan_usaha),
      r.kegiatan_utama_usaha, r.tahun_berdiri, r.total_nilai_produksi_2024, formatAngka(r.total_nilai_produksi_2024),
    ].join(' ').toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

// Pilihan Jenis KBLI mengikuti tahun sampel yang dipilih
function kbliFilterOptions() {
  return `<option value="">Semua KBLI</option>` + kbliOptions(state.tahun, ref.tahunKbliBaruMulai)
    .map((o) => `<option value="${escapeHtml(o.value)}"${o.value === state.kbliFilter ? ' selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
}
const SIZE_OPTIONS = [{ v: '10', l: '10 baris' }, { v: '20', l: '20 baris' }, { v: '50', l: '50 baris' }, { v: 'all', l: 'Semua baris' }];

// Label kolom nilai produksi mengikuti tahun sebelum tahun sampel (mis. 2026 -> "Nilai Produksi 2025")
const labelNilai = () => `Nilai Produksi ${Number(state.tahun) - 1}`;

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
      <button class="btn btn-outline" id="s-refresh">${icon('refresh')}Refresh</button>
      <button class="btn btn-outline" id="s-xls-a">${icon('download')}Excel Alokasi</button>`)}
    <div class="card">
      <div id="s-alokasi"></div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-title">Daftar Sampel Perusahaan</div>
      <div id="s-daftar-alert"></div>
      ${filterBar(`
        <select class="form-select" id="s-kab-d" style="width:220px">${kabOptions(ref.kabupaten, '', 'Semua Kab/Kota')}</select>
        <select class="form-select" id="s-kbli-d" style="width:260px">${kbliFilterOptions()}</select>
        <input class="form-control" id="s-search-d" type="search" placeholder="Cari No, NUS, nama, KBLI, kegiatan, dll..." style="width:280px">
        <button class="btn btn-primary" id="s-add-d">${icon('plus')}Tambah Sampel</button>
        <button class="btn btn-outline" id="s-xls-d">${icon('download')}Excel Daftar</button>`)}
      <div id="s-daftar"></div>
      <div id="s-daftar-pager" class="pager"></div>
    </div>`;

  ctx.content.querySelector('#s-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; state.page = 1; state.kbliFilter = ''; load(ctx); });
  ctx.content.querySelector('#s-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#s-kab-d').addEventListener('change', (e) => { state.kodeFilter = e.target.value; state.page = 1; loadDaftar(ctx); });
  ctx.content.querySelector('#s-kbli-d').addEventListener('change', (e) => { state.kbliFilter = e.target.value; state.page = 1; renderDaftar(ctx); });
  let searchTimer = null;
  ctx.content.querySelector('#s-search-d').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.search = e.target.value; state.page = 1; renderDaftar(ctx); }, 250);
  });
  ctx.content.querySelector('#s-add-d').addEventListener('click', () => openDaftarForm(ctx, null));
  ctx.content.querySelector('#s-xls-a').addEventListener('click', () => {
    exportTableToExcel(ctx.content.querySelector('#s-alokasi-table'), `Alokasi_KBLI_SKSPPI_${state.tahun}`).catch((e) => toast(e.message, 'error'));
  });
  ctx.content.querySelector('#s-xls-d').addEventListener('click', () => {
    // Excel berisi seluruh daftar sampel yang difilter (bukan hanya halaman yang tampil)
    exportRowsToExcel(filteredDaftar().map((r, i) => ({
      No: i + 1, NUS: r.nomor_urut_sampel, 'Kabupaten/Kota': r.nama_kab, 'Nama Perusahaan': r.nama_usaha,
      'Kode KBLI': kbliLabel(r.kode_kategori_usaha, state.tahun, ref.tahunKbliBaruMulai, r.kategori_lapangan_usaha),
      'Kegiatan Utama': r.kegiatan_utama_usaha,
      'Tahun Berdiri': r.tahun_berdiri, [labelNilai()]: r.total_nilai_produksi_2024,
    })), `Daftar_Sampel_SKSPPI_${state.tahun}`, 'Daftar Sampel')
      .catch((e) => toast(e.message, 'error'));
  });
  onRowAction(ctx.content.querySelector('#s-alokasi'), { edit: (kode) => openAlokasiForm(ctx, String(kode)) });
  initAlokasiUi(ctx);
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

// Status sel: 'nil' = target 0 dan realisasi 0, 'ok' = sama, 'no' = kurang, 'mid' = lebih
// (termasuk target 0 dengan realisasi > 0). Hanya untuk tampilan, tidak mengubah perhitungan.
const statusSel = (r, t) => {
  if (r === 0 && t === 0) return 'nil';
  if (r === t) return 'ok';
  return r < t ? 'no' : 'mid';
};

// Format sel Realisasi/Target:
// - target 0 dan realisasi 0: titik (kosong)
// - realisasi = target: angka saja, hijau tanpa latar
// - kurang: r/t latar merah; lebih: r/t latar kuning
// - target 0 dengan realisasi > 0: angka realisasi latar kuning
// - visible = false (tidak lolos filter): sel dikosongkan
function rtChip(r, t, visible = true) {
  if (!visible) return '';
  const T = Number(t) || 0;
  const s = statusSel(r, T);
  if (s === 'nil') return '<span class="e" aria-hidden="true"></span>';
  if (s === 'ok') return `<span class="rt rt-ok">${r}</span>`;
  if (s === 'mid' && T === 0) return `<span class="rt rt-mid">${r}</span>`;
  return `<span class="rt ${s === 'no' ? 'rt-no' : 'rt-mid'}">${r}/${T}</span>`;
}

// Teks tooltip sel, mengikuti data sel itu sendiri: "Katingan - B. Pertambangan. 1 dari 1."
function tipSel(kab, judul, r, t) {
  const T = Number(t) || 0;
  const head = `${kab} - ${judul}.`;
  if (statusSel(r, T) === 'nil') return `${head} Tidak ada alokasi.`;
  if (T === 0) return `${head} Tidak ada alokasi, realisasi ${r}.`;
  return `${head} ${r} dari ${T}.`;
}

const FILTER_ALO = [['all', 'Semua'], ['mid', 'Lebih'], ['no', 'Kurang'], ['ok', 'Sesuai']];

function renderAlokasi(ctx) {
  const a = state.alokasi;
  const cols = a.kbliCols;
  const f = state.alokFilter || 'all';
  const lab = (k) => `${k} ${labelKbli(k, state.tahun)}`;
  const judulKbli = (k) => `${k}. ${labelKbli(k, state.tahun)}`;
  // Realisasi per kategori dihitung dari Daftar Sampel Perusahaan (tanpa input manual)
  const realKbli = (r, k) => (r.realisasi_kbli && r.realisasi_kbli[k]) || 0;
  const targetKbli = (r, k) => Number(r[k]) || 0;
  const totalReal = (r) => cols.reduce((s, k) => s + realKbli(r, k), 0);
  const cocok = (r, k) => f === 'all' || statusSel(realKbli(r, k), targetKbli(r, k)) === f;

  // Ringkasan dan jumlah sel per status (hanya untuk tampilan; rumus tidak berubah)
  let kurang = 0;
  let lebih = 0;
  const jml = { ok: 0, no: 0, mid: 0 };
  a.rows.forEach((r) => cols.forEach((k) => {
    const real = realKbli(r, k);
    const tgt = targetKbli(r, k);
    if (real < tgt) kurang += tgt - real; else if (real > tgt) lebih += real - tgt;
    const s = statusSel(real, tgt);
    if (s !== 'nil') jml[s] += 1;
  }));

  // Baris yang punya minimal satu sel sesuai filter; sel lain dikosongkan
  const rowsShown = a.rows.filter((r) => f === 'all' || cols.some((k) => cocok(r, k)));

  let info = 'Menampilkan semua kabupaten/kota dan KBLI.';
  if (f !== 'all') {
    let n = 0;
    let selisih = 0;
    a.rows.forEach((r) => cols.forEach((k) => {
      if (!cocok(r, k)) return;
      n += 1;
      selisih += Math.abs(realKbli(r, k) - targetKbli(r, k));
    }));
    info = f === 'mid' ? `Kelebihan ${selisih} sampel pada ${n} sel`
      : f === 'no' ? `Kekurangan ${selisih} sampel pada ${n} sel`
        : `${n} sel sesuai target`;
  }

  const body = rowsShown.map((r) => `<tr>
    <td class="kab-left"><span class="kab-n">${escapeHtml(r.nama_kab)}</span></td>
    ${cols.map((k) => {
      const real = realKbli(r, k);
      const tgt = targetKbli(r, k);
      return `<td class="ctr" data-tip="${escapeHtml(tipSel(r.nama_kab, judulKbli(k), real, tgt))}">${rtChip(real, tgt, cocok(r, k))}</td>`;
    }).join('')}
    <td class="ctr" data-tip="${escapeHtml(tipSel(r.nama_kab, 'Total Kabkot', totalReal(r), r._totalKBLI))}">${rtChip(totalReal(r), r._totalKBLI)}</td>
    <td class="ctr">${rowActions([{ act: 'edit', label: 'Edit', icon: 'edit', cls: 'btn-act btn-act-edit' }], r.kode_kab)}</td></tr>`).join('')
    || `<tr><td colspan="${cols.length + 3}" class="alo-empty">Tidak ada sel yang sesuai filter ini.</td></tr>`;

  const totRealKbli = (k) => a.rows.reduce((s, r) => s + realKbli(r, k), 0);
  const totRealAll = a.rows.reduce((s, r) => s + totalReal(r), 0);
  const totTargetAll = cols.reduce((s, k) => s + (a.kbliTotals[k] || 0), 0);
  // Baris total tidak ikut filter
  const foot = `<tr class="rt-total">
    <td class="kab-left"><span class="alo-tk">Provinsi</span><span class="kab-n">Total Kalteng</span></td>
    ${cols.map((k) => `<td class="ctr" data-tip="${escapeHtml(tipSel('Total Kalteng', judulKbli(k), totRealKbli(k), a.kbliTotals[k] || 0))}">${rtChip(totRealKbli(k), a.kbliTotals[k] || 0)}</td>`).join('')}
    <td class="ctr" data-tip="${escapeHtml(tipSel('Total Kalteng', 'Total Kabkot', totRealAll, totTargetAll))}">${rtChip(totRealAll, totTargetAll)}</td>
    <td class="ctr">-</td></tr>`;

  const spItem = (label, val, cls = '') => `<div class="alo-sp">
    <div class="alo-sp-l">${label}</div><div class="alo-sp-v ${cls}">${val}</div></div>`;

  // Daftar untuk layar kecil (HP): satu kartu per kabupaten/kota, sel sesuai filter saja
  const mobile = rowsShown.map((r) => `<div class="alo-m">
      <div class="alo-m-head"><div><div class="alo-m-name">${escapeHtml(r.nama_kab)}</div></div>
        <div class="alo-m-act">${rtChip(totalReal(r), r._totalKBLI)}
        ${rowActions([{ act: 'edit', label: 'Edit', icon: 'edit', cls: 'btn-act btn-act-edit' }], r.kode_kab)}</div></div>
      <div class="alo-m-grid">${cols.filter((k) => cocok(r, k)).map((k) => {
        const real = realKbli(r, k);
        const tgt = targetKbli(r, k);
        return `<div class="alo-m-cell" data-tip="${escapeHtml(tipSel(r.nama_kab, judulKbli(k), real, tgt))}">
          <span class="alo-m-k">${escapeHtml(k)}</span>${rtChip(real, tgt)}</div>`;
      }).join('')}</div></div>`).join('');
  const mobileTotal = `<div class="alo-m alo-m-total">
      <div class="alo-m-head"><div><span class="alo-tk">Provinsi</span><div class="alo-m-name">Total Kalteng</div></div>
        ${rtChip(totRealAll, totTargetAll)}</div>
      <div class="alo-m-grid">${cols.map((k) => `<div class="alo-m-cell" data-tip="${escapeHtml(tipSel('Total Kalteng', judulKbli(k), totRealKbli(k), a.kbliTotals[k] || 0))}"><span class="alo-m-k">${escapeHtml(k)}</span>${rtChip(totRealKbli(k), a.kbliTotals[k] || 0)}</div>`).join('')}</div></div>`;

  const segBtns = FILTER_ALO.map(([v, l]) => `<button type="button" data-f="${v}" class="${f === v ? 'on' : ''}" aria-pressed="${f === v}">${l}${v === 'all' ? '' : ` <em>${jml[v]}</em>`}</button>`).join('');

  ctx.content.querySelector('#s-alokasi').innerHTML = `
    <div class="alo-head">
      <div>
        <div class="alo-kicker">Kalimantan Tengah · ${a.rows.length} kab/kota · ${cols.length} KBLI</div>
        <h2 class="alo-title">Alokasi Target Sampel per KBLI</h2>
      </div>
      <p class="alo-lede">Setiap sel menampilkan realisasi / target. Realisasi dihitung otomatis dari Daftar Sampel Perusahaan.</p>
    </div>
    <div class="alo-spec" aria-label="Ringkasan">
      ${spItem('Target provinsi', a.totalTarget)}
      ${spItem('Realisasi', a.totalRealisasi)}
      ${spItem('Masih kurang', kurang, kurang ? 'neg' : '')}
      ${spItem('Lebih', lebih, lebih ? 'pos' : '')}
    </div>
    <div class="alo-bar">
      <p class="alo-info" aria-live="polite">${info}</p>
      <div class="seg alo-seg" role="group" aria-label="Filter status realisasi">${segBtns}</div>
    </div>
    <div class="table-wrap alo-tbl"><table class="table tbl-alokasi" id="s-alokasi-table">
    <thead>
      <tr>
        <th rowspan="2" class="kab-h">Kabupaten/Kota</th>
        <th colspan="${cols.length + 1}" class="grp-h">Realisasi / Target</th>
        <th rowspan="2">Aksi</th>
      </tr>
      <tr>
        ${cols.map((k) => `<th class="sub-h" title="${escapeHtml(labelKbli(k, state.tahun))}">${escapeHtml(lab(k))}</th>`).join('')}
        <th class="sub-h">Total Kabkot</th>
      </tr>
    </thead>
    <tbody>${body}${foot}</tbody></table></div>
    <div class="alo-mlist">${mobile}${mobileTotal}</div>
    <div class="rt-legend alo-foot" role="note" aria-label="Keterangan warna">
      <span><i class="rt-sw rt-ok" aria-hidden="true"></i>Hijau: realisasi = target</span>
      <span><i class="rt-sw rt-no" aria-hidden="true"></i>Merah: realisasi kurang dari target</span>
      <span><i class="rt-sw rt-mid" aria-hidden="true"></i>Kuning: realisasi lebih dari target</span>
      <span><i class="e" aria-hidden="true"></i>Titik: tidak ada alokasi</span>
    </div>`;
}

// Interaksi tabel alokasi: filter status, tooltip sel (hover untuk kursor, tap untuk layar sentuh)
function initAlokasiUi(ctx) {
  const alo = ctx.content.querySelector('#s-alokasi');
  const tip = document.createElement('div');
  tip.className = 'alo-tip';
  tip.setAttribute('role', 'tooltip');
  ctx.content.appendChild(tip);
  let aktif = null;
  const hide = () => { aktif = null; tip.classList.remove('on'); };
  const show = (el) => {
    if (el === aktif) return;
    aktif = el;
    tip.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    let y = r.top - h - 8;
    if (y < 8) y = r.bottom + 8;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
    tip.classList.add('on');
  };

  alo.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest('[data-tip]');
    if (el) show(el); else hide();
  });
  alo.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  alo.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-f]');
    if (btn) {
      state.alokFilter = btn.dataset.f;
      hide();
      renderAlokasi(ctx);
      return;
    }
    const el = e.target.closest('[data-tip]');
    if (el) show(el); else hide();
  });
  // Ketuk di luar tabel, menggulir, atau mengubah ukuran layar menutup tooltip
  ctx.content.addEventListener('pointerdown', (e) => { if (!alo.contains(e.target)) hide(); });
  ctx.content.addEventListener('scroll', hide, { capture: true, passive: true });
  window.addEventListener('resize', hide, { passive: true });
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
  // Halaman dan jumlah baris (default 10)
  const list = filteredDaftar();
  const total = list.length;
  const size = state.pageSize;
  const pages = size ? Math.max(1, Math.ceil(total / size)) : 1;
  if (state.page > pages) state.page = pages;
  const start = size ? (state.page - 1) * size : 0;
  const pageRows = size ? list.slice(start, start + size) : list;
  const sedangFilter = !!(state.kbliFilter || state.search.trim());
  ctx.content.querySelector('#s-kbli-d').innerHTML = kbliFilterOptions();

  // Kolom rata kiri: Kabupaten/Kota, Nama Perusahaan, Kategori Lapangan Usaha, Kegiatan Utama (td-left)
  const rows = pageRows.map((r, i) => `<tr>
    <td>${start + i + 1}</td><td>${escapeHtml(r.nomor_urut_sampel)}</td><td class="td-left">${escapeHtml(r.nama_kab)}</td>
    <td class="td-left">${escapeHtml(r.nama_usaha)}</td>
    <td>${escapeHtml(kbliLabel(r.kode_kategori_usaha, state.tahun, ref.tahunKbliBaruMulai, r.kategori_lapangan_usaha))}</td>
    <td class="td-left">${escapeHtml(r.kegiatan_utama_usaha)}</td>
    <td>${escapeHtml(r.tahun_berdiri)}</td><td>${formatAngka(r.total_nilai_produksi_2024)}</td>
    <td>${r.id ? rowActions([{ act: 'edit', label: 'Edit' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.id)
      : '<span class="form-hint">isi ID dulu</span>'}</td></tr>`);
  ctx.content.querySelector('#s-daftar').innerHTML = table([
    { label: 'No' }, { label: 'NUS' }, { label: 'Kabupaten/Kota' }, { label: 'Nama Perusahaan' },
    { label: 'Kode KBLI' }, { label: 'Kegiatan Utama' },
    { label: 'Tahun Berdiri' }, { label: labelNilai() }, { label: 'Aksi' },
  ], rows, { id: 's-daftar-table', cls: 'tbl-monitoring', filtered: sedangFilter,
    empty: sedangFilter ? null : 'Belum ada daftar sampel untuk tahun ini.' });

  const sizeOpts = SIZE_OPTIONS.map((o) => `<option value="${o.v}"${(o.v === 'all' ? 0 : Number(o.v)) === size ? ' selected' : ''}>${o.l}</option>`).join('');
  ctx.content.querySelector('#s-daftar-pager').innerHTML = `
    <div class="pager-size"><label for="s-size-d">Tampilkan</label><select class="form-select" id="s-size-d" style="width:auto">${sizeOpts}</select></div>
    <div class="pager-nav">
      <button class="btn btn-outline btn-sm" id="s-prev-d" ${state.page <= 1 || !size ? 'disabled' : ''}>‹ Sebelumnya</button>
      <span class="form-hint">Halaman ${size ? state.page : 1} dari ${pages} · ${formatAngka(total)} data</span>
      <button class="btn btn-outline btn-sm" id="s-next-d" ${!size || state.page >= pages ? 'disabled' : ''}>Berikutnya ›</button>
    </div>`;
  ctx.content.querySelector('#s-size-d').addEventListener('change', (e) => {
    state.pageSize = e.target.value === 'all' ? 0 : Number(e.target.value);
    state.page = 1;
    renderDaftar(ctx);
  });
  ctx.content.querySelector('#s-prev-d').addEventListener('click', () => { state.page -= 1; renderDaftar(ctx); });
  ctx.content.querySelector('#s-next-d').addEventListener('click', () => { state.page += 1; renderDaftar(ctx); });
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
  const idOf = (k) => `k-${k.replace(/[^A-Z0-9]/g, '_')}`;
  const kbliInputs = cols.map((k) => `<div>${field(`${k} · ${labelKbli(k, state.tahun)}`,
    input(idOf(k), { type: 'number', min: 0, value: r[k] }))}</div>`).join('');
  const m = openModal({
    title: `Target Sampel per KBLI — ${r.nama_kab}`,
    bodyHtml: `
      <div class="form-hint" style="margin-bottom:8px">Isi target per kategori KBLI. Realisasi dihitung otomatis dari Daftar Sampel Perusahaan dan tidak diisi di sini.</div>
      <div id="a-sum" class="form-hint" style="margin-bottom:8px"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${kbliInputs}</div>`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="a-save">Simpan</button>`,
  });
  const sumEl = m.body.querySelector('#a-sum');
  const updateSum = () => {
    const total = cols.reduce((s, k) => s + Number(m.body.querySelector(`#${idOf(k)}`).value || 0), 0);
    sumEl.innerHTML = `Target kabupaten/kota (total KBLI): <b>${total}</b>`;
  };
  m.body.querySelectorAll('input').forEach((el) => el.addEventListener('input', updateSum));
  updateSum();

  const btn = m.foot.querySelector('#a-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const kbliData = {};
    cols.forEach((k) => { kbliData[k] = Number(m.body.querySelector(`#${idOf(k)}`).value || 0); });
    const target = cols.reduce((s, k) => s + kbliData[k], 0);
    try {
      await api('/api/sksppi/sampel', { method: 'POST', body: {
        action: 'saveAlokasi', tahun: state.tahun, kode_kab: kode,
        target, realisasi: r.realisasi, catatan: r.catatan || '', kbliData,
      } });
      m.close();
      toast('Target sampel disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

function openDaftarForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  // Klasifikasi mengikuti tahun sampel (saat edit: tahun pada baris itu)
  const tahunSampel = r.tahun_survei || state.tahun;
  const kodeTerpilih = kbliValueFor(r.kode_kategori_usaha, tahunSampel, ref.tahunKbliBaruMulai);
  const kbliList = kbliOptions(tahunSampel, ref.tahunKbliBaruMulai);
  // Kode lama yang tidak ada di daftar tahun ini tetap ditampilkan agar tidak hilang saat disimpan
  if (kodeTerpilih && !kbliList.some((o) => o.value === kodeTerpilih)) {
    kbliList.push({ value: kodeTerpilih, label: `${kodeTerpilih} (kode lama)` });
  }
  const kbliOpsHtml = options(kbliList, kodeTerpilih, {
    label: (o) => o.label, value: (o) => o.value, placeholder: '-- Pilih klasifikasi --',
  });
  const labelNilaiForm = `Nilai Produksi ${Number(tahunSampel) - 1} (Rp)`;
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
        ${field('Kode KBLI (Kategori Usaha)', select('d-kode', kbliOpsHtml), { hint: `Klasifikasi tahun ${tahunSampel}` })}
        ${field(labelNilaiForm, input('d-nilai', { type: 'number', min: 0, value: r.total_nilai_produksi_2024 || 0 }))}
      </div>`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="d-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#d-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['d-kab', 'd-nus', 'd-nama', 'd-kegiatan', 'd-kode', 'd-nilai', 'd-berdiri']);
    // Satu pilihan KBLI dipisah menjadi dua kolom database saat disimpan
    const klas = pisahKbli(v['d-kode'], tahunSampel, ref.tahunKbliBaruMulai, r.kategori_lapangan_usaha || '');
    try {
      await api('/api/sksppi/sampel', { method: 'POST', body: {
        action: editing ? 'updateDaftar' : 'addDaftar', id: r.id,
        tahun_survey: state.tahun, kode_kab: v['d-kab'], nomor_urut_sampel: v['d-nus'],
        nama_usaha: v['d-nama'], kegiatan_utama_usaha: v['d-kegiatan'],
        kode_kategori_usaha: klas.kode, kategori_lapangan_usaha: klas.nama,
        total_nilai_produksi_2024: v['d-nilai'], tahun_berdiri: v['d-berdiri'],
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
