# Panduan Setup — Dashboard Monitoring Survei Neraca

Panduan ini untuk langkah yang harus Anda kerjakan sendiri (akun Google, Vercel, dan komputer Anda). Kerjakan berurutan.

---

## Langkah 1 — Pasang Node.js (di komputer Anda)

Sudah terpasang di komputer ini. Jika di komputer lain, pasang **Node.js 20 atau lebih baru** dari nodejs.org.

Cek di PowerShell:

```powershell
node -v
```

---

## Langkah 2 — Siapkan Service Account (untuk membaca dan menulis Spreadsheet)

1. Buka [console.cloud.google.com](https://console.cloud.google.com) dan buat project baru (misalnya `dashboard-survei`).
2. Menu **APIs & Services > Library**: aktifkan **Google Sheets API** dan **Google Drive API**.
3. Menu **IAM & Admin > Service Accounts > Create service account**. Beri nama bebas, misalnya `dashboard-survei`. Lewati langkah peran.
4. Buka service account yang dibuat > tab **Keys > Add key > Create new key > JSON**. File JSON akan terunduh. **Simpan rapi, jangan dibagikan.**
5. Dari file JSON, catat dua nilai:
   - `client_email` → untuk `GOOGLE_SA_EMAIL`
   - `private_key` → untuk `GOOGLE_SA_PRIVATE_KEY`
6. **Bagikan kedua Spreadsheet ke email service account** (tombol Bagikan > tempel `client_email` > peran **Editor**):
   - Spreadsheet SKLNPT
   - Spreadsheet SKSPPI

---

## Langkah 3 — Siapkan OAuth (untuk upload file ke folder Drive)

Service account tidak bisa mengunggah ke folder My Drive biasa, jadi upload memakai akun pemilik folder (akun yang sama dengan yang menjalankan skrip GAS sekarang).

1. Di project yang sama: **APIs & Services > OAuth consent screen**.
   - User type: **External** (atau **Internal** jika akun Anda berada di Google Workspace).
   - Isi nama aplikasi dan email Anda. Simpan.
   - Jika External: tambahkan akun pemilik folder sebagai **Test user**.
   - **Penting:** klik **Publish app**. Aplikasi yang masih berstatus "Testing" akan kehilangan refresh token setelah 7 hari.
2. **APIs & Services > Credentials > Create credentials > OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URI: `http://localhost:3333/oauth2callback`
3. Catat **Client ID** dan **Client secret**.

---

## Langkah 4 — Ambil Refresh Token

Di folder proyek, jalankan (ganti nilainya dengan milik Anda):

```powershell
npm install
$env:OAUTH_CLIENT_ID="ISI_CLIENT_ID"
$env:OAUTH_CLIENT_SECRET="ISI_CLIENT_SECRET"
node scripts/get-refresh-token.mjs
```

Buka link yang muncul di browser, login dengan akun pemilik folder, lalu setujui izin. Di terminal akan muncul `OAUTH_REFRESH_TOKEN = ...`. Salin nilai itu.

---

## Langkah 5 — Unggah proyek ke GitHub dan hubungkan ke Vercel

1. Buat repositori GitHub (boleh private) dan unggah seluruh isi folder proyek **kecuali** `node_modules` dan file `.env.local` (sudah diabaikan oleh `.gitignore`).
2. Buka [vercel.com](https://vercel.com) > **Add New > Project** > pilih repositori tadi > **Deploy**. Deploy pertama boleh gagal karena variabel belum diisi; itu normal.

---

## Langkah 6 — Isi Environment Variables di Vercel

Buka **Project > Settings > Environment Variables**, lalu tambahkan satu per satu (lihat contoh di `.env.example`):

| Nama | Nilai |
|---|---|
| `GOOGLE_SA_EMAIL` | `client_email` dari file JSON service account |
| `GOOGLE_SA_PRIVATE_KEY` | `private_key` dari file JSON (salin utuh, termasuk `-----BEGIN ...`) |
| `OAUTH_CLIENT_ID` | Client ID OAuth |
| `OAUTH_CLIENT_SECRET` | Client secret OAuth |
| `OAUTH_REFRESH_TOKEN` | Hasil langkah 4 |
| `SKLNPT_SPREADSHEET_URL` | Link Spreadsheet SKLNPT |
| `SKSPPI_SPREADSHEET_URL` | Link Spreadsheet SKSPPI |
| `SKLNPT_DRIVE_FOLDER_URL` | Link folder Drive SKLNPT |
| `SKSPPI_DRIVE_FOLDER_URL` | Link folder Drive SKSPPI |

Setelah selesai: **Deployments > titik tiga pada deployment terakhir > Redeploy**.

**Mengganti link kapan saja:** ubah nilai variabel link di atas, lalu Redeploy. Tidak perlu mengubah kode.

---

## Langkah 7 — Uji koneksi

Setelah deploy berhasil, buka alamat Vercel Anda lalu tambahkan `/api/health`, contoh:

```
https://nama-proyek.vercel.app/api/health
```

Hasil yang benar:
- `status` bernilai `ok` untuk kedua dashboard.
- `sheetHilang` kosong.

Jika `status` menyebut sheet hilang, periksa nama sheet di Spreadsheet (harus sama dengan `config/*.json`).

---

## Langkah 8 — Uji di komputer sendiri (opsional)

```powershell
npm i -g vercel
vercel login
vercel link
vercel env pull .env.local
vercel dev
```

Lalu buka `http://localhost:3000`.

---

## Batas yang perlu diketahui

- **Ukuran file upload maksimal 4 MB** (bukan 5 MB seperti GAS). Vercel membatasi ukuran request sekitar 4,5 MB, dan file dikirim dalam bentuk base64 yang lebih besar dari aslinya.
- **Kolom `id` di sheet Daftar_Sampel SKSPPI** harus ada di kolom A. Sheet ini tidak dibuat otomatis. Jika belum ada, tambahkan secara manual satu kali, lalu gunakan tombol "Isi ID otomatis" di menu Sampel.
- **Belum ada login**, sesuai aplikasi lama. Siapa pun yang punya alamat website bisa mengubah data. Tambahan login perlu persetujuan Anda karena mengubah hak akses.
