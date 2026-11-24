// ============================================================
// api/sksppi/monitoring.js — Menu 1: Monitoring SKSPPI (halaman utama)
// Logika mengikuti Monitoring.gs SKSPPI: getMonitoringData, saveMonitoringRow.
// Tahunan (tanpa triwulan). Persen dibulatkan 1 desimal di server.
//
// GET  ?tahun=                 -> rows per kab + summary
// POST { tahun, kode_kab, targetPencacahan, realisasiPencacahan,
//        targetPengolahan, realisasiPengolahan }   (upsert per tahun+kab)
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToDate } from '../shared/dates.js';
import { formatTanggalWIB } from '../shared/time.js';
import { reqTahun, reqInt } from '../shared/validate.js';
import { cellsFor, rowFromHeaders, generateId, nowIso } from '../shared/rows.js';

const KEY = 'sksppi';
const kabList = () => getDashboardConfig(KEY).kabupaten;
const persen = (r, t) => (t === 0 ? 0 : Math.round((r / t) * 1000) / 10);

async function getMonitoring(tahun) {
  const { rows } = await readSheet(KEY, 'monitoring');
  const filtered = rows.filter((r) => String(r.data.tahun) === tahun);

  let lastUpdate = null;
  filtered.forEach((r) => {
    const d = cellToDate(r.data.updated_at);
    if (d && (!lastUpdate || d > lastUpdate)) lastUpdate = d;
  });

  const byKab = {};
  filtered.forEach((r) => { byKab[String(r.data.kode_kab)] = r.data; });

  const data = kabList().map((kab) => {
    const d = byKab[kab.kode] || {};
    const tp = Number(d.target_pencacahan || 0);
    const rp = Number(d.realisasi_pencacahan || 0);
    const tg = Number(d.target_pengolahan || 0);
    const rg = Number(d.realisasi_pengolahan || 0);
    return {
      kode_kab: kab.kode,
      nama_kab: kab.nama,
      target_pencacahan: tp,
      realisasi_pencacahan: rp,
      persen_pencacahan: persen(rp, tp),
      target_pengolahan: tg,
      realisasi_pengolahan: rg,
      persen_pengolahan: persen(rg, tg),
    };
  });

  const sum = (f) => data.reduce((s, r) => s + r[f], 0);
  const tP = sum('target_pencacahan');
  const rP = sum('realisasi_pencacahan');
  const tG = sum('target_pengolahan');
  const rG = sum('realisasi_pengolahan');
  return {
    rows: data,
    summary: {
      targetPencacahan: tP,
      realisasiPencacahan: rP,
      persenPencacahan: persen(rP, tP),
      targetPengolahan: tG,
      realisasiPengolahan: rG,
      persenPengolahan: persen(rG, tG),
      lastUpdate: lastUpdate ? formatTanggalWIB(lastUpdate) : null,
    },
  };
}

async function saveMonitoring(body) {
  const tahun = reqTahun(body.tahun);
  const kode = String(body.kode_kab || '');
  const kab = kabList().find((k) => k.kode === kode);
  if (!kab) throw new AppError(400, 'Kabupaten/kota tidak valid.');
  const vals = {
    target_pencacahan: reqInt(body.targetPencacahan, 'Target pencacahan'),
    realisasi_pencacahan: reqInt(body.realisasiPencacahan, 'Realisasi pencacahan'),
    target_pengolahan: reqInt(body.targetPengolahan, 'Target pengolahan'),
    realisasi_pengolahan: reqInt(body.realisasiPengolahan, 'Realisasi pengolahan'),
  };
  const { headers, rows } = await readSheet(KEY, 'monitoring');
  const existing = rows.find((r) => String(r.data.tahun) === tahun && String(r.data.kode_kab) === kode);
  const now = nowIso();
  if (existing) {
    await updateCells(KEY, 'monitoring', existing.rowNumber, cellsFor(headers, { ...vals, updated_at: now }));
  } else {
    await appendRow(KEY, 'monitoring', rowFromHeaders(headers, {
      id: generateId('MON'), tahun, kode_kab: kode, nama_kab: kab.nama, ...vals, updated_at: now,
    }));
  }
  return {};
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'POST') {
      return sendOk(res, await saveMonitoring(readBody(req)));
    }
    const tahun = reqTahun(req.query.tahun);
    return sendOk(res, await getMonitoring(tahun));
  } catch (err) {
    return sendError(res, err);
  }
}
