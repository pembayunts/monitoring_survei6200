// ============================================================
// sklnpt/js/admin.js — Menu 4: Admin Kab/Kota SKLNPT
// Mengikuti loadAdmin, openAddAdmin, saveAdmin, deleteAdminRow di JS.html.
// Aturan: maksimal 2 admin per kab/kota per triwulan (dicek di server).
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, readValues, rowActions, onRowAction, triwulanList } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';

let ref = null;
let state = { tahun: '2026', triwulan: 'Triwulan IV', rows: [] };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function init(ctx) {
  ref = await loadRef('sklnpt');
  ctx.content.innerHTML = `
    <div class="page-head">
      <h1>Manajemen Admin</h1>
      <p>Kelola admin FASIH-SM SKLNPT (maksimal 2 admin per kabupaten/kota)</p>
    </div>
    ${filterBar(`
      <select class="form-select" id="a-tahun" style="width:120px">${options(ref.tahunOptions, state.tahun)}</select>
      <select class="form-select" id="a-triwulan" style="width:150px">${options(triwulanList(state.tahun), state.triwulan)}</select>
      <button class="btn btn-primary" id="a-add">${icon('plus')}Tambah Admin</button>
      <button class="btn btn-outline" id="a-refresh">${icon('refresh')}Refresh</button>`)}
    <div class="card"><div class="card-title">Daftar Admin</div><div id="a-table"></div></div>`;

  ctx.content.querySelector('#a-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; syncTriwulan(ctx); load(ctx); });
  ctx.content.querySelector('#a-triwulan').addEventListener('change', (e) => { state.triwulan = e.target.value; load(ctx); });
  ctx.content.querySelector('#a-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#a-add').addEventListener('click', () => openForm(ctx, null));
  onRowAction(ctx.content.querySelector('#a-table'), {
    edit: (row) => openForm(ctx, state.rows.find((r) => r.rowNumber === row)),
    del: (row) => removeRow(ctx, row),
  });
  await load(ctx);
}

// Pilihan triwulan mengikuti tahun: Tambahan hanya untuk 2026 (sama dengan menu Sampel).
function syncTriwulan(ctx) {
  const el = ctx.content.querySelector('#a-triwulan');
  const daftar = triwulanList(state.tahun);
  el.innerHTML = options(daftar, state.triwulan);
  if (!daftar.includes(state.triwulan)) { state.triwulan = 'Triwulan IV'; el.value = state.triwulan; }
}

async function load(ctx) {
  try {
    const res = await api('/api/sklnpt/admin', { query: { tahun: state.tahun, triwulan: state.triwulan } });
    state.rows = res.data;
    const rows = state.rows.map((r, i) => `<tr>
      <td class="num">${i + 1}</td><td>${escapeHtml(r.tahun)}</td><td>${escapeHtml(r.triwulan)}</td>
      <td>${escapeHtml(r.kode)}</td><td>${escapeHtml(r.kabupaten)}</td><td>${escapeHtml(r.namaAdmin)}</td>
      <td>${escapeHtml(r.email)}</td>
      <td>${rowActions([{ act: 'edit', label: 'Edit' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.rowNumber)}</td></tr>`);
    ctx.content.querySelector('#a-table').innerHTML = table(
      [{ label: 'No' }, { label: 'Tahun' }, { label: 'Triwulan' }, { label: 'Kode' }, { label: 'Kabupaten/Kota' },
        { label: 'Nama Admin' }, { label: 'Email' }, { label: 'Aksi', align: 'center' }],
      rows, { empty: 'Belum ada admin untuk periode ini.' });
  } catch (e) { toast(`Gagal memuat admin: ${e.message}`, 'error'); }
}

function openForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Admin' : 'Tambah Admin',
    bodyHtml: `
      ${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupatenMonitoring, r.kode || '', '-- Pilih --')), { required: true })}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        ${field('Tahun', select('f-tahun', options(ref.tahunOptions, r.tahun || state.tahun)))}
        ${field('Triwulan', select('f-triwulan', options(triwulanList(r.tahun || state.tahun), r.triwulan || state.triwulan)))}
      </div>
      ${field('Nama Admin', input('f-nama', { value: r.namaAdmin || '' }), { required: true })}
      ${field('Email BPS', input('f-email', { type: 'email', value: r.email || '' }), { required: true })}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  m.body.querySelector('#f-tahun').addEventListener('change', (e) => {
    m.body.querySelector('#f-triwulan').innerHTML = options(triwulanList(e.target.value), 'Triwulan IV');
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-kab', 'f-tahun', 'f-triwulan', 'f-nama', 'f-email']);
    if (!EMAIL_RE.test(v['f-email'])) { toast('Format email tidak valid.', 'error'); return; }
    try {
      await api('/api/sklnpt/admin', { method: 'POST', body: {
        action: editing ? 'update' : 'add', rowNumber: r.rowNumber,
        kode: v['f-kab'], tahun: v['f-tahun'], triwulan: v['f-triwulan'],
        namaAdmin: v['f-nama'], email: v['f-email'],
      } });
      m.close();
      toast(editing ? 'Data admin diperbarui.' : 'Admin berhasil ditambahkan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, rowNumber) {
  const ok = await confirmDialog('Hapus data admin ini?');
  if (!ok) return;
  try {
    await api('/api/sklnpt/admin', { method: 'POST', body: { action: 'delete', rowNumber } });
    toast('Data admin dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
