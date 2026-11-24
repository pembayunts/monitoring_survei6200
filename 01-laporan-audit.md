# Laporan Audit Tahap 1 — Dashboard Monitoring SKLNPT & SKSPPI

Sumber: `5. Monitoring SKLNPT SKSPPI.zip` (folder `4. Monitoring SKLNPT` dan `5. Monitoring SKSPPI`).
Tujuan laporan: memetakan seluruh fitur, menu, database, dan risiko sebelum migrasi dimulai.
**Belum ada kode migrasi yang dibuat.** Tahap 2 (perencanaan) menunggu persetujuan Anda.

---

## 1. Ringkasan singkat

| Hal | SKLNPT | SKSPPI |
|---|---|---|
| Sifat monitoring | Triwulanan (per Triwulan I–IV + periode tambahan 2026) | Tahunan (tanpa triwulan) |
| Jumlah menu | **7** | **6** |
| Jumlah kab/kota dipantau | 14 (Provinsi dikecualikan di monitoring) | 14 |
| File backend (`.gs`) | `Code.gs` (1.128 baris, 50 fungsi) | `Code.gs`, `Monitoring.gs`, `Sampel.gs`, `Anomali.gs`, `Pelatihan.gs`, `Admin.gs` |
| File frontend | `Index.html`, `JS.html` (2.085 baris), `CSS.html`, `KaltengGeoJSON.html` | `index.html` + 6 pasang file menu (`*.html` + `*.js.html`), `style.css.html`, `KaltengGeoJSON.html` |
| Autentikasi / login | **Tidak ada** | **Tidak ada** |

Kesimpulan utama:
1. Kedua aplikasi **bisa dimigrasikan** ke Vercel + Google Sheets API dengan pendekatan yang Anda minta (HTML, CSS, JS murni, Vercel Functions).
2. Ada **beberapa hal kritis** yang harus diputuskan sebelum coding, terutama: upload file ke Google Drive (service account tidak punya kuota Drive), tidak adanya login, dan zona waktu.
3. Ada **beberapa ketidaksesuaian antara header sheet dan kode** (terutama `Anomali_Provinsi` SKLNPT). Ini harus dicek di spreadsheet asli, bukan diperbaiki diam-diam.
4. Menu di kode **tidak sama persis** dengan contoh struktur folder di master prompt (lihat bagian 4).

---

## 2. Menu yang harus dipertahankan

### SKLNPT (7 menu)
| No | Nama menu di aplikasi | Isi utama | Sumber kode |
|---|---|---|---|
| 1 | Dashboard Monitoring | Tabel monitoring per kab/kota, peta choropleth, progress pencacahan & pengolahan, grafik, edit data | `Index.html#page-dashboard`, `JS.html` |
| 2 | Sampel SKLNPT | Daftar sampel, statistik per kab & per jenis LNPRT, rekap target vs realisasi, tambah/edit/hapus, ekspor | `Sampel*` di `Code.gs` |
| 3 | Jadwal Pelatihan | Tabel jadwal, upload laporan PDF ke Drive, hapus laporan | `Pelatihan*` |
| 4 | Admin Kab/Kota | Daftar admin per kab (maks. 2 per kab per triwulan), tambah/edit/hapus | `Admin*` |
| 5 | Pengecekan Anomali | Dua tab: **Anomali Provinsi** dan **Anomali Pusat**; KPI, grafik per kab, tindak lanjut | `Anomali*` |
| 6 | Upload Fenomena | Data fenomena lapangan (periode tanggal, jenis lembaga, link bukti) | `Fenomena*` |
| 7 | Arsip Administrasi | Upload file arsip ke Drive, daftar, hapus | `Administrasi*` |

### SKSPPI (6 menu)
| No | Nama menu | Isi utama | File menu |
|---|---|---|---|
| 1 | Monitoring (halaman utama) | KPI, tabel per kab, peta, ekspor Excel/PDF, edit data | `monitoring.html` + `monitoring.js.html` |
| 2 | Sampel | Alokasi KBLI per kab, daftar sampel (CRUD), ekspor | `sampel.html` + `sampel.js.html` |
| 3 | Pelatihan | Bahan ajar, jadwal (CRUD), upload laporan PDF | `pelatihan.html` + `pelatihan.js.html` |
| 4 | Admin | Daftar admin per kab (CRUD), ekspor | `admin.html` + `admin.js.html` |
| 5 | Anomali | KPI, grafik, tabel, CRUD, status tindak lanjut | `anomali.html` + `anomali.js.html` |
| 6 | Administrasi | Upload arsip ke Drive, daftar, hapus | `administrasi.html` + `administrasi.js.html` |

