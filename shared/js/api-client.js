// ============================================================
// shared/js/api-client.js
// Satu-satunya pintu komunikasi frontend ke backend (/api/...).
// Menggantikan google.script.run dari GAS.
//
// Pemakaian:
//   const r = await api('/api/sklnpt/monitoring', { query: { tahun: 2026 } });
//   await api('/api/sklnpt/sampel', { method: 'POST', body: {...} });
// ============================================================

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
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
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
