// ============================================================
// pages/landing/landing.js
// Halaman awal: tahun pada hak cipta dan tombol ganti tema.
// Tombol "Buka Dashboard" sudah berupa link biasa.
// ============================================================
import { wireThemeToggles } from '/shared/js/theme.js';
import '/shared/js/loader.js'; // animasi saat membuka dashboard

const yearEl = document.getElementById('copyright');
if (yearEl) {
  yearEl.textContent = `© ${new Date().getFullYear()} BPS Provinsi Kalimantan Tengah`;
}

wireThemeToggles(document);
