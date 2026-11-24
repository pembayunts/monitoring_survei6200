// ============================================================
// shared/js/api-client.js
// Satu-satunya pintu komunikasi frontend ke backend (/api/...).
// Menggantikan google.script.run dari GAS.
//
// Pemakaian:
//   const r = await api('/api/sklnpt/monitoring', { query: { tahun: 2026 } });
//   await api('/api/sklnpt/sampel', { method: 'POST', body: {...} });
// ============================================================

// Jumlah kegagalan koneksi (fetch gagal atau server 502/503/504). Dipakai layar loading (Revisi #17).
export const netStats = { failures: 0 };
export const isConnectionError = (err) => !!(err && (err.kind === 'network' || err.kind === 'server'));

// Panggil API. Melempar Error berisi pesan yang bisa ditampilkan ke pengguna.
export async function api(path, { method = 'GET', body, query } = {}) {
  const url = new URL(path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    });
  }
  const init = { method, headers: {} };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, init);
  } catch {
    netStats.failures += 1;
    const e = new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    e.kind = 'network';
    throw e;
  }
  if ([502, 503, 504].includes(res.status)) {
    netStats.failures += 1;
    const e = new Error('Server sedang tidak dapat dijangkau.');
    e.kind = 'server';
    throw e;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = { success: false, error: 'Respon server tidak valid.' };
  }
  if (!res.ok || data.success === false) {
    throw new Error(data.error || 'Permintaan gagal. Silakan coba lagi.');
  }
  return data;
}

// Bungkus fungsi submit agar tombol dinonaktifkan saat proses berjalan
// (mencegah penyimpanan ganda, lihat audit T13).
export function guardSubmit(button, fn) {
  return async (...args) => {
    if (button.dataset.busy === '1') return undefined;
    button.dataset.busy = '1';
    const oldHtml = button.innerHTML;
    button.disabled = true;
    try {
      return await fn(...args);
    } finally {
      button.dataset.busy = '0';
      button.disabled = false;
      button.innerHTML = oldHtml;
    }
  };
}
