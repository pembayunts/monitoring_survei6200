// ============================================================
// api/shared/config.js
// Memuat konfigurasi dashboard dari folder config/ dan
// memeriksa bahwa hanya sheet yang terdaftar yang boleh diakses.
// ============================================================
import sklnptConfig from '../../config/sklnpt.json' with { type: 'json' };
import sksppiConfig from '../../config/sksppi.json' with { type: 'json' };
import sharedConfig from '../../config/shared.json' with { type: 'json' };
import { AppError } from './http.js';

const DASHBOARDS = {
  sklnpt: sklnptConfig,
  sksppi: sksppiConfig,
};

export const SHARED = sharedConfig;

// Ambil konfigurasi satu dashboard. Hanya "sklnpt" atau "sksppi".
export function getDashboardConfig(key) {
  const cfg = DASHBOARDS[key];
  if (!cfg) throw new AppError(500, `Dashboard tidak dikenal: ${key}`);
  return cfg;
}

// Nama sheet asli (misal "Monitoring"). Tolak jika nama tidak terdaftar,
// supaya API tidak bisa dipakai untuk membuka sheet sembarangan.
export function sheetName(key, logicalName) {
  const name = getDashboardConfig(key).sheets[logicalName];
  if (!name) throw new AppError(500, `Sheet "${logicalName}" belum terdaftar di config ${key}.`);
  return name;
}
