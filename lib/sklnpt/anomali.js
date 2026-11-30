// ============================================================
// api/sklnpt/anomali.js — Menu 5: Pengecekan Anomali SKLNPT
// Dua tab, dua sheet, struktur kolom berbeda (sama dengan GAS):
//   tab = "provinsi" -> sheet Anomali_Provinsi
//     1 Tahun, 2 Triwulan, 3 NUS, 4 Kode, 5 Kabupaten, 6 NamaLNPRT,
//     7 Penjelasan, 8 JawabanTL, 9 StatusTindakLanjut, 10 CreatedAt, 11 UpdatedAt
//   tab = "pusat" -> sheet Anomali_Pusat
//     1 Tahun, 2 Triwulan, 3 Kode, 4 Kabupaten, 5 NUS, 6 NamaLNPRT, 7 Alamat,
//     8 AssignmentDateModified, 9 KodeAnomali, 10 Penjelasan, 11 Tindakan,
//     12 CatatanPusat, 13 LinkFasih, 14 JawabanTL, 15 StatusTindakLanjut,
//     16 CreatedAt, 17 UpdatedAt
//
// GET  ?tab=&tahun=&triwulan=&kode=&status=
// POST { action: 'add' | 'tindaklanjut' | 'delete', tab, ... }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToIso, cellToDateKey } from '../shared/dates.js';
import { reqTahun, reqEnum, reqText, optText, optUrl, reqKabKode, reqInt } from '../shared/validate.js';

const KEY = 'sklnpt';
const TRIWULAN = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV'];
// Triwulan Tambahan hanya untuk tahun 2026 (sama dengan frontend: triwulanList).
const triwulanUntuk = (tahun) => (String(tahun) === '2026' ? [...TRIWULAN, 'Tambahan'] : TRIWULAN);
const cfg = () => getDashboardConfig(KEY);
const kabMonitoring = () => cfg().kabupaten.filter((k) => k.kode !== '6200');
const DEFAULT_STATUS = 'Belum ditindaklanjuti';

const SHEET = { provinsi: 'anomaliProvinsi', pusat: 'anomaliPusat' };

function tabOf(q) {
  const t = String(q || 'provinsi');
  if (!SHEET[t]) throw new AppError(400, 'Tab anomali tidak valid.');
  return t;
}

// Ubah baris mentah menjadi objek sesuai tab.
function toRow(tab, r) {
  const v = r.values;
  if (tab === 'provinsi') {
    return {
      rowNumber: r.rowNumber,
      tahun: String(v[0] ?? ''),
      triwulan: String(v[1] ?? ''),
      nus: String(v[2] ?? ''),
      kode: String(v[3] ?? ''),
      kabupaten: String(v[4] ?? ''),
      namaLNPRT: String(v[5] ?? ''),
      penjelasan: String(v[6] ?? ''),
      jawabanTL: String(v[7] ?? ''),
      statusTindakLanjut: String(v[8] || DEFAULT_STATUS),
      createdAt: cellToIso(v[9]),
      linkFasih: String(v[11] ?? ''),
    };
  }
  // Anomali Pusat dibaca berdasarkan nama header (kolom link_fasih disisipkan di sheet).
  const d = r.data || {};
  const g = (name) => d[name] ?? '';
  return {
    rowNumber: r.rowNumber,
    tahun: String(g('Tahun')),
    triwulan: String(g('Triwulan')),
    kode: String(g('Kode')),
    kabupaten: String(g('Kabupaten')),
    nus: String(g('NUS')),
    namaLNPRT: String(g('namaLNPRT')),
    alamat: String(g('Alamat')),
    assignmentDate: cellToDateKey(g('AssignmentDateModified')),
    kodeAnomali: String(g('KodeAnomali')),
    penjelasan: String(g('Penjelasan')),
    tindakan: String(g('Tindakan')),
    catatanPusat: String(g('CatatanPusat')),
    linkFasih: String(g('link_fasih')),
    jawabanTL: String(g('JawabanTL')),
    statusTindakLanjut: String(g('StatusTindakLanjut') || DEFAULT_STATUS),
    createdAt: cellToIso(g('CreatedAt')),
  };
}

// Nama kolom Anomali Pusat di sheet (harus sama persis dengan header baris 1).
const PUSAT_HEADER = {
  tahun: 'Tahun', triwulan: 'Triwulan', kode: 'Kode', kabupaten: 'Kabupaten', nus: 'NUS',
  namaLNPRT: 'namaLNPRT', alamat: 'Alamat', assignmentDate: 'AssignmentDateModified',
  kodeAnomali: 'KodeAnomali', penjelasan: 'Penjelasan', tindakan: 'Tindakan',
  catatanPusat: 'CatatanPusat', linkFasih: 'link_fasih', jawabanTL: 'JawabanTL',
  statusTindakLanjut: 'StatusTindakLanjut', createdAt: 'CreatedAt', updatedAt: 'UpdatedAt',
};

// Nomor kolom (1-based) untuk nama header; gagal jika kolom tidak ada di sheet.
function kolomPusat(headers, key) {
  const name = PUSAT_HEADER[key];
  const i = headers.indexOf(name);
  if (i < 0) throw new AppError(500, `Kolom "${name}" tidak ditemukan di sheet Anomali_Pusat.`);
  return i + 1;
}