**Catatan:** SKSPPI tidak punya menu "Dashboard" terpisah. Halaman utamanya adalah menu **Monitoring**.

---

## 3. Database (Google Spreadsheet)

Dua spreadsheet terpisah (tidak digabung). ID spreadsheet tertanam di `Code.gs` masing-masing aplikasi.

### 3.1 Spreadsheet SKLNPT
| Sheet | Kolom (urutan dari kode) | Catatan |
|---|---|---|
| `Monitoring` | Tahun, Triwulan, Kode, Kabupaten, TargetCacah, RealisasiCacah, TargetOlah, RealisasiOlah, TargetFenomena, RealisasiFenomena, UpdatedAt | Satu baris per tahun+triwulan+kab |
| `Sampel` | Tahun, Triwulan, NUS, Kode, Kabupaten, namaLNPRT, JenisLembaga, StatusSampel, Keterangan, CreatedAt, UpdatedAt | NUS dihitung per tahun+triwulan |
| `Pelatihan` | Kode, Kabupaten, Tanggal, Metode, Keterangan, CreatedAt, UpdatedAt, **LaporanUrl** (kolom H, ditambahkan otomatis) | |
| `Admin` | Tahun, Triwulan, Kode, Kabupaten, NamaAdmin, Email, CreatedAt, UpdatedAt | |
| `Anomali_Provinsi` | NUS, Kode, Kabupaten, NamaSampel, KeteranganAnomali, JawabanTL, StatusTindakLanjut, CreatedAt, UpdatedAt | **Header tidak cocok dengan kode — lihat temuan T1** |
| `Anomali_Pusat` | Tahun, Triwulan, Kode, Kabupaten, NUS, namaLNPRT, Alamat, AssignmentDateModified, KodeAnomali, Penjelasan, Tindakan, CatatanPusat, LinkFasih, JawabanTL, StatusTindakLanjut, CreatedAt, UpdatedAt | |
| `Fenomena` | Tahun, Triwulan, Kode, Kabupaten, TanggalFenomena (format `yyyy-MM-dd` atau `yyyy-MM-dd\|yyyy-MM-dd`), JenisLembaga, JudulFenomena, DeskripsiFenomena, LinkBukti, CreatedAt | |
| `Arsip_Administrasi` | Tahun, JudulArsip, Kategori, Keterangan, FileUrl, CreatedAt | |

### 3.2 Spreadsheet SKSPPI
| Sheet | Kolom utama | Catatan |
|---|---|---|
| `Monitoring` | id, tahun, kode_kab, nama_kab, target_pencacahan, realisasi_pencacahan, target_pengolahan, realisasi_pengolahan, updated_at | Tahunan |
| `Sampel` | id, tahun, kode_kab, nama_kab, target, realisasi, **kolom per kode KBLI** (A…Q, `M,N`, `R,S,T,U` untuk tahun lama; A…S, `T,U,V` untuk 2026), catatan, updated_at | Kolom KBLI dipilih menurut tahun |
| `Daftar_Sampel` | id, tahun_survey, kode_kab, nama_kab, nomor_urut_sampel, nama_usaha, kegiatan_utama_usaha, kode_kategori_usaha, kategori_lapangan_usaha, tahun_berdiri, total_nilai_produksi_2024 | **Tidak dibuat oleh `initDatabase()`** — harus sudah ada. Kolom `id` disisipkan otomatis (lihat T4) |
| `Pelatihan` | id, tahun, link_bahan_ajar, link_upload_laporan, deskripsi, updated_at | |
| `Jadwal_Pelatihan` | id, tahun, kode_kab, nama_kab, tanggal, metode, keterangan, updated_at | |
| `Laporan_Pelatihan` | id, tahun, kode_kab, nama_kab, file_name, file_id, file_url, updated_at | |
| `Admin` | id, tahun, kode_kab, nama_kab, nama_admin, email_admin, updated_at | |
| `Anomali` | id, tahun, kode_kab, nama_kab, nama_perusahaan, kategori, materi, hasil_pengecekan, status_tl, rincian_tl, updated_at | **`link_fasih` dipakai kode tapi tidak ada di daftar header — lihat T5** |
| `Referensi KBLI` | kode, nama | Data master (17 kategori) |
| `Referensi Kabupaten` | kode, nama | Data master (14 kab/kota) |
| `Arsip_Administrasi` | id, tahun, judul, kategori, keterangan, file_url, updated_at | |
| `Fenomena` | id, tahun, kode_kab, nama_kab, nama_perusahaan, kbli, fenomena, keterangan, updated_at | Ada di `initDatabase()`, **tidak punya menu** di aplikasi |

