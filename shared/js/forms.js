// ============================================================
// shared/js/forms.js
// Pembantu form dan tabel: opsi <select>, input bersama, tabel HTML.
// Semua teks dari database di-escape agar aman.
// ============================================================
import { escapeHtml } from './helpers.js';
import { icon } from './icons.js';
import { emptyRow } from './empty.js';

// Opsi <option> dari daftar. items: array; label/value dari fungsi atau kunci objek.
export function options(items, selected = '', { label = (x) => x, value = (x) => x, placeholder = null } = {}) {
  const head = placeholder !== null ? `<option value="">${escapeHtml(placeholder)}</option>` : '';
  return head + items.map((it) => {
    const v = String(value(it));
    return `<option value="${escapeHtml(v)}"${String(selected) === v ? ' selected' : ''}>${escapeHtml(label(it))}</option>`;
  }).join('');
}

// Daftar kab/kota: value = kode, label = nama.
export function kabOptions(list, selected = '', placeholder = null) {
  return options(list, selected, { label: (k) => k.nama, value: (k) => k.kode, placeholder });
}

// Daftar triwulan. Tambahan hanya untuk tahun 2026 (sesuai GAS).
export function triwulanList(tahun) {
  const base = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV'];
  return String(tahun) === '2026' ? [...base, 'Tambahan'] : base;
}

// Field form berlabel. Kembalikan HTML.
export function field(label, inputHtml, { hint = '', required = false, full = false } = {}) {
  return `<div class="form-group${full ? ' form-full' : ''}">
    <label class="form-label">${escapeHtml(label)}${required ? ' <span style="color:var(--danger)">*</span>' : ''}</label>
    ${inputHtml}
    ${hint ? `<div class="form-hint">${escapeHtml(hint)}</div>` : ''}
  </div>`;
}

export function input(id, { type = 'text', value = '', placeholder = '', min = null, max = null, step = null, disabled = false } = {}) {
  const attrs = [
    `id="${id}"`, `type="${type}"`,
    `value="${escapeHtml(value)}"`,
    placeholder ? `placeholder="${escapeHtml(placeholder)}"` : '',
    min !== null ? `min="${min}"` : '',
    max !== null ? `max="${max}"` : '',
    step !== null ? `step="${step}"` : '',
    disabled ? 'disabled' : '',
  ].filter(Boolean).join(' ');
  return `<input class="form-control" ${attrs}>`;
}

export function select(id, optionsHtml, { disabled = false } = {}) {
  return `<select class="form-select" id="${id}"${disabled ? ' disabled' : ''}>${optionsHtml}</select>`;
}

export function textarea(id, value = '', { rows = 3, placeholder = '' } = {}) {
  return `<textarea class="form-control" id="${id}" rows="${rows}" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value)}</textarea>`;
}

// Ambil nilai form dengan id-id tertentu. Kembalikan objek { nama: nilai }.
export function readValues(root, ids) {
  const out = {};
  ids.forEach((id) => {
    const el = root.querySelector(`#${id}`);
    out[id] = el ? el.value.trim() : '';
  });
  return out;
}

// Tabel HTML. columns: [{ label, align? }]. rows: array string HTML (sudah berisi <td>).
// empty: keterangan kondisi kosong; filtered: true bila kosong karena filter/pencarian.
// widths: lebar per kolom (mis. '96px' atau '20%'); null = mengikuti sisa ruang tabel.
export function table(columns, rowsHtml, { id = '', empty = null, cls = '', filtered = false, emptyTitle = null, widths = null } = {}) {
  const head = columns.map((c) => `<th${c.align ? ` style="text-align:${c.align}"` : ''}>${escapeHtml(c.label)}</th>`).join('');
  const cols = widths ? `<colgroup>${widths.map((w) => `<col${w ? ` style="width:${w}"` : ''}>`).join('')}</colgroup>` : '';
  const body = rowsHtml.length
    ? rowsHtml.join('')
    : emptyRow(columns.length, { filtered, title: emptyTitle ?? undefined, sub: empty ?? undefined });
  return `<div class="table-wrap"><table class="table${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}>
    ${cols}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

// Tombol aksi kecil untuk baris tabel. data-act dan data-row dipakai untuk event delegation.
// Gaya tombol aksi baris (desain lokal): Edit biru muda dengan ikon pensil, Hapus merah dengan ikon tempat sampah.
const ACT_STYLE = {
  edit: { cls: 'btn-act btn-act-edit', icon: 'edit' },
  del: { cls: 'btn-act btn-act-del', icon: 'trash' },
};

export function rowActions(actions, rowNumber) {
  return `<div class="row-acts">${actions.map((a) => {
    const st = ACT_STYLE[a.act];
    // Tombol Edit/Hapus memakai gaya aksi; aksi lain (mis. Tindak Lanjut) tetap memakai cls yang diberikan.
    const cls = st && (!a.cls || /btn-danger|btn-outline/.test(a.cls)) ? st.cls : (a.cls || 'btn-outline');
    const ic = a.icon || (st && cls === st.cls ? st.icon : null);
    return `<button type="button" class="btn ${cls}${st && cls === st.cls ? '' : ' btn-sm'}" data-act="${a.act}" data-row="${rowNumber}">${ic ? icon(ic, 15) : ''}${escapeHtml(a.label)}</button>`;
  }).join('')}</div>`;
}

// Pasang event delegation untuk tombol aksi di dalam container.
export function onRowAction(container, handlers) {
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || !container.contains(btn)) return;
    const fn = handlers[btn.dataset.act];
    if (!fn) return;
    // Angka (nomor baris) dikirim sebagai number; ID teks (misal "DS_123") tetap teks.
    const raw = btn.dataset.row;
    const num = Number(raw);
    fn(raw !== '' && !Number.isNaN(num) ? num : raw, btn);
  });
}

// Filter bar sederhana: kumpulan elemen HTML dalam satu baris.
export function filterBar(inner) {
  return `<div class="filter-bar">${inner}</div>`;
}

export function fmtDate(v) { return v ? String(v).slice(0, 10) : ''; }

// Tombol Buka Fasih-SM untuk link anomali. Hanya tautan http(s) yang ditampilkan; kosong -> "-".
export function linkFasihHtml(url) {
  const u = String(url || '').trim();
  if (!/^https?:\/\//i.test(u)) return '<span class="ket-dash">-</span>';
  return `<a class="btn btn-act btn-act-soft" href="${escapeHtml(u)}" target="_blank" rel="noopener" title="Buka tautan Fasih-SM">${icon('file', 13)}Buka Fasih-SM</a>`;
}
