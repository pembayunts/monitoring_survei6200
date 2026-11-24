# Dashboard Monitoring Survei Neraca — BPS Provinsi Kalimantan Tengah

Website yang menggabungkan dua dashboard hasil migrasi dari Google Apps Script:

| Alamat | Halaman |
|---|---|
| `/` | Halaman utama (landing) |
| `/sklnpt/` | Dashboard Monitoring SKLNPT (7 menu) |
| `/sksppi/` | Dashboard Monitoring SKSPPI (6 menu) |

Teknologi: HTML, CSS, JavaScript murni (tanpa framework), JSON, Vercel Functions (Node.js), Google Sheets API, Google Drive API.

**Langkah setup lengkap untuk pemula: lihat [PANDUAN-SETUP.md](PANDUAN-SETUP.md).**

---

## Menjalankan di komputer sendiri

```powershell
npm install
npm i -g vercel
vercel link
vercel env pull .env.local
vercel dev
```

Buka `http://localhost:3000`. Halaman harus dibuka lewat server (`vercel dev`), bukan dengan klik dua kali file HTML.

Pengecekan sintaks cepat (tanpa Google):

```powershell
node --check api/sklnpt/sampel.js
```

---

## Environment variables

Daftar lengkap ada di [.env.example](.env.example). Mengganti link Spreadsheet atau folder Drive dilakukan di Vercel, lalu Redeploy.

---

## Struktur folder dan fungsinya

```
dashboard-survei/
├── index.html               Halaman utama (landing)
├── package.json             Dependensi (googleapis) dan versi Node
├── vercel.json              Pengaturan Vercel (trailing slash, header keamanan)
├── .env.example             Contoh environment variables (tanpa rahasia)
├── .gitignore               File yang tidak di-commit (.env, node_modules)
├── PANDUAN-SETUP.md         Langkah setup untuk pemula
├── README.md                Dokumen ini
│
├── pages/landing/           Landing page (landing.css, landing.js)
│
├── config/                  Konfigurasi JSON (dipakai backend dan frontend)
│   ├── shared.json          Nama aplikasi, zona waktu, hak cipta
│   ├── sklnpt.json          Nama sheet, kab/kota, periode, target sampel, kode anomali
│   └── sksppi.json          Nama sheet, kab/kota, kolom & label KBLI, opsi dropdown
│
├── shared/                  Dipakai kedua dashboard
│   ├── css/global.css       Font, warna, layout, sidebar, tombol, tabel, modal, responsif
│   ├── data/kalteng.geojson Batas wilayah peta (dari file GAS asli)
│   └── js/
│       ├── layout.js        Membuat sidebar + header, lalu memuat halaman menu
│       ├── api-client.js    Satu-satunya pintu ke backend (/api), anti double-submit
│       ├── refs.js          Mengambil data referensi dari API (sekali, lalu disimpan)
│       ├── forms.js         Opsi dropdown, field form, tabel, tombol aksi
│       ├── ui.js            Toast, modal, dialog konfirmasi
│       ├── helpers.js       Escape HTML, format angka, persen, tanggal Indonesia
│       ├── export.js        Ekspor Excel (SheetJS) dan PDF (html2pdf)
│       ├── files.js         Validasi dan pembacaan file PDF untuk upload
│       ├── map.js           Peta choropleth (Leaflet)
│       ├── icons.js         Ikon garis
│       └── brand.js         Nama instansi dan hak cipta
│
├── sklnpt/                  Dashboard Monitoring SKLNPT
│   ├── index.html           Mengalihkan /sklnpt/ ke halaman Dashboard
│   ├── pages/               Satu file HTML per menu (dashboard, sampel, pelatihan, admin,
│   │                        anomali, fenomena, administrasi)
│   └── js/
│       ├── navigation.js    Daftar menu SKLNPT (nama & urutan asli)
│       └── <menu>.js        Logika tampilan satu menu saja
│
├── sksppi/                  Dashboard Monitoring SKSPPI
│   ├── index.html           Mengalihkan /sksppi/ ke halaman Monitoring
│   ├── pages/               Satu file HTML per menu (monitoring, sampel, pelatihan, admin,
│   │                        anomali, administrasi)
│   └── js/                  Sama seperti SKLNPT
│
├── api/                     Backend (Vercel Functions)
│   ├── health.js            GET /api/health: cek koneksi kedua Spreadsheet
│   ├── sklnpt/              Endpoint SKLNPT, satu file per menu (+ referensi.js)
│   ├── sksppi/              Endpoint SKSPPI, satu file per menu (+ referensi.js)
│   └── shared/
│       ├── http.js          Format respon sukses/gagal, pembatasan metode HTTP
│       ├── config.js        Membaca config; membatasi sheet yang boleh diakses
│       ├── sheets-client.js Baca, tambah, ubah, dan hapus baris di Google Sheets
│       ├── rows.js          Pembantu baris berbasis nama kolom (SKSPPI)
│       ├── dates.js         Konversi tanggal dari Sheets
│       ├── time.js          Format tanggal WIB (zona Asia/Jakarta)
│       ├── drive-client.js  Upload dan pindah ke Trash di Google Drive
│       ├── ids.js           Mengambil ID dari link Google
│       └── validate.js      Validasi input di server
│
└── scripts/
    └── get-refresh-token.mjs  Mengambil OAUTH_REFRESH_TOKEN (dijalankan sekali)
```

---

## Cara memperbaiki satu menu

Setiap menu terpisah. Contoh: masalah pada tabel Anomali SKSPPI.
1. Logika tampilan: `sksppi/js/anomali.js`
2. Endpoint backend: `api/sksppi/anomali.js`
3. Struktur halaman: `sksppi/pages/anomali.html`

---

## Keamanan

- Kredensial Google hanya ada di environment variables Vercel. Tidak pernah dikirim ke browser.
- Semua akses ke Spreadsheet dan Drive lewat `/api`, dengan validasi input di server.
- Hanya sheet yang tercantum di `config/*.json` yang bisa diakses.
- Belum ada login (sesuai aplikasi lama).
