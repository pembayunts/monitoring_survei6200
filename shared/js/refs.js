// ============================================================
// shared/js/refs.js
// Data referensi (kab/kota, jenis LNPRT, kode anomali, dll.) diambil
// dari API sekali, lalu disimpan di memori agar tidak diminta ulang.
// ============================================================
import { api } from './api-client.js';

const cache = {};

// dashboard: "sklnpt" | "sksppi"
export function loadRef(dashboard) {
  if (!cache[dashboard]) {
    cache[dashboard] = api(`/api/${dashboard}/referensi`).then((r) => r);
    cache[dashboard].catch(() => { delete cache[dashboard]; });
  }
  return cache[dashboard];
}
