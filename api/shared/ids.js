// ============================================================
// api/shared/ids.js
// Mengambil ID dari link Google (Spreadsheet / folder Drive).
// Supaya link bisa diganti kapan saja di environment variable,
// kode menerima link lengkap ATAU hanya ID.
// ============================================================

const ID_RE = /^[a-zA-Z0-9_-]{20,}$/;

// kind: "spreadsheet" | "folder"
export function parseGoogleId(value, kind) {
  const raw = String(value || '').trim();
  if (!raw) throw new Error(`Link ${kind} belum diisi di environment variable.`);

  if (ID_RE.test(raw)) return raw;

  const pattern = kind === 'spreadsheet'
    ? /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/
    : /\/folders\/([a-zA-Z0-9_-]+)/;
  const m = raw.match(pattern) || raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return m[1];

  throw new Error(`Link ${kind} tidak valid: ${raw.slice(0, 40)}...`);
}