**Catatan penting:** SKSPPI memakai `id` unik (contoh `SAM_1699…`) sebagai kunci data; SKLNPT sebagian besar memakai **nomor baris** (`rowIndex`). Perbedaan ini sangat berpengaruh pada migrasi (lihat R2).

---

## 4. Perbandingan dengan struktur folder di master prompt

Struktur di master prompt adalah gambaran awal. Berdasarkan audit, berikut penyesuaian yang diusulkan (belum diterapkan):

**SKLNPT**
- Ditambah: `pages/admin.html`, `pages/pelatihan.html`, `pages/administrasi.html` (sebelumnya tidak ada di contoh).
- Diganti: `fenomena.html` tetap ada. `monitoring.html` **tidak perlu** (menu Monitoring = Dashboard).
- Ditambah JS & CSS: `admin.js/css`, `pelatihan.js/css`, `administrasi.js/css`.

**SKSPPI**
- `dashboard.html` diganti menjadi `monitoring.html` (sesuai menu asli).
- Ditambah: `pages/admin.html`, `pages/administrasi.html` beserta CSS & JS masing-masing.
- Tidak ada `fenomena` (sesuai aplikasi asli).

**Backend**
- `api/` dipecah per dashboard (contoh: `api/sklnpt/*.js`, `api/sksppi/*.js`) agar tidak tercampur, dengan `api/shared/sheets-client.js` untuk koneksi bersama. Usulan final ada di Tahap 2.

---

## 5. Fitur Google yang harus dimigrasikan

| Fitur | Dipakai di | Cara sekarang (GAS) | Tantangan di Vercel |
|---|---|---|---|
| Spreadsheet (baca/tulis) | Semua menu | `SpreadsheetApp.openById`, `getDataRange().getValues()`, `appendRow`, `setValues`, `deleteRow` | Ganti dengan Google Sheets API (`spreadsheets.values.*`). Operasi `deleteRow` tidak tersedia langsung di `values` — perlu `batchUpdate` dengan `deleteDimension` |
| Upload PDF/file ke Drive | SKLNPT Pelatihan, SKLNPT Administrasi, SKSPPI Pelatihan, SKSPPI Administrasi | `DriveApp.createFile` | **Risiko besar** — lihat R1 |
| Hapus file Drive (pindah ke Trash) | Pelatihan & Administrasi | `setTrashed(true)` | Drive API `files.update` dengan `trashed: true` |
| Zona waktu skrip | Format tanggal Indonesia | `Session.getScriptTimeZone()`, `new Date().getHours()` | **Harus diset eksplisit ke Asia/Jakarta** — lihat R4 |
| Peta | Kedua dashboard | Leaflet + GeoJSON di HTML | Tidak perlu server; GeoJSON bisa dipindah ke file JSON statis |
| Ekspor Excel/PDF | Kedua dashboard | SheetJS, html2pdf / jsPDF | Tetap di browser (tidak perlu backend) |
| Include HTML (`<?!= include() ?>`) | Kedua dashboard | Templating GAS | Diganti `fetch()` komponen HTML atau build sederhana tanpa framework |
| `google.script.run` (27 pemanggilan di SKLNPT, ±30 di SKSPPI) | Semua menu | RPC ke fungsi server | Diganti `fetch('/api/...')` |

---

