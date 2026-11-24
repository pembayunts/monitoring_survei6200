// ============================================================
// pages/landing/landing.js
// Skrip kecil untuk halaman utama. Tombol "Buka Dashboard"
// sudah berupa link biasa (/sklnpt/ dan /sksppi/), jadi tidak
// perlu logika khusus. Di sini hanya tahun pada hak cipta.
// ============================================================
const yearEl = document.getElementById('copyright');
if (yearEl) {
  yearEl.textContent = `© ${new Date().getFullYear()} BPS Provinsi Kalimantan Tengah`;
}
