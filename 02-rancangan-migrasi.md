# Rancangan Migrasi (Tahap 2) — Dashboard Monitoring SKLNPT & SKSPPI

Dasar: [01-laporan-audit.md](01-laporan-audit.md) (disetujui).
Status: **rancangan saja, belum ada kode.** Kode dibuat setelah Anda menyetujui dokumen ini dan menjawab poin terbuka di bagian 10.

---

## 1. Prinsip

- Migrasi teknologi, bukan membangun ulang: logika, perhitungan, menu, dan struktur sheet tidak diubah.
- Teknologi: HTML, CSS, JavaScript murni, JSON, Vercel Functions (Node.js), Google Sheets API. Tanpa framework dan tanpa build tool.
- Dua dashboard terpisah (folder, API, konfigurasi, spreadsheet) dalam satu domain dan satu repositori.
- Kredensial hanya di environment variables Vercel, tidak pernah di browser.

---

## 2. Struktur folder final

```
dashboard-survei/
├── index.html                  Halaman utama (landing)
├── vercel.json                 Rewrite & header keamanan
├── package.json                Dependensi API (googleapis) saja
├── .gitignore
├── README.md                   Panduan singkat semua folder
│
├── pages/landing/
│   ├── index.html              (alias agar /pages/landing bisa dibuka; utama tetap /index.html)
│   ├── landing.css
│   └── landing.js
│
├── sklnpt/                     Dashboard SKLNPT (7 menu)
│   ├── index.html              Redirect ke pages/dashboard.html
│   ├── pages/
│   │   ├── dashboard.html      Menu 1: Dashboard Monitoring
│   │   ├── sampel.html         Menu 2: Sampel SKLNPT
│   │   ├── pelatihan.html      Menu 3: Jadwal Pelatihan
│   │   ├── admin.html          Menu 4: Admin Kab/Kota
│   │   ├── anomali.html        Menu 5: Pengecekan Anomali (2 tab)
│   │   ├── fenomena.html       Menu 6: Upload Fenomena
│   │   └── administrasi.html   Menu 7: Arsip Administrasi
│   ├── css/                    dashboard.css, sampel.css, pelatihan.css, admin.css, anomali.css, fenomena.css, administrasi.css, layout.css
│   ├── js/                     dashboard.js, sampel.js, pelatihan.js, admin.js, anomali.js, fenomena.js, administrasi.js, layout.js, navigation.js
│   └── components/             sidebar.html, header.html, modal.html (acuan markup; disisipkan oleh layout.js)
│
├── sksppi/                     Dashboard SKSPPI (6 menu)
│   ├── index.html              Redirect ke pages/monitoring.html
│   ├── pages/
│   │   ├── monitoring.html     Menu 1: Monitoring (halaman utama)
│   │   ├── sampel.html         Menu 2
│   │   ├── pelatihan.html      Menu 3
│   │   ├── admin.html          Menu 4
│   │   ├── anomali.html        Menu 5
│   │   └── administrasi.html   Menu 6
│   ├── css/                    (sama pola dengan SKLNPT, tanpa fenomena)
│   ├── js/                     (sama pola dengan SKLNPT, tanpa fenomena)
│   └── components/
│
├── api/
│   ├── sklnpt/                 Endpoint khusus SKLNPT (satu file per menu)
│   │   ├── monitoring.js
│   │   ├── sampel.js
│   │   ├── pelatihan.js
│   │   ├── admin.js
│   │   ├── anomali.js
│   │   ├── fenomena.js
│   │   └── administrasi.js
│   ├── sksppi/                 Endpoint khusus SKSPPI
│   │   ├── monitoring.js
│   │   ├── sampel.js
│   │   ├── pelatihan.js
│   │   ├── admin.js
│   │   ├── anomali.js
│   │   └── administrasi.js
│   └── shared/                 Dipakai kedua dashboard (lihat bagian 4)
│       ├── sheets-client.js    Koneksi Google Sheets (per spreadsheet)
│       ├── drive-client.js     Upload/hapus file Drive
│       ├── validate.js         Validasi input
│       └── http.js             Respon JSON, penanganan error, metode HTTP
│
├── shared/
│   ├── css/global.css          Font, warna, tombol, form, modal, layout dasar, responsif
│   ├── js/
│   │   ├── api-client.js       fetch() ke /api, penanganan error, tombol anti double-submit
│   │   ├── helpers.js          Format tanggal WIB, angka, persen
│   │   └── utilities.js        Ekspor Excel/PDF, toast, pembanding
│   ├── data/kalteng.geojson    Peta (satu salinan, dipakai dua dashboard)
│   └── components/             Komponen bersama (sidebar dasar, header dasar)
│
└── config/
    ├── sklnpt.json             Kab/kota, periode triwulan, target sampel, nama sheet & kolom
    ├── sksppi.json             Kab/kota, referensi KBLI, nama sheet & kolom, folder
    └── shared.json             Warna, nama aplikasi, zona waktu (Asia/Jakarta)
```

