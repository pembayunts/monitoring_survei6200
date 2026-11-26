// ============================================================
// sksppi/js/anomali.js — Menu 5: Anomali SKSPPI
// Mengikuti loadAnomali, renderAnoKPI, renderAnoTable, renderAnoChart,
// openAnoModal, saveAnomali, openTindakLanjut (status_tl) di versi GAS.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml, formatAngka } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, textarea, readValues, rowActions, onRowAction, linkFasihHtml } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';
import { exportRowsToExcel } from '/shared/js/export.js';
import { paginate, renderPager } from '/shared/js/pager.js';

let ref = null;
let state = { tahun: '', kode: '', status: '', rows: [], kpi: null, page: 1, pageSize: 10 };

export async function init(ctx) {
  ref = await loadRef('sksppi');
  state.tahun = ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Anomali</h1><p>Monitoring dan tindak lanjut anomali data SKSPPI</p></div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Tahun:</label>
      <select class="form-select" id="an-tahun" style="width:120px">${options(ref.tahunOptions, state.tahun)}</select>
      <select class="form-select" id="an-kab" style="width:220px">${kabOptions(ref.kabupaten, '', 'Semua Kab/Kota')}</select>
      <select class="form-select" id="an-status" style="width:180px">${options(ref.statusAnomali, '', { placeholder: 'Semua Status' })}</select>
      <button class="btn btn-primary" id="an-add">${icon('plus')}Tambah Anomali</button>
      <button class="btn btn-outline" id="an-xls">${icon('download')}Excel</button>
      <button class="btn btn-outline" id="an-refresh">${icon('refresh')}Refresh</button>`)}
    <div class="stat-grid" id="an-kpi"></div>
    <div class="card" style="margin-top:14px">
      <div class="card-title">Anomali per Kabupaten/Kota</div>
      <div id="an-bars"></div>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="card-title">Daftar Anomali</div>
      <div id="an-table"></div>
      <div id="an-pager" class="pager"></div>
    </div>`;

  // Mengganti filter kembali ke halaman 1
  ctx.content.querySelector('#an-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; state.page = 1; load(ctx); });
  ctx.content.querySelector('#an-kab').addEventListener('change', (e) => { state.kode = e.target.value; state.page = 1; load(ctx); });
  ctx.content.querySelector('#an-status').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; render(ctx); });
  ctx.content.querySelector('#an-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#an-add').addEventListener('click', () => openForm(ctx, null));
  ctx.content.querySelector('#an-xls').addEventListener('click', () => {
    // Excel berisi seluruh data yang difilter, bukan hanya halaman yang tampil
    const data = (state.status ? state.rows.filter((r) => r.status_tl === state.status) : state.rows).map((r) => ({
      No: r.no, 'Kab/Kota': r.nama_kab, 'Nama Perusahaan': r.nama_perusahaan, 'Kategori KBLI': r.kategori || '',
      Materi: r.materi, 'Hasil Pengecekan': r.hasil_pengecekan, Status: r.status_tl,
    }));
    exportRowsToExcel(data, `Anomali_SKSPPI_${state.tahun}`, 'Anomali').catch((e) => toast(e.message, 'error'));
  });
  onRowAction(ctx.content.querySelector('#an-table'), {
    tl: (id) => openStatus(ctx, state.rows.find((r) => r.id === String(id))),
    edit: (id) => openForm(ctx, state.rows.find((r) => r.id === String(id))),
    del: (id) => removeRow(ctx, String(id)),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const res = await api('/api/sksppi/anomali', { query: { tahun: state.tahun, kode: state.kode } });
    state.rows = res.data;
    state.kpi = res.kpi;
    render(ctx);
  } catch (e) { toast(`Gagal memuat anomali: ${e.message}`, 'error'); }
}

