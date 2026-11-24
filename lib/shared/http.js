// ============================================================
// api/shared/http.js
// Helper respon API: format JSON seragam, error, dan batas metode HTTP.
// Format sukses : { success: true, ...data }
// Format gagal  : { success: false, error: "pesan" }
// (sama dengan format respon GAS lama agar logika frontend tetap sama)
// ============================================================

// Error yang pesannya aman ditampilkan ke pengguna.
export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Pastikan metode HTTP sesuai. Kembalikan true jika boleh lanjut.
export function allowMethods(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader('Allow', methods.join(', '));
  res.status(405).json({ success: false, error: 'Metode tidak diizinkan.' });
  return false;
}

// Kirim respon sukses.
export function sendOk(res, data = {}, status = 200) {
  return res.status(status).json({ success: true, ...data });
}

// Kirim respon gagal. Pesan teknis (detail Google) hanya dicatat di log server.
export function sendError(res, err) {
  const isApp = err instanceof AppError;
  const status = isApp ? err.status : 500;
  if (!isApp) console.error('[API ERROR]', err);
  const message = isApp
    ? err.message
    : 'Koneksi ke database gagal atau terjadi kesalahan pada server. Silakan coba lagi.';
  return res.status(status).json({ success: false, error: message });
}

// Ambil body JSON dengan aman. Vercel biasanya sudah mengurai JSON ke req.body.
export function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.length) {
    try {
      return JSON.parse(req.body);
    } catch {
      throw new AppError(400, 'Format data tidak valid (bukan JSON).');
    }
  }
  return {};
}
