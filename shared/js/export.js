// ============================================================
// shared/js/export.js
// Ekspor tabel ke Excel (SheetJS) dan halaman ke PDF (html2pdf).
// Pustaka dimuat dari CDN hanya saat dibutuhkan.
// ============================================================

const loaded = {};

// Muat skrip sekali saja. Dipakai untuk SheetJS dan html2pdf.
export function loadScript(url) {
  if (!loaded[url]) {
    loaded[url] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Gagal memuat pustaka: ${url}`));
      document.head.appendChild(s);
    });
  }
  return loaded[url];
}

const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';

// Ekspor tabel HTML (elemen <table>) ke file .xlsx.
export async function exportTableToExcel(tableEl, filename) {
  if (!tableEl) throw new Error('Tabel tidak ditemukan.');
  await loadScript(XLSX_URL);
  const wb = window.XLSX.utils.table_to_book(tableEl, { sheet: 'Data' });
  window.XLSX.writeFile(wb, `${filename}.xlsx`);
}

// Ekspor array data (array of objek) ke .xlsx.
export async function exportRowsToExcel(rows, filename, sheetName = 'Data') {
  await loadScript(XLSX_URL);
  const ws = window.XLSX.utils.json_to_sheet(rows);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, sheetName);
  window.XLSX.writeFile(wb, `${filename}.xlsx`);
}

const HTML2CANVAS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
const JSPDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

// Ekspor elemen (kartu tabel) ke PDF satu halaman.
// Elemen difoto sekali, lalu dipaskan ke satu halaman A3 landscape (tidak terpotong ke halaman lain).
// opsi.fitWidth: lebarkan area foto sampai seluruh tabel (termasuk kolom paling kanan) ikut terfoto.
export async function exportElementToPdf(el, filename, { fitWidth = false } = {}) {
  if (!el) throw new Error('Elemen untuk PDF tidak ditemukan.');
  await Promise.all([loadScript(HTML2CANVAS_URL), loadScript(JSPDF_URL)]);

  // Area tabel yang bisa digulir dibuka penuh agar seluruh kolom ikut terfoto
  const wraps = [...el.querySelectorAll('.table-wrap')];
  const prevOverflow = wraps.map((w) => w.style.overflow);
  wraps.forEach((w) => { w.style.overflow = 'visible'; });
  const prevWidth = el.style.width;
  const tables = [...el.querySelectorAll('table')];
  const prevTableWidth = tables.map((t) => t.style.width);
  let fullW = el.scrollWidth;
  if (fitWidth) {
    // Lebar tabel diukur dari isinya (max-content), bukan dari lebar kartu yang sempit
    tables.forEach((t) => { t.style.width = 'max-content'; });
    tables.forEach((t) => { fullW = Math.max(fullW, t.scrollWidth + 40); });
    el.style.width = `${fullW}px`;
  }
  try {
    const canvas = await window.html2canvas(el, {
      scale: 2,
      backgroundColor: '#FFFFFF',
      useCORS: true,
      logging: false,
      windowWidth: fullW + 40,
    });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;
    const ratio = canvas.width / canvas.height;
    let w = availW;
    let h = w / ratio;
    if (h > availH) { h = availH; w = h * ratio; }
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', (pageW - w) / 2, margin, w, h);
    pdf.save(`${filename}.pdf`);
  } finally {
    wraps.forEach((w, i) => { w.style.overflow = prevOverflow[i]; });
    el.style.width = prevWidth;
    tables.forEach((t, i) => { t.style.width = prevTableWidth[i]; });
  }
}