async function listAnomali(q) {
  const tab = tabOf(q.tab);
  const { rows } = await readSheet(KEY, SHEET[tab]);
  let all = rows.map((r) => toRow(tab, r));
  all = all.filter((r) => r.kode !== '' || r.namaLNPRT !== '' || tab === 'provinsi');
  // Terbaru di atas (sama dengan GAS)
  all.sort((a, b) => {
    if (!a.createdAt && !b.createdAt) return 0;
    if (!a.createdAt) return 1;
    if (!b.createdAt) return -1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  // Statistik dihitung sebelum filter status (sama dengan GAS)
  let base = all;
  if (q.tahun) base = base.filter((r) => r.tahun === String(q.tahun));
  if (q.triwulan) base = base.filter((r) => r.triwulan === String(q.triwulan));
  if (q.kode) base = base.filter((r) => r.kode === String(q.kode));

  const count = (list, st) => list.filter((r) => r.statusTindakLanjut === st).length;
  const stats = {
    total: base.length,
    belum: count(base, DEFAULT_STATUS),
    proses: count(base, 'Proses'),
    selesai: count(base, 'Selesai'),
  };
  const perKab = {};
  base.forEach((r) => {
    const k = r.kode;
    perKab[k] = perKab[k] || { total: 0, belum: 0, proses: 0, selesai: 0 };
    perKab[k].total += 1;
    if (r.statusTindakLanjut === DEFAULT_STATUS) perKab[k].belum += 1;
    else if (r.statusTindakLanjut === 'Proses') perKab[k].proses += 1;
    else if (r.statusTindakLanjut === 'Selesai') perKab[k].selesai += 1;
  });

  let data = base;
  if (q.status) data = data.filter((r) => r.statusTindakLanjut === String(q.status));
  return { data, stats, perKab };
}

function validateAnomali(tab, body) {
  const tahun = reqTahun(body.tahun);
  const triwulan = reqEnum(body.triwulan, 'Triwulan', triwulanUntuk(tahun));
  const kode = reqKabKode(body.kode, kabMonitoring());
  const kabupaten = kabMonitoring().find((k) => k.kode === kode).nama;
  const nus = reqText(body.nus, 'NUS', 30);
  const nama = reqText(body.namaLNPRT, 'Nama sampel / LNPRT');
  if (tab === 'provinsi') {
    return { tahun, triwulan, kode, kabupaten, nus, nama, penjelasan: optText(body.penjelasan, 'Keterangan anomali'), linkFasih: optUrl(body.linkFasih, 'Link Fasih-SM') };
  }
  const kodeAnomali = reqEnum(body.kodeAnomali, 'Kode anomali', cfg().kodeAnomali.map((k) => k.kode));
  return {
    tahun, triwulan, kode, kabupaten, nus, nama,
    alamat: optText(body.alamat, 'Alamat'),
    assignmentDate: optText(body.assignmentDate, 'Assignment date', 20),
    kodeAnomali,
    penjelasan: optText(body.penjelasan, 'Penjelasan'),
    tindakan: optText(body.tindakan, 'Tindak lanjut'),
    catatanPusat: optText(body.catatanPusat, 'Catatan pusat'),
    linkFasih: optUrl(body.linkFasih, 'Link Fasih-SM'),
  };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      return sendOk(res, await listAnomali(req.query));
    }

    const body = readBody(req);
    const tab = tabOf(body.tab);
    const now = new Date().toISOString();

    if (body.action === 'add') {
      const v = validateAnomali(tab, body);
      if (tab === 'provinsi') {
        await appendRow(KEY, SHEET.provinsi, [v.tahun, v.triwulan, v.nus, v.kode, v.kabupaten,
          v.nama, v.penjelasan, '', DEFAULT_STATUS, now, now, v.linkFasih]);
      } else {
        const { headers } = await readSheet(KEY, SHEET.pusat);
        const nilai = {
          tahun: v.tahun, triwulan: v.triwulan, kode: v.kode, kabupaten: v.kabupaten, nus: v.nus,
          namaLNPRT: v.nama, alamat: v.alamat, assignmentDate: v.assignmentDate, kodeAnomali: v.kodeAnomali,
          penjelasan: v.penjelasan, tindakan: v.tindakan, catatanPusat: v.catatanPusat, linkFasih: v.linkFasih,
          jawabanTL: '', statusTindakLanjut: DEFAULT_STATUS, createdAt: now, updatedAt: now,
        };
        const arr = new Array(headers.length).fill('');
        Object.entries(nilai).forEach(([key, value]) => { arr[kolomPusat(headers, key) - 1] = value; });
        await appendRow(KEY, SHEET.pusat, arr);
      }
      return sendOk(res, {});
    }

    if (body.action === 'tindaklanjut') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      const status = reqEnum(body.statusTindakLanjut || DEFAULT_STATUS, 'Status', cfg().statusTindakLanjut);
      const jawaban = optText(body.jawabanTL, 'Jawaban tindak lanjut', 5000);
      if (tab === 'provinsi') {
        await updateCells(KEY, SHEET.provinsi, row, [
          { col: 8, value: jawaban }, { col: 9, value: status }, { col: 11, value: now }]);
      } else {
        const { headers } = await readSheet(KEY, SHEET.pusat);
        await updateCells(KEY, SHEET.pusat, row, [
          { col: kolomPusat(headers, 'jawabanTL'), value: jawaban },
          { col: kolomPusat(headers, 'statusTindakLanjut'), value: status },
          { col: kolomPusat(headers, 'updatedAt'), value: now },
        ]);
      }
      return sendOk(res, {});
    }

    if (body.action === 'delete') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      await deleteRow(KEY, SHEET[tab], row);
      return sendOk(res, {});
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