Catatan: struktur di atas mengikuti menu asli. Menu yang tidak ada di contoh master prompt (Admin, Pelatihan, Administrasi di SKLNPT; Admin, Administrasi di SKSPPI) tetap dibuat.

---

## 3. Pemetaan fungsi GAS → API baru

Setiap fungsi `.gs` yang dipanggil frontend menjadi satu aksi di file API menu terkait. Metode HTTP: `GET` baca, `POST` tambah/ubah/hapus (body JSON).

| Menu | Fungsi GAS | Endpoint baru | Perubahan |
|---|---|---|---|
| SKLNPT Dashboard | `getMonitoringDashboard`, `getMonitoringPeriods`, `saveMonitoringData` | `GET /api/sklnpt/monitoring?tahun&triwulan`, `GET /api/sklnpt/monitoring?periods=1`, `POST /api/sklnpt/monitoring` | Logika sama |
| SKLNPT Sampel | `getSampelData`, `getSampelStats`, `addSampel`, `updateSampel`, `deleteSampelRow` | `GET/POST/PUT/DELETE /api/sklnpt/sampel` | Kunci hapus/edit: ID, bukan nomor baris (T7) |
| SKLNPT Pelatihan | `getPelatihanData`, `addPelatihan`, `updatePelatihan`, `deletePelatihan`, `uploadLaporanToDrive`, `removeLaporanLink` | `/api/sklnpt/pelatihan` (+ aksi `upload`, `hapus-laporan`) | Upload lewat Drive client |
| SKLNPT Admin | `getAdminData`, `addAdmin`, `updateAdmin`, `deleteAdmin` | `/api/sklnpt/admin` | Aturan maks. 2 admin per kab per triwulan tetap di server |
| SKLNPT Anomali | `getAnomaliWithStats`, `addAnomali`, `updateTindakLanjutAnomali`, `deleteAnomali` | `/api/sklnpt/anomali?tab=provinsi|pusat` | Dua tab, dua sheet, struktur tetap |
| SKLNPT Fenomena | `getFenomenaData`, `addFenomena`, `updateFenomena`, `deleteFenomena` | `/api/sklnpt/fenomena` | Format `tgl|tgl` dipertahankan |
| SKLNPT Administrasi | `getAdministrasiData`, `uploadAndSaveAdministrasi`, `deleteAdministrasi` | `/api/sklnpt/administrasi` | Upload lewat Drive client |
| SKSPPI Monitoring | `getMonitoringData`, `saveMonitoringRow` | `GET/POST /api/sksppi/monitoring` | Tahunan, tanpa triwulan |
| SKSPPI Sampel | `getSampelData`, `saveSampelRow`, `getDaftarSampelList`, `saveDaftarSampelRow`, `deleteDaftarSampelRow` | `/api/sksppi/sampel` (+ `?daftar=1`) | Kolom KBLI menurut tahun (`getKbliCols`) |
| SKSPPI Pelatihan | `getJadwalPelatihan`, `saveJadwalPelatihan`, `deleteJadwalPelatihan`, `getPelatihanData`, `savePelatihanData`, `getLaporanPelatihan`, `uploadLaporanPelatihan` | `/api/sksppi/pelatihan` | Upload PDF maks 5 MB |
| SKSPPI Admin | `getAdminData`, `saveAdminRow`, `deleteAdminRow` | `/api/sksppi/admin` | Aturan "1 role" tetap sebagai teks (T10) |
| SKSPPI Anomali | `getAnomaliData`, `saveAnomaliRow`, `deleteAnomaliRow` | `/api/sksppi/anomali` | Kolom `link_fasih` menunggu cek (T5) |
| SKSPPI Administrasi | `getAdministrasiData`, `uploadAndSaveAdministrasi`, `deleteAdministrasi` | `/api/sksppi/administrasi` | Upload lewat Drive client |
| SKSPPI Referensi | `getRefKabupaten`, `getRefKBLI` | `GET /api/sksppi/referensi` | |