## 6. Peta fungsi backend (GAS → API baru)

Setiap fungsi `.gs` yang dipanggil dari frontend akan menjadi satu endpoint (atau satu aksi di dalam file API per dashboard). Ringkasannya:

**SKLNPT** — dipanggil dari frontend: `getMonitoringDashboard`, `getMonitoringPeriods`, `saveMonitoringData`, `getSampelData`, `getSampelStats`, `addSampel`, `updateSampel`, `deleteSampelRow`, `getPelatihanData`, `addPelatihan`, `updatePelatihan`, `deletePelatihan`, `uploadLaporanToDrive`, `removeLaporanLink`, `getAdminData`, `addAdmin`, `updateAdmin`, `deleteAdmin`, `getAnomaliWithStats`, `addAnomali`, `updateTindakLanjutAnomali`, `deleteAnomali`, `getFenomenaData`, `addFenomena`, `updateFenomena`, `deleteFenomena`, `getAdministrasiData`, `uploadAndSaveAdministrasi`, `deleteAdministrasi`.

**SKLNPT — tidak dipakai frontend (kode mati):** `getMonitoringData` (hanya dipanggil internal), `getAnomaliStats`, `getAvailableYears`, `setupSpreadsheet`, `cekFolderLaporanPelatihan`, `pancingOtorisasi`, `pancingOtorisasiPenuh`.

**SKSPPI** — dipanggil dari frontend: `getMonitoringData`, `saveMonitoringRow`, `getSampelData`, `saveSampelRow`, `getDaftarSampelList`, `saveDaftarSampelRow`, `deleteDaftarSampelRow`, `getJadwalPelatihan`, `saveJadwalPelatihan`, `deleteJadwalPelatihan`, `getPelatihanData`, `savePelatihanData`, `getLaporanPelatihan`, `uploadLaporanPelatihan`, `getAdminData`, `saveAdminRow`, `deleteAdminRow`, `getAnomaliData`, `saveAnomaliRow`, `deleteAnomaliRow`, `getAdministrasiData`, `uploadAndSaveAdministrasi`, `deleteAdministrasi`, `getRefKabupaten`, `getRefKBLI`.

**SKSPPI — tidak dipakai frontend (kode mati / admin):** `initDatabase`, `updateAnomaliStatus`, `getTahunList`, `getHeaders`, `updateRow`, `deleteRow`, `appendRow` (generik), `pancingOtorisasi`, `pancingOtorisasiPenuh`.

---

## 7. Logika perhitungan yang harus dipertahankan persis

| Perhitungan | Lokasi | Aturan |
|---|---|---|
| Persen SKSPPI (pencacahan & pengolahan) | `Monitoring.gs` | `realisasi / target × 100`, dibulatkan 1 desimal (`Math.round(x*1000)/10`), 0 jika target 0 |
| Total SKSPPI | `Monitoring.gs` | Penjumlahan semua kab dari daftar referensi (bukan dari sheet) |
| Persen SKLNPT (tabel monitoring) | `JS.html` | `Math.round(realisasi/target × 100)`, bilangan bulat |
| Total & persen SKLNPT | `JS.html` | Jumlah per kolom, lalu persen |
| Jumlah fenomena per kab (SKLNPT) | `Code.gs` `getMonitoringDashboard` | Jumlah **jenis lembaga unik** per kab pada periode terpilih |
| NUS sampel SKLNPT | `Code.gs` `getNextNUS` / `renumberNUS` | `jumlah baris periode + 1`; setelah hapus, nomor diurutkan ulang per tahun|triwulan |
| NUS sampel SKSPPI | Berbasis `id` (tidak ada NUS otomatis) | |
| Validasi alokasi KBLI SKSPPI | `Sampel.gs` `saveSampelRow` | Total alokasi KBLI **harus sama** dengan target (jika target > 0), kalau tidak error |
| Pemilihan kolom KBLI | `Sampel.gs` `getKbliCols` | Tahun ≥ 2026: 20 kategori (T,U,V digabung); tahun lama: 17 kategori (M,N dan R,S,T,U digabung) |
| Maks. 2 admin per kab/triwulan | `Code.gs` `addAdmin` | Ditolak di server jika sudah 2 |
| Periode pencacahan/pengolahan/fenomena | `Code.gs` `getMonitoringPeriods` | Tanggal hard-coded per triwulan; tahun 2026 punya "Tambahan" dan Triwulan IV yang berbeda |
| Urutan kab/kota | `Code.gs` & `Sampel.gs` | Urutan resmi (bukan alfabet) — wajib dipertahankan |
| Status anomali | `Anomali*.gs` | Default "Belum ditindaklanjuti" (SKLNPT) / "Belum" (SKSPPI). KPI selesai = persen status "Selesai" |
| Target sampel per kab & provinsi (SKLNPT) | `JS.html` (**hard-coded**) | Lihat T6 |
| Format tanggal tampilan | `Code.gs` | SKLNPT: `YYYY-MM-DD HH.mm WIB`; `formatTanggalIndo` tersedia tapi tidak dipakai frontend |

