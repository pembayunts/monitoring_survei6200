// ============================================================
// sklnpt/js/navigation.js
// Daftar menu Dashboard Monitoring SKLNPT (sesuai aplikasi GAS asli).
// Urutan dan nama menu TIDAK boleh diubah tanpa persetujuan.
// Untuk menambah menu: tambahkan di "menus" dan "menuGroups",
// lalu buat file pages/<key>.html dan js/<key>.js.
// ============================================================

export const DASHBOARD = {
  key: 'sklnpt',
  title: 'Dashboard Monitoring SKLNPT',
  short: 'SKLNPT',
  subtitle: 'Survei Khusus Lembaga Nonprofit yang Melayani Rumah Tangga',
  menus: {
    dashboard:    { label: 'Dashboard Monitoring', icon: 'dashboard' },
    sampel:       { label: 'Sampel SKLNPT',        icon: 'list' },
    pelatihan:    { label: 'Jadwal Pelatihan',     icon: 'calendar' },
    admin:        { label: 'Admin Kab/Kota',       icon: 'users' },
    anomali:      { label: 'Pengecekan Anomali',   icon: 'alert' },
    fenomena:     { label: 'Upload Fenomena',      icon: 'map' },
    administrasi: { label: 'Arsip Administrasi',   icon: 'folder' },
  },
  menuGroups: [
    { label: 'Menu Utama', items: ['dashboard', 'sampel', 'pelatihan'] },
    { label: 'Manajemen',  items: ['admin', 'anomali', 'fenomena', 'administrasi'] },
  ],
};
