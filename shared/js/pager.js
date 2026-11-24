// ============================================================
// shared/js/pager.js
// Pilihan jumlah baris (10, 20, 100, Semua) dan navigasi halaman untuk tabel.
// size 0 = tampilkan semua baris.
// ============================================================
import { formatAngka } from './helpers.js';

export const SIZE_OPTIONS = [
  { v: '10', l: '10 baris' },
  { v: '20', l: '20 baris' },
  { v: '100', l: '100 baris' },
  { v: 'all', l: 'Semua data' },
];

// Mengambil potongan data untuk halaman tertentu.
export function paginate(list, page, size) {
  const total = list.length;
  const pages = size ? Math.max(1, Math.ceil(total / size)) : 1;
  const p = Math.min(Math.max(1, page), pages);
  const start = size ? (p - 1) * size : 0;
  return { rows: size ? list.slice(start, start + size) : list, page: p, pages, total, start };
}

// Menggambar kontrol pager di dalam el dan memasang event-nya.
// onChange({ page, size }) dipanggil saat pengguna mengganti halaman atau jumlah baris.
export function renderPager(el, { total, page, pages, size, onChange }) {
  const sizeOpts = SIZE_OPTIONS.map((o) => `<option value="${o.v}"${(o.v === 'all' ? 0 : Number(o.v)) === size ? ' selected' : ''}>${o.l}</option>`).join('');
  el.innerHTML = `
    <div class="pager-size"><label>Tampilkan</label><select class="form-select" data-pager="size" style="width:auto">${sizeOpts}</select></div>
    <div class="pager-nav">
      <button class="btn btn-outline btn-sm" data-pager="prev" ${page <= 1 || !size ? 'disabled' : ''}>‹ Sebelumnya</button>
      <span class="form-hint">Halaman ${size ? page : 1} dari ${pages} · ${formatAngka(total)} data</span>
      <button class="btn btn-outline btn-sm" data-pager="next" ${!size || page >= pages ? 'disabled' : ''}>Berikutnya ›</button>
    </div>`;
  el.querySelector('[data-pager="size"]').addEventListener('change', (e) => {
    onChange({ page: 1, size: e.target.value === 'all' ? 0 : Number(e.target.value) });
  });
  el.querySelector('[data-pager="prev"]')?.addEventListener('click', () => onChange({ page: page - 1, size }));
  el.querySelector('[data-pager="next"]')?.addEventListener('click', () => onChange({ page: page + 1, size }));
}