---

## 8. Temuan: bug, ketidaksesuaian, dan kode bermasalah

Setiap temuan diberi kode `T` (teknis). **Tidak ada yang sudah saya ubah.** Untuk setiap temuan, saya usulkan tindakan; keputusan tetap di Anda.

**T1 — Header sheet `Anomali_Provinsi` SKLNPT tidak sesuai dengan kode (penting).**
Header di `initSheetHeaders` berisi 9 kolom dimulai dari `NUS`. Tetapi kode membaca dan menulis 11 kolom dimulai dari `Tahun`, `Triwulan`, lalu `NUS`. Jika sheet asli dibuat dari header ini, kolom akan bergeser.
*Tindakan yang diusulkan:* periksa header asli di spreadsheet SKLNPT. Migrasi mengikuti **urutan yang benar-benar dipakai data** (kode), bukan header tertulis, dan tidak mengubah struktur sheet.

**T2 — Kode mati di SKLNPT.** `getAnomaliStats`, `getAvailableYears`, `getMonitoringData` (hanya dipakai internal) tidak dipanggil dari frontend. *Usul:* tetap dimigrasikan karena tidak merugikan; atau dihapus jika Anda setuju.

**T3 — Filter yang tidak pernah berlaku di SKLNPT.** `getSampelData` memfilter `r.alamat` (kolom ini tidak ada di sheet Sampel). Dampaknya kecil: filter pencarian hanya bekerja pada `namaLNPRT`. *Usul:* pertahankan perilaku sekarang, atau perbaiki setelah Anda setuju.

**T4 — SKSPPI mengubah struktur sheet saat membaca data.** `_ensureDaftarSampelId()` dipanggil dari `getSampelData()` dan `getDaftarSampelList()`. Jika kolom `id` belum ada, fungsi ini **menyisipkan kolom baru di kolom A** dan mengisi ID untuk semua baris. Ini bertentangan dengan aturan "jangan ubah struktur", dan terjadi saat halaman dibuka.
*Usul:* pada migrasi, kolom `id` ditambahkan **satu kali secara manual** (atau lewat skrip terpisah yang Anda jalankan). Kode baru tidak menulis struktur saat membaca. Perlu persetujuan karena mengubah sheet asli.

**T5 — `link_fasih` di SKSPPI tidak ada di header database.** Kode Anomali SKSPPI membaca dan menulis kolom `link_fasih`, tetapi header di `initDatabase()` tidak memuatnya. Kode hanya menyimpan kolom yang **sudah ada** di sheet (`set()` diabaikan jika kolom tidak ditemukan). Jadi data link bisa hilang diam-diam jika kolom tidak ada di sheet asli.
*Usul:* cek sheet `Anomali` SKSPPI yang asli.

**T6 — Target sampel SKLNPT ditulis langsung di frontend.** Nilai `SAMPEL_TARGET_KAB`, `SAMPEL_TARGET_PROVINSI`, dan baris "TARGET" di tabel rekap ditulis di `JS.html`/`Index.html`. Nilainya konsisten (14 kab × target per kab), tetapi tidak bisa diubah tanpa mengedit kode.
*Usul:* pindahkan ke `config/config.json` dengan **nilai yang sama persis**.

