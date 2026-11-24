// ============================================================
// api/shared/sheets-client.js
// Koneksi ke Google Sheets API memakai Service Account.
// Semua operasi dibatasi ke sheet yang terdaftar di config.
//
// Catatan: baris data dikenali dengan "nomor baris" sheet (mulai 2,
// karena baris 1 = header). Untuk migrasi, edit/hapus sebaiknya
// memakai kolom ID (lihat audit T7).
// ============================================================
import { google } from 'googleapis';
import { parseGoogleId } from './ids.js';
import { getDashboardConfig, sheetName } from './config.js';
import { AppError } from './http.js';

let sheetsApi = null;
const spreadsheetCache = {}; // key dashboard -> spreadsheetId

function getSheetsApi() {
  if (sheetsApi) return sheetsApi;
  const email = process.env.GOOGLE_SA_EMAIL;
  // Di environment variable, "\n" sering tertulis sebagai teks biasa. Ubah kembali ke baris baru.
  const key = (process.env.GOOGLE_SA_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!email || !key) {
    throw new AppError(500, 'Kredensial Google Sheets belum diatur (GOOGLE_SA_EMAIL / GOOGLE_SA_PRIVATE_KEY).');
  }
  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  sheetsApi = google.sheets({ version: 'v4', auth });
  return sheetsApi;
}

// ID spreadsheet dari link di environment variable.
export function spreadsheetIdFor(key) {
  if (spreadsheetCache[key]) return spreadsheetCache[key];
  const cfg = getDashboardConfig(key);
  // Prioritas: environment variable (jika diisi), lalu nilai default di config/<dashboard>.json.
  // Tidak pernah memakai ID lama; ID terbaru ada di config.
  const id = parseGoogleId(process.env[cfg.envSpreadsheet] || cfg.spreadsheetId, 'spreadsheet');
  spreadsheetCache[key] = id;
  return id;
}

// Ubah nomor kolom (1 → "A", 27 → "AA").
export function columnLetter(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// Baca seluruh isi sheet. Hasil:
// { headers: [...], rows: [{ rowNumber, values, data }] }
// data = objek { namaKolom: nilai } berdasarkan header (cara SKSPPI di GAS).
export async function readSheet(key, logicalName) {
  const name = sheetName(key, logicalName);
  const api = getSheetsApi();
  const res = await api.spreadsheets.values.get({
    spreadsheetId: spreadsheetIdFor(key),
    range: `'${name.replace(/'/g, "''")}'`,
    valueRenderOption: 'UNFORMATTED_VALUE', // angka tetap angka
    dateTimeRenderOption: 'SERIAL_NUMBER',  // tanggal jadi angka serial; dikonversi di api/shared/dates.js
  });
  const all = res.data.values || [];
  if (all.length === 0) return { headers: [], rows: [] };

  const headers = all[0].map((h) => String(h).trim());
  const rows = all.slice(1).map((values, i) => {
    const data = {};
    headers.forEach((h, idx) => {
      if (h) data[h] = values[idx] ?? '';
    });
    return { rowNumber: i + 2, values, data };
  });
  return { headers, rows };
}

// Tambah satu baris di bawah data terakhir (sama dengan appendRow di GAS).
export async function appendRow(key, logicalName, values) {
  const name = sheetName(key, logicalName);
  const api = getSheetsApi();
  await api.spreadsheets.values.append({
    spreadsheetId: spreadsheetIdFor(key),
    range: `'${name.replace(/'/g, "''")}'!A1`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [values] },
  });
}

// Tulis ulang satu baris mulai kolom A. Dipakai untuk edit.
export async function updateRow(key, logicalName, rowNumber, values) {
  const name = sheetName(key, logicalName);
  const api = getSheetsApi();
  const last = columnLetter(values.length);
  await api.spreadsheets.values.update({
    spreadsheetId: spreadsheetIdFor(key),
    range: `'${name.replace(/'/g, "''")}'!A${rowNumber}:${last}${rowNumber}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [values] },
  });
}

// Tulis beberapa sel di satu baris sekaligus (pairs: [{ col: nomorKolom, value }]).
// Kolom lain di baris itu tidak disentuh (sama dengan setValue per sel di GAS).
export async function updateCells(key, logicalName, rowNumber, pairs) {
  if (!pairs.length) return;
  const name = sheetName(key, logicalName);
  const api = getSheetsApi();
  const prefix = `'${name.replace(/'/g, "''")}'!`;
  await api.spreadsheets.values.batchUpdate({
    spreadsheetId: spreadsheetIdFor(key),
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: pairs.map((p) => ({
        range: `${prefix}${columnLetter(p.col)}${rowNumber}`,
        values: [[p.value]],
      })),
    },
  });
}

// Tulis satu sel (misal: kolom updated_at saja).
export async function updateCell(key, logicalName, rowNumber, colNumber, value) {
  const name = sheetName(key, logicalName);
  const api = getSheetsApi();
  const col = columnLetter(colNumber);
  await api.spreadsheets.values.update({
    spreadsheetId: spreadsheetIdFor(key),
    range: `'${name.replace(/'/g, "''")}'!${col}${rowNumber}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [[value]] },
  });
}

// Hapus satu baris (baris digeser ke atas, sama dengan deleteRow di GAS).
export async function deleteRow(key, logicalName, rowNumber) {
  const name = sheetName(key, logicalName);
  const api = getSheetsApi();
  const sheetId = await getSheetId(key, name);
  await api.spreadsheets.batchUpdate({
    spreadsheetId: spreadsheetIdFor(key),
    requestBody: {
      requests: [{
        deleteDimension: {
          range: {
            sheetId,
            dimension: 'ROWS',
            startIndex: rowNumber - 1,
            endIndex: rowNumber,
          },
        },
      }],
    },
  });
}

// Cari sheetId numerik berdasarkan nama sheet (dibutuhkan untuk hapus baris).
async function getSheetId(key, name) {
  const api = getSheetsApi();
  const meta = await api.spreadsheets.get({
    spreadsheetId: spreadsheetIdFor(key),
    fields: 'sheets.properties(sheetId,title)',
  });
  const found = (meta.data.sheets || []).find((s) => s.properties.title === name);
  if (!found) throw new AppError(500, `Sheet "${name}" tidak ditemukan di spreadsheet.`);
  return found.properties.sheetId;
}

// Ambil daftar nama sheet yang ada (untuk pemeriksaan kesehatan koneksi).
export async function listSheetTitles(key) {
  const api = getSheetsApi();
  const meta = await api.spreadsheets.get({
    spreadsheetId: spreadsheetIdFor(key),
    fields: 'properties.title,sheets.properties(title)',
  });
  return {
    spreadsheetTitle: meta.data.properties.title,
    sheets: (meta.data.sheets || []).map((s) => s.properties.title),
  };
}
