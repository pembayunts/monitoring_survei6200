// ============================================================
// sksppi/js/admin.js — Menu 4: Admin SKSPPI
// Mengikuti loadAdmin, openAdmModal, saveAdmin, deleteAdmRow di versi GAS.
// ============================================================
import { api, guardSubmit } from '/shared/js/api-client.js';
import { loadRef } from '/shared/js/refs.js';
import { escapeHtml } from '/shared/js/helpers.js';
import { options, kabOptions, filterBar, table, field, input, select, readValues, rowActions, onRowAction } from '/shared/js/forms.js';
import { icon } from '/shared/js/icons.js';
import { openModal, toast, confirmDialog } from '/shared/js/ui.js';

let ref = null;
let state = { tahun: '', rows: [] };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function init(ctx) {
  ref = await loadRef('sksppi');
  state.tahun = ref.tahunOptions[0];
  ctx.content.innerHTML = `
    <div class="page-head"><h1>Manajemen Admin</h1><p>Kelola admin SKSPPI per kabupaten/kota</p></div>
    ${filterBar(`
      <label class="form-label" style="margin:0">Tahun:</label>
      <select class="form-select" id="ad-tahun" style="width:130px">${options(ref.tahunOptions, state.tahun)}</select>
      <button class="btn btn-primary" id="ad-add">${icon('plus')}Tambah Admin</button>
      <button class="btn btn-outline" id="ad-refresh">${icon('refresh')}Refresh</button>`)}
    <div class="card"><div class="card-title">Daftar Admin</div><div id="ad-table"></div></div>`;

  ctx.content.querySelector('#ad-tahun').addEventListener('change', (e) => { state.tahun = e.target.value; load(ctx); });
  ctx.content.querySelector('#ad-refresh').addEventListener('click', () => load(ctx));
  ctx.content.querySelector('#ad-add').addEventListener('click', () => openForm(ctx, null));
  onRowAction(ctx.content.querySelector('#ad-table'), {
    edit: (id) => openForm(ctx, state.rows.find((r) => r.id === String(id))),
    del: (id) => removeRow(ctx, String(id)),
  });
  await load(ctx);
}

async function load(ctx) {
  try {
    const res = await api('/api/sksppi/admin', { query: { tahun: state.tahun } });
    state.rows = res.data;
    const rows = state.rows.map((r, i) => `<tr>
      <td class="num">${i + 1}</td><td>${escapeHtml(r.tahun)}</td><td>${escapeHtml(r.kode_kab)}</td>
      <td>${escapeHtml(r.nama_kab)}</td><td>${escapeHtml(r.nama_admin)}</td><td>${escapeHtml(r.email)}</td>
      <td>${r.id ? rowActions([{ act: 'edit', label: 'Edit' }, { act: 'del', label: 'Hapus', cls: 'btn-danger' }], r.id) : '<span class="form-hint">isi ID dulu</span>'}</td></tr>`);
    ctx.content.querySelector('#ad-table').innerHTML = table([
      { label: 'No' }, { label: 'Tahun' }, { label: 'Kode' }, { label: 'Kabupaten/Kota' },
      { label: 'Nama Admin' }, { label: 'Email BPS' }, { label: 'Aksi', align: 'center' },
    ], rows, { empty: 'Belum ada admin untuk tahun ini.' });
  } catch (e) { toast(`Gagal memuat admin: ${e.message}`, 'error'); }
}

function openForm(ctx, row) {
  const editing = !!row;
  const r = row || {};
  const m = openModal({
    title: editing ? 'Edit Admin' : 'Tambah Admin',
    bodyHtml: `
      ${field('Kabupaten/Kota', select('f-kab', kabOptions(ref.kabupaten, r.kode_kab || '', '-- Pilih --')), { required: true })}
      ${field('Nama Admin', input('f-nama', { value: r.nama_admin || '' }), { required: true })}
      ${field('Email BPS Admin', input('f-email', { type: 'email', value: r.email || '' }), { required: true })}`,
    footHtml: `<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" id="f-save">Simpan</button>`,
  });
  const btn = m.foot.querySelector('#f-save');
  btn.addEventListener('click', guardSubmit(btn, async () => {
    const v = readValues(m.body, ['f-kab', 'f-nama', 'f-email']);
    if (!EMAIL_RE.test(v['f-email'])) { toast('Format email tidak valid.', 'error'); return; }
    try {
      await api('/api/sksppi/admin', { method: 'POST', body: {
        action: editing ? 'update' : 'add', id: r.id, tahun: state.tahun,
        kode_kab: v['f-kab'], nama_admin: v['f-nama'], email: v['f-email'],
      } });
      m.close();
      toast('Data admin disimpan.', 'success');
      await load(ctx);
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function removeRow(ctx, id) {
  const ok = await confirmDialog('Hapus data admin ini?');
  if (!ok) return;
  try {
    await api('/api/sksppi/admin', { method: 'POST', body: { action: 'delete', id } });
    toast('Data admin dihapus.', 'success');
    await load(ctx);
  } catch (e) { toast(e.message, 'error'); }
}