**T7 — Pemakaian `rowIndex` (nomor baris) sebagai kunci edit/hapus di SKLNPT.** Sampel, Pelatihan, Admin, Anomali, Fenomena, Administrasi memakai nomor baris. Setelah baris dihapus, nomor baris berikutnya bergeser; jika halaman belum dimuat ulang, bisa terjadi edit/hapus pada baris yang salah.
*Usul:* di versi baru, pakai **ID unik** sebagai kunci. Untuk data lama yang belum punya ID, buat ID saat migrasi tanpa mengubah urutan kolom (ini perlu persetujuan karena menambah isi kolom).

**T8 — Progres upload palsu di SKSPPI.** `pelatihan.js.html` (baris ~354) menampilkan progres upload yang **acak** (10% → 80%) selama menunggu server, bukan progres nyata.
*Usul:* di versi baru, tampilkan progres nyata atau status "sedang mengunggah" saja. Keputusan ada di Anda.

**T9 — Angka persen berbeda cara pembulatan.** SKLNPT: bilangan bulat (`Math.round`). SKSPPI: 1 desimal dari server. Keduanya dipertahankan apa adanya agar hasil sama dengan versi lama.

**T10 — Aturan "1 pegawai = 1 role" di SKSPPI hanya tulisan di halaman.** Tidak ada pengecekan di `Admin.gs`. *Usul:* biarkan sama seperti sekarang (dicatat), atau tambahkan validasi bila Anda setuju.

**T11 — Fungsi "pancing otorisasi" di kedua `Code.gs`.** `pancingOtorisasi()` dan `pancingOtorisasiPenuh()` hanya dipakai untuk meminta izin Drive ke akun pemilik skrip. `pancingOtorisasiPenuh()` **membuat file `Tes_Izin_Drive.txt`** setiap kali dijalankan. *Usul:* **tidak dibawa** ke versi Vercel. Ini tidak berhubungan dengan fitur pengguna.

**T12 — Konfigurasi tertanam di kode.** ID spreadsheet, ID folder Drive (4 folder), dan nama sheet tertulis di kode. *Usul:* pindahkan ID spreadsheet dan folder ke **environment variables** di Vercel (sesuai prinsip master prompt). Nama sheet dan kolom ke `config/config.json`.

**T13 — Tidak ada penguncian (lock) pada penulisan.** Tidak ditemukan `LockService`. Dua penekanan tombol cepat bisa menghasilkan baris ganda (terutama `appendRow` pada tambah data). Ini sesuai kekhawatiran master prompt tentang penulisan ganda.
*Usul:* di versi baru, tombol dinonaktifkan saat proses berjalan, dan server memeriksa ID/duplikat sebelum menulis.

**T14 — Halaman SKSPPI tidak punya `Fenomena`, tetapi sheet `Fenomena` dibuat di `initDatabase()`.** Tidak mengganggu fungsi; hanya perlu dicatat agar tidak dibuat menu baru tanpa dasar.

---

## 9. Risiko migrasi (perlu keputusan Anda)

**R1 — Upload file ke Google Drive (paling kritis).**
Service account Google **tidak memiliki kuota penyimpanan** di "My Drive" biasa. Upload file dari service account ke folder biasa akan gagal.
Pilihan:
- **A.** Pindahkan folder laporan, arsip, dan admin ke **Shared Drive** (perlu akun Google Workspace), lalu beri akses service account sebagai anggota.
- **B.** Gunakan **OAuth** dengan refresh token dari akun pemilik (akun yang sekarang menjalankan skrip). Lebih mirip cara kerja sekarang, tetapi perlu login sekali dan token disimpan rahasia di Vercel.
Saya sarankan **A**. Perlu Anda konfirmasi apakah akun BPS punya Shared Drive atau Workspace.

**R2 — Tidak ada login dan semua fungsi terbuka.** Versi GAS bisa dipanggil oleh siapa pun yang memiliki URL web app. Tidak ada tanda autentikasi di kode. Master prompt meminta autentikasi **jika aplikasi lama memilikinya**. Karena tidak ada, saya belum menambahkannya.
Yang perlu Anda tentukan: apakah web app sekarang di-deploy dengan akses terbatas (misalnya hanya domain BPS/organisasi) atau terbuka? Pengaturan ini tidak ada di file zip. Jika Anda ingin menambah login sekarang, itu **mengubah hak akses** dan harus disetujui dulu (sesuai aturan master prompt).