Fungsi yang tidak dibawa: `pancingOtorisasi`, `pancingOtorisasiPenuh`, `initDatabase`/`setupSpreadsheet` (dijalankan sekali, diganti skrip manual), kode mati di bagian 6 laporan audit (kecuali Anda minta dibawa).

---

## 4. Lapisan bersama (shared) — apa yang benar-benar sama

Dipakai kedua dashboard, tetapi ditulis sekali:
- `sheets-client.js`: fungsi `getSheetRows(spreadsheetId, sheetName)`, `appendRow`, `updateRow`, `deleteRowById`. Menerima ID spreadsheet sebagai parameter, sehingga SKLNPT dan SKSPPI tidak pernah tercampur.
- `drive-client.js`: upload, pindah ke Trash, validasi tipe dan ukuran file.
- `validate.js`, `http.js`: validasi input dan format respon `{ success, data | error }` seperti sekarang.
- `shared/js/helpers.js`: format tanggal `YYYY-MM-DD HH.mm WIB` dan persen (SKLNPT bulat, SKSPPI 1 desimal — tetap berbeda sesuai T9).

Yang **tidak** dibagi (tetap per dashboard): konfigurasi, endpoint, logika perhitungan, dan frontend menu.

---

## 5. Database — aturan akses

- Akses via **Google Sheets API** memakai service account. Service account diberi akses **Editor** hanya ke dua spreadsheet (SKLNPT dan SKSPPI), tidak ke seluruh Drive.
- Tidak membuat spreadsheet atau sheet baru. Sheet yang tidak ada: API mengembalikan error yang jelas, tidak membuat sheet otomatis (berbeda dengan GAS yang kadang membuat sheet).
- Tidak mengubah header dan urutan kolom. Pembacaan memakai **nama header** (seperti SKSPPI sekarang) atau indeks kolom yang sudah dipetakan di `config/*.json`.
- Kolom ID: jika data lama belum punya ID (SKLNPT), ID dibuat saat pertama kali data dibaca untuk diubah/dihapus, dan ditulis ke kolom yang sudah ada/kosong. Hanya dilakukan setelah Anda setuju (T7, T4).
- Penulisan ke sheet dilakukan per baris (bukan menulis ulang seluruh sheet), sehingga tidak merusak data lain.
- Caching baca singkat di server (misalnya 30 detik) untuk menghemat kuota (R3). Setelah tulis, cache untuk sheet itu dihapus.

---

## 6. Upload file (R1)

Keputusan Anda: **tidak memakai Shared Drive**. Folder tetap di My Drive, dan link folder bisa diganti kapan saja.

Konsekuensi teknis: service account **tidak bisa** mengunggah file ke folder di My Drive biasa (error "Service Accounts do not have storage quota"). Karena itu upload memakai **OAuth** dengan refresh token dari akun pemilik folder (opsi B). Akun yang sama dengan yang sekarang menjalankan GAS. Tetap aman karena token hanya disimpan di environment variables Vercel.

Cara kerja "ganti link sewaktu-waktu":
- Link folder disimpan sebagai environment variable, misalnya `SKLNPT_FOLDER_LAPORAN_URL`. Cukup tempel link baru, API otomatis mengambil ID dari link tersebut (contoh: `https://drive.google.com/drive/folders/<ID>`).
- Setelah mengganti env var di Vercel, lakukan **redeploy** agar berlaku. Ini satu-satunya langkah manual.
- Tidak ada kode yang perlu diubah saat link diganti.
- Jika ingin tanpa redeploy sama sekali, link bisa disimpan di satu cell sheet khusus konfigurasi, tetapi ini menambah sheet baru, jadi tidak dipakai kecuali Anda minta.

Yang perlu Anda siapkan (dilakukan sendiri di akun Google pemilik folder):
1. Membuat OAuth Client (tipe "Web application") di Google Cloud Console.
2. Mendapatkan refresh token lewat skrip sekali jalan yang akan saya sediakan di Tahap 3.
3. Menyimpan client ID, client secret, dan refresh token di environment variables Vercel.

---

## 7. Keamanan

