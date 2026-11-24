// ============================================================
// api/sklnpt/monitoring.js — Menu 1: Dashboard Monitoring SKLNPT
// Logika mengikuti Code.gs SKLNPT: getMonitoringDashboard,
// getMonitoringPeriods, saveMonitoringData, getAvailableYears.
//
// GET  ?tahun=&triwulan=        -> data monitoring per kab + ringkasan
// GET  ?periods=1&tahun=        -> periode pencacahan/pengolahan/fenomena
// GET  ?years=1                 -> daftar tahun
// POST { tahun, triwulan, data: [{ kode, kabupaten, targetCacah, ... }] }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToDate } from '../shared/dates.js';
import { reqTahun, reqEnum, reqInt } from '../shared/validate.js';
import { formatTanggalWIB } from '../shared/time.js';

const KEY = 'sklnpt';
const TRIWULAN = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV', 'Tambahan'];

// Kolom Monitoring: 1 Tahun,2 Triwulan,3 Kode,4 Kabupaten,5 TargetCacah,6 RealisasiCacah,
// 7 TargetOlah,8 RealisasiOlah,9 TargetFenomena,10 RealisasiFenomena,11 UpdatedAt
const kabMonitoring = () => getDashboardConfig(KEY).kabupaten.filter((k) => k.kode !== '6200');

// Periode default + override per tahun (sama dengan getMonitoringPeriods di GAS).
function periodsFor(tahun) {
  const cfg = getDashboardConfig(KEY);
  const periods = { ...cfg.periodePencacahan };
  const override = cfg.periodeOverride[String(tahun)];
  if (override) Object.assign(periods, override);
  return periods;
}

async function getDashboard(tahun, triwulan) {
  const { rows: monRows } = await readSheet(KEY, 'monitoring');
  const filtered = monRows.filter((r) => String(r.values[0]) === tahun && String(r.values[1]) === triwulan);

  let lastUpdate = null;
  filtered.forEach((r) => {
    const d = cellToDate(r.values[10]);
    if (d && (!lastUpdate || d > lastUpdate)) lastUpdate = d;
  });

  // Jumlah fenomena per kab = jumlah jenis lembaga unik pada periode ini
  const { rows: fenRows } = await readSheet(KEY, 'fenomena');
  const fenCount = {};
  fenRows.forEach((r) => {
    if (String(r.values[0]) !== tahun || String(r.values[1]) !== triwulan) return;
    const jenis = String(r.values[5] || '').trim();
    if (!jenis) return;
    const kode = String(r.values[2]);
    if (!fenCount[kode]) fenCount[kode] = new Set();
    fenCount[kode].add(jenis);
  });

  const data = kabMonitoring().map((kab) => {
    const row = filtered.find((r) => String(r.values[2]) === kab.kode);
    const v = row ? row.values : [];
    return {
      kode: kab.kode,
      kabupaten: row ? String(v[3]) : kab.nama,
      targetCacah: Number(v[4] || 0),
      realisasiCacah: Number(v[5] || 0),
      targetOlah: Number(v[6] || 0),
      realisasiOlah: Number(v[7] || 0),
      targetFenomena: Number(v[8] || 0),
      realisasiFenomena: Number(v[9] || 0),
      jumlahFenomena: fenCount[kab.kode] ? fenCount[kab.kode].size : 0,
    };
  });

  return {
    data,
    lastUpdate: lastUpdate ? formatTanggalWIB(lastUpdate) : null,
  };
}

async function saveMonitoring(body) {
  const tahun = reqTahun(body.tahun);
  const triwulan = reqEnum(body.triwulan, 'Triwulan', TRIWULAN);
  const items = Array.isArray(body.data) ? body.data : [];
  if (!items.length) throw new AppError(400, 'Tidak ada data yang disimpan.');

  const kabCodes = kabMonitoring().map((k) => k.kode);
  const { rows } = await readSheet(KEY, 'monitoring');
  const now = new Date().toISOString();

  for (const item of items) {
    const kode = String(item.kode || '');
    if (!kabCodes.includes(kode)) throw new AppError(400, `Kode kabupaten tidak valid: ${kode}`);
    const kabupaten = String(item.kabupaten || '');
    const nums = [
      reqInt(item.targetCacah, 'Target pencacahan'),
      reqInt(item.realisasiCacah, 'Realisasi pencacahan'),
      reqInt(item.targetOlah, 'Target pengolahan'),
      reqInt(item.realisasiOlah, 'Realisasi pengolahan'),
      reqInt(item.targetFenomena, 'Target fenomena'),
      reqInt(item.realisasiFenomena, 'Realisasi fenomena'),
    ];
    const existing = rows.find((r) => String(r.values[0]) === tahun
      && String(r.values[1]) === triwulan && String(r.values[2]) === kode);
    if (existing) {
      const v = [tahun, triwulan, kode, kabupaten, ...nums, now];
      await updateRow(KEY, 'monitoring', existing.rowNumber, v);
    } else {
      await appendRow(KEY, 'monitoring', [tahun, triwulan, kode, kabupaten, ...nums, now]);
    }
  }
  return { success: true };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'POST') {
      const result = await saveMonitoring(readBody(req));
      return sendOk(res, result);
    }

    if (req.query.periods) {
      const tahun = req.query.tahun || String(new Date().getFullYear());
      return sendOk(res, { data: periodsFor(tahun) });
    }

    if (req.query.years) {
      const { rows } = await readSheet(KEY, 'monitoring');
      const set = new Set(rows.map((r) => String(r.values[0])).filter(Boolean));
      set.add(String(new Date().getFullYear()));
      return sendOk(res, { data: [...set].sort() });
    }

    const tahun = reqTahun(req.query.tahun);
    const triwulan = reqEnum(req.query.triwulan, 'Triwulan', TRIWULAN);
    const result = await getDashboard(tahun, triwulan);
    return sendOk(res, { ...result, periode: periodsFor(tahun)[triwulan] || null });
  } catch (err) {
    return sendError(res, err);
  }
}
