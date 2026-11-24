// ============================================================
// scripts/get-refresh-token.mjs
// Mengambil OAUTH_REFRESH_TOKEN untuk upload file ke Google Drive.
// Dijalankan SEKALI di komputer Anda, dengan akun Google PEMILIK folder.
//
// Cara pakai (PowerShell, di folder proyek):
//   $env:OAUTH_CLIENT_ID="...";  $env:OAUTH_CLIENT_SECRET="..."
//   node scripts/get-refresh-token.mjs
// Lalu buka link yang muncul, login dengan akun pemilik folder, setujui izin.
// Refresh token akan ditampilkan di terminal. Simpan di Vercel, JANGAN di-commit.
// ============================================================
import http from 'node:http';
import { google } from 'googleapis';

const clientId = process.env.OAUTH_CLIENT_ID;
const clientSecret = process.env.OAUTH_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error('Isi dulu OAUTH_CLIENT_ID dan OAUTH_CLIENT_SECRET (lihat petunjuk di README).');
  process.exit(1);
}

const PORT = 3333;
const REDIRECT = `http://localhost:${PORT}/oauth2callback`;
const oauth = new google.auth.OAuth2(clientId, clientSecret, REDIRECT);

const url = oauth.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent', // memastikan refresh token selalu diberikan
  scope: ['https://www.googleapis.com/auth/drive'],
});

console.log('\nBuka link berikut di browser, login dengan akun PEMILIK folder:\n');
console.log(url, '\n');
console.log(`Menunggu persetujuan di http://localhost:${PORT} ...`);

const server = http.createServer(async (req, res) => {
  if (!req.url.startsWith('/oauth2callback')) {
    res.end('Menunggu...');
    return;
  }
  const code = new URL(req.url, `http://localhost:${PORT}`).searchParams.get('code');
  try {
    const { tokens } = await oauth.getToken(code);
    if (!tokens.refresh_token) {
      res.end('Tidak ada refresh token. Hapus akses aplikasi di akun Google lalu ulangi.');
      console.error('Refresh token tidak diterbitkan. Cabut izin aplikasi di myaccount.google.com/permissions lalu ulangi.');
    } else {
      res.end('Berhasil. Anda boleh menutup halaman ini dan kembali ke terminal.');
      console.log('\nOAUTH_REFRESH_TOKEN =', tokens.refresh_token, '\n');
      console.log('Salin nilai di atas ke environment variable OAUTH_REFRESH_TOKEN di Vercel.');
    }
  } catch (e) {
    res.end('Gagal menukar kode. Lihat terminal.');
    console.error('Gagal:', e.message);
  } finally {
    server.close();
  }
});
server.listen(PORT);
