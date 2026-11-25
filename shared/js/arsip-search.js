// ============================================================
// shared/js/arsip-search.js
// Pencarian Daftar Arsip (SKLNPT dan SKSPPI).
// - Mencocokkan judul, keterangan, kategori, nama file, dan jenis/format file.
// - Setiap kata kunci (dipisah spasi) harus ditemukan; tidak membedakan huruf besar-kecil.
// - Bekerja pada seluruh data arsip yang dimuat (bukan hanya baris yang tampil).
// ============================================================
import { kindOf } from './files.js';
import { escapeHtml } from './helpers.js';
import { icon } from './icons.js';

// Kata yang dikenali untuk setiap jenis file, agar "excel" atau "pdf" cocok.
const KIND_WORDS = {
  pdf: 'pdf',
  excel: 'excel xls xlsx spreadsheet',
  word: 'word doc docx',
  ppt: 'ppt pptx powerpoint presentasi',
  image: 'gambar image jpg jpeg png',
  zip: 'zip arsip terkompres kompresi',
  rar: 'rar arsip terkompres kompresi',
  file: 'file',
};

// fields: teks yang boleh dicari (judul, keterangan, kategori, nama file, ...).
// Format file mengikuti tampilan tabel: bila nama file kosong, tabel menampilkan "arsip.pdf".
export function cocokArsip(query, { fileName = '', ...fields }) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const shown = fileName || 'arsip.pdf';
  const kind = kindOf(shown);
  const ext = (String(shown).match(/\.([a-z0-9]+)$/i) || [])[1] || '';
  const hay = [...Object.values(fields), fileName, ext, kind, KIND_WORDS[kind]]
    .map((v) => String(v ?? '').toLowerCase()).join(' | ');
  return q.split(/\s+/).every((tok) => hay.includes(tok));
}

// Kolom pencarian (ikon kaca pembesar + placeholder). Dipasang di dalam filterBar.
export function searchBoxHtml(id, placeholder = 'Cari nama arsip, file, atau keterangan...') {
  return `<label class="search-box" for="${escapeHtml(id)}">${icon('search', 16)}
    <input class="search-input" id="${escapeHtml(id)}" type="search" autocomplete="off"
      placeholder="${escapeHtml(placeholder)}" aria-label="Cari arsip"></label>`;
}