| Item | Rancangan |
|---|---|
| Kredensial Google | Environment variables Vercel: `GOOGLE_SA_EMAIL`, `GOOGLE_SA_PRIVATE_KEY` (akses Sheets), `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `OAUTH_REFRESH_TOKEN` (akses Drive), `SKLNPT_SPREADSHEET_ID`, `SKSPPI_SPREADSHEET_ID`, `SKLNPT_FOLDER_LAPORAN_URL`, `SKLNPT_FOLDER_ARSIP_URL`, `SKSPPI_FOLDER_LAPORAN_URL`, `SKSPPI_FOLDER_ARSIP_URL` |
| Frontend | Tidak ada kunci atau ID rahasia. Hanya memanggil `/api/...` |
| Validasi | Semua input diperiksa di API (tipe, panjang, format tanggal, angka, nilai enum status, format file PDF/ukuran) |
| Double submit | Tombol dinonaktifkan saat proses; API menolak duplikat ID / data yang sama dalam waktu singkat |
| Hak akses | **Belum ada login** (sesuai aplikasi lama). Diusulkan tetap sama dulu. Penambahan login perlu persetujuan (R2) |
| Header keamanan | `vercel.json`: `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors` (dibatasi sesuai kebutuhan) |
| Penanganan error | Jika Sheets/Drive gagal, pesan ramah ke pengguna dan detail hanya di log server |

---

## 8. Navigasi & tampilan

- Landing: `/` → dua card, tombol ke `/sklnpt/` dan `/sksppi/`.
- Setiap dashboard punya sidebar sendiri, header dengan nama dashboard, tombol kembali ke `/`, dan penanda menu aktif.
- Desain seragam lewat `shared/css/global.css` (warna dan font sesuai master prompt). Hanya kebutuhan khusus menu yang ditaruh di CSS masing-masing.
- Responsif: sidebar menjadi menu geser di tablet/HP.
- Setiap URL bisa dibuka langsung (misalnya `/sksppi/pages/anomali.html`), karena halaman memuat komponen sendiri, bukan lewat klik.
- **Penting:** `fetch()` untuk komponen HTML tidak jalan jika file dibuka langsung dari Explorer (`file://`). Pengujian lokal harus lewat server (`vercel dev`). Di Vercel tidak ada masalah.

---

## 9. Urutan pengerjaan (sesuai Tahap 3–7)

1. **Kerangka**: struktur folder, `vercel.json`, `global.css`, `config/*.json`, `sheets-client.js`, landing, sidebar & header, navigasi. Uji: tiga halaman utama terbuka.
2. **SKLNPT**: satu menu per langkah, uji setiap menu sebelum lanjut. Urutan: Dashboard → Sampel → Pelatihan → Admin → Anomali → Fenomena → Administrasi.
3. **SKSPPI**: urutan sama: Monitoring → Sampel → Pelatihan → Admin → Anomali → Administrasi.
4. **Pengujian menyeluruh**: 17 poin di master prompt bagian 12, dibandingkan dengan GAS asli menggunakan data pembanding yang sama.
5. **Deployment Vercel**: repositori GitHub, environment variables, akses service account, deploy, dan uji di domain Vercel.

Di setiap langkah, saya akan memberi Anda: daftar file baru, lokasi penyimpanan, isi lengkap file, penjelasan fungsi, dan langkah yang harus Anda lakukan sendiri.

---

## 10. Hal yang masih terbuka (harus dijawab sebelum Tahap 3)

1. ~~Shared Drive~~ — dijawab: pakai folder My Drive dengan link yang bisa diganti. Upload memakai OAuth akun pemilik folder (lihat bagian 6). Perlu dikonfirmasi: akun pemilik folder adalah akun yang sama dengan yang menjalankan skrip GAS sekarang? (R1)
2. Apakah web app GAS sekarang **terbuka untuk siapa saja** atau dibatasi? Mohon cek di Apps Script > Deploy > Who has access. (R2)
3. Header asli sheet `Anomali_Provinsi` (SKLNPT) dan kolom `link_fasih` di sheet `Anomali` (SKSPPI): mohon kirim baris pertama masing-masing. (T1, T5)
4. Boleh kolom `id` di `Daftar_Sampel` (SKSPPI) ditambahkan satu kali secara manual? (T4)
5. Progres upload SKSPPI: ganti dengan progres nyata atau status teks saja? (T8)
6. Dua contoh data pembanding (satu periode per dashboard, misalnya ekspor Excel dari GAS). (R6)
7. Kode mati (T2) dan `pancingOtorisasi` (T11): tidak dibawa, setuju?
8. Target sampel SKLNPT dipindah ke `config/sklnpt.json` dengan nilai yang sama persis? (T6)
9. Desain: apakah ada warna atau logo BPS yang harus dipakai selain palet di master prompt?