**R3 — Kuota Google Sheets API.** Versi GAS membaca seluruh sheet (`getDataRange().getValues()`) setiap kali. Versi API akan melakukan hal yang sama, sehingga bisa mendekati batas kuota jika banyak pengguna. Perlu caching sederhana di server dan pembacaan sheet yang lebih spesifik.

**R4 — Zona waktu.** Vercel menjalankan fungsi dalam UTC. Format tanggal/jam tampilan (`WIB`) dan pembacaan tanggal dari sheet harus **eksplisit Asia/Jakarta**. Jika tidak, jam "Terakhir Update" bisa bergeser 7 jam.

**R5 — Rowindex dan urutan.** Sebelum memindahkan logika edit/hapus, perlu dipastikan urutan baris sheet tidak berubah selama migrasi berjalan (lihat T7).

**R6 — Perbandingan hasil.** Master prompt meminta hasil sama dengan versi lama. Untuk itu perlu **data uji** (salinan spreadsheet) atau catatan hasil dari GAS saat ini untuk dibandingkan. Saya perlu contoh 1–2 periode dari masing-masing dashboard.

**R7 — Pustaka eksternal dimuat dari CDN dengan versi berbeda.**
- SKLNPT: Bootstrap 5.3.0, DataTables 1.13.6, jQuery 3.7.1, SweetAlert2 11, Leaflet (unpkg, versi tidak dikunci), Chart.js (tanpa versi), SheetJS 0.18.5, html2pdf 0.10.1.
- SKSPPI: Chart.js 4.4.0, SheetJS 0.18.5, jsPDF 2.5.1, jspdf-autotable 3.7.0, DataTables 1.13.8, jQuery 3.7.1, Leaflet 1.9.4, SweetAlert2 11, Plus Jakarta Sans / Inter / Poppins (Google Fonts).
Keduanya dipakai sebagai CDN. Tidak perlu diubah sekarang; Anda bisa menyamakan versi agar desain seragam.

**R8 — Ukuran file peta.** `KaltengGeoJSON.html` berukuran ±748 KB dan ada di **kedua** aplikasi (duplikat). *Usul:* satu salinan di `shared/data/kalteng.geojson`, dimuat bersama.

---

## 10. Hal yang perlu Anda konfirmasi (sebelum Tahap 2)

1. **Upload file (R1):** apakah tersedia Shared Drive / Google Workspace untuk folder laporan dan arsip?
2. **Akses aplikasi lama (R2):** apakah web app GAS sekarang dapat diakses siapa saja, atau hanya akun tertentu? Apakah ada pengaturan "Execute as" yang berbeda?
3. **T1:** tolong periksa header sheet `Anomali_Provinsi` (SKLNPT) dan sheet `Anomali` (SKSPPI, untuk kolom `link_fasih`) di spreadsheet asli, lalu kirim screenshot atau teks baris pertama.
4. **T4:** boleh kolom `id` di sheet `Daftar_Sampel` SKSPPI ditambahkan satu kali secara manual?
5. **T8:** progres upload SKSPPI yang palsu, mau diganti progres nyata atau cukup status teks?
6. **Data pembanding (R6):** bisa kirim satu periode contoh hasil dari masing-masing dashboard (screenshot atau ekspor Excel) agar hasil bisa dibandingkan?
7. **Kode mati (T2, T11):** boleh tidak dibawa ke versi baru?
8. **Target sampel (T6):** setuju dipindah ke `config.json` dengan nilai yang sama?

---

## 11. Usulan langkah berikutnya

Setelah Anda menjawab bagian 10, Tahap 2 (perencanaan migrasi) akan berisi:
- Pemetaan lengkap setiap fungsi GAS → endpoint API → file HTML/JS/CSS baru.
- Struktur folder final (sudah disesuaikan dengan menu asli).
- Rancangan API, konfigurasi environment variables di Vercel, dan akses service account ke spreadsheet dan Drive.
- Urutan migrasi per menu (satu menu selesai dan diuji sebelum menu berikutnya).

Tidak ada kode website yang dibuat sebelum Anda menyetujui rancangan Tahap 2.