function render(ctx) {
  const k = state.kpi;
  ctx.content.querySelector('#an-kpi').innerHTML = [
    ['Perusahaan Bermasalah', formatAngka(k.uniquePerusahaan)],
    ['Total Anomali', formatAngka(k.totalAnomali)],
    ['Selesai Tindak Lanjut', formatAngka(k.selesai)],
    ['% Tindak Lanjut Selesai', `${k.pctSelesai}%`],
  ].map(([l, v]) => `<div class="stat"><div class="stat-label">${l}</div><div class="stat-value">${escapeHtml(v)}</div></div>`).join('');

  // Batang per kabupaten: Belum vs Selesai
  const perKab = {};
  state.rows.forEach((r) => {
    perKab[r.kode_kab] = perKab[r.kode_kab] || { nama: r.nama_kab, total: 0, selesai: 0 };
    perKab[r.kode_kab].total += 1;
    if (r.status_tl === 'Selesai') perKab[r.kode_kab].selesai += 1;
  });
  const max = Math.max(1, ...Object.values(perKab).map((x) => x.total));
  ctx.content.querySelector('#an-bars').innerHTML = ref.kabupaten.map((kb) => {
    const x = perKab[kb.kode] || { total: 0, selesai: 0 };
    const belum = x.total - x.selesai;
    return `<div style="display:grid;grid-template-columns:180px 1fr 40px;gap:10px;align-items:center;margin-bottom:6px">
      <span style="font-size:12.5px">${escapeHtml(kb.nama)}</span>
      <div style="display:flex;height:12px;background:var(--gray-light);border-radius:6px;overflow:hidden">
        <div style="width:${(belum / max) * 100}%;background:#C62828"></div>
        <div style="width:${(x.selesai / max) * 100}%;background:#2E7D32"></div></div>
      <b style="font-size:12.5px">${x.total}</b></div>`;
  }).join('') + '<div class="form-hint">■ merah = belum selesai · ■ hijau = selesai</div>';

  const list = state.status ? state.rows.filter((r) => r.status_tl === state.status) : state.rows;
  const pg = paginate(list, state.page, state.pageSize);
  state.page = pg.page;
  const rows = pg.rows.map((r) => `<tr>
    <td class="ctr">${r.no}</td><td class="kab-left">${escapeHtml(r.nama_kab)}</td><td class="wrap" style="max-width:210px">${escapeHtml(r.nama_perusahaan)}</td>
    <td class="ctr">${linkFasihHtml(r.link_fasih)}</td>
    <td class="ctr">${escapeHtml(r.kategori || '—')}</td><td class="wrap ctr" style="max-width:150px">${escapeHtml(r.materi)}</td><td class="wrap" style="max-width:300px"><span class="ket-text">${escapeHtml(r.hasil_pengecekan)}</span></td>
    <td class="ctr"><span class="badge ${r.status_tl === 'Selesai' ? 'badge-success' : 'badge-danger'}">${r.status_tl === 'Selesai' ? 'Selesai' : 'Belum'}</span></td>
    <td class="wrap jawaban-cell">${r.rincian_tl ? `<span class="ket-text">${escapeHtml(r.rincian_tl)}</span>` : '<span class="ket-dash">-</span>'}</td>
    <td class="ctr">${r.id ? rowActions([
      { act: 'tl', label: 'Tindak Lanjut', icon: 'task', cls: 'btn-act btn-act-tl' },
      { act: 'edit', label: 'Edit' },
      { act: 'del', label: 'Hapus' }], r.id) : '<span class="form-hint">isi ID dulu</span>'}</td></tr>`);
  ctx.content.querySelector('#an-table').innerHTML = table([
    { label: 'No', align: 'center' }, { label: 'Kab/Kota' }, { label: 'Nama Perusahaan' }, { label: 'Link Fasih-SM', align: 'center' }, { label: 'Kategori KBLI', align: 'center' }, { label: 'Materi', align: 'center' },
    { label: 'Hasil Pengecekan' }, { label: 'Status', align: 'center' }, { label: 'Jawaban Tindak Lanjut' }, { label: 'Aksi', align: 'center' },
  ], rows, { id: 'an-data-table', cls: 'tbl-anomali', filtered: !!(state.kode || state.status), empty: state.kode || state.status ? null : 'Belum ada data anomali untuk tahun ini.' });
  renderPager(ctx.content.querySelector('#an-pager'), {
    total: pg.total, page: pg.page, pages: pg.pages, size: state.pageSize,
    onChange: ({ page, size }) => { state.page = page; state.pageSize = size; render(ctx); },
  });
}

function formAnomali(r) {
  return `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupaten, r.kode_kab || '', '-- Pilih --')), { required: true })}
      ${field('Materi (Blok)', select('f-materi', options(ref.materiAnomali, r.materi || '', { placeholder: '-- Pilih --' })), { required: true })}
    </div>
    ${field('Nama Perusahaan Sampel', input('f-nama', { value: r.nama_perusahaan || '' }), { required: true })}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${field('Link Fasih-SM', input('f-link', { type: 'url', value: r.link_fasih || '', placeholder: 'https://...' }))}
      ${field('Kategori KBLI', select('f-kategori', options(ref.kbli, r.kategori || '', { label: (k) => `${k.kode} - ${k.nama}`, value: (k) => k.nama, placeholder: '-- Pilih Kategori --' })))}
    </div>
    ${field('Hasil Pengecekan', textarea('f-hasil', r.hasil_pengecekan || '', { rows: 3 }))}`;
}

function openForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Anomali' : 'Tambah Anomali',
    bodyHtml: formAnomali(r),
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-kab', 'f-materi', 'f-nama', 'f-link', 'f-kategori', 'f-hasil']);
    try {
      await api('/api/sksppi/anomali', { method: 'POST', body: {
        action: editing ? 'update' : 'add', id: r.id, tahun: state.tahun,
        kode_kab: v['f-kab'], materi: v['f-materi'], nama_perusahaan: v['f-nama'], link_fasih: v['f-link'],
        kategori: v['f-kategori'], hasil_pengecekan: v['f-hasil'], status_tl: r.status_tl || 'Belum', rincian_tl: r.rincian_tl || '',
      } });
      m.close();
      toast('Anomali disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

function openStatus(ctx, row) {
  const m = openModal({
    title: 'Tindak Lanjut Anomali',
    bodyHtml: `${field('Status Tindak Lanjut', select('t-status', options(ref.statusAnomali, row.status_tl)))}
      ${field('Rincian Tindak Lanjut', textarea('t-rincian', row.rincian_tl || '', { rows: 4, placeholder: 'Jelaskan tindak lanjut yang sudah dilakukan...' }))}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="t-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#t-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['t-status', 't-rincian']);
    try {
      await api('/api/sksppi/anomali', { method: 'POST', body: {
        action: 'status', id: row.id, status_tl: v['t-status'], rincian_tl: v['t-rincian'],
      } });
      m.close();
      toast('Status tindak lanjut disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, id) {
  const ok = await confirmDialog('Hapus data anomali ini?');
  if (!ok) return;
  try {
    await api('/api/sksppi/anomali', { method: 'POST', body: { action: 'delete', id } });
    toast('Data anomali dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
