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
const HTML2PDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';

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

// Ekspor elemen (misal kartu tabel) ke PDF.
export async function exportElementToPdf(el, filename) {
  if (!el) throw new Error('Elemen untuk PDF tidak ditemukan.');
  await loadScript(HTML2PDF_URL);
  await window.html2pdf().from(el).set({
    margin: 8,
    filename: `${filename}.pdf`,
    image: { type: 'jpeg', quality: 0.95 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
  }).save();
}
