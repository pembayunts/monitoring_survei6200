// ============================================================
// api/shared/time.js
// Format tanggal WIB. Server Vercel berjalan dalam UTC, jadi
// zona waktu WAKTU INI DIPAKSA ke Asia/Jakarta (lihat audit R4).
// ============================================================

const TZ = 'Asia/Jakarta';

// Hasil: "2026-11-24 08.30 WIB" (sama dengan formatTanggalSimple di GAS)
export function formatTanggalWIB(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}.${get('minute')} WIB`;
}

const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

// "2025-01-10" -> "10 Januari 2025" (sama dengan formatTanggalFenomena_ di GAS)
export function formatTanggalIndo(tglStr) {
  const m = String(tglStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(tglStr || '');
  return `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}`;
}

// Tanggal "yyyy-MM-dd" dari objek Date atau teks sel, dalam zona WIB.
export function toDateKeyWIB(value) {
  if (!value) return '';
  if (value instanceof Date) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(value);
  }
  return String(value);
}
