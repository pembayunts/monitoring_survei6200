// ============================================================
// sksppi/js/navigation.js
// Daftar menu Dashboard Monitoring SKSPPI (sesuai aplikasi GAS asli).
// Menu "Monitoring" adalah halaman utama SKSPPI (tidak ada menu Dashboard terpisah).
// Urutan dan nama menu TIDAK boleh diubah tanpa persetujuan.
// ============================================================

export const DASHBOARD = {
  key: 'sksppi',
  title: 'Dashboard Monitoring SKSPPI',
  short: 'SKSPPI',
  subtitle: 'Survei Khusus Studi Penyusunan Perubahan Inventori',
  // Nama dan urutan menu seragam dengan SKLNPT (Revisi #3). Menu Fenomena tidak ada di SKSPPI.
  menus: {
    monitoring:   { label: 'Dashboard Monitoring',   icon: 'dashboard' },
    sampel:       { label: 'Sampel SKSPPI',          icon: 'list' },
    pelatihan:    { label: 'Pelatihan dan Laporan',  icon: 'calendar' },
    admin:        { label: 'Manajemen Admin',        icon: 'users' },
    anomali:      { label: 'Anomali',                icon: 'alert' },
    administrasi: { label: 'Arsip Administrasi',     icon: 'folder' },
  },
  menuGroups: [
    { label: 'Menu Utama', items: ['monitoring', 'sampel', 'pelatihan'] },
    { label: 'Manajemen',  items: ['admin', 'anomali', 'administrasi'] },
  ],
};
