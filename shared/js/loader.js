// ============================================================
// shared/js/loader.js
// Animasi "On The Way to Dashboard" saat berpindah ke Dashboard SKLNPT atau SKSPPI.
//  - Dimulai saat link menuju dashboard diklik (atau halaman dashboard dibuka).
//  - Berhenti ketika halaman tujuan selesai dimuat (hideLoader) dengan fade-out singkat.
//  - Mencegah klik ganda dan mendukung prefers-reduced-motion.
// Ilustrasi berupa SVG; gerakan dengan CSS (loader.css) dan keyframe langkah dari JS.
// ============================================================

import { netStats, isConnectionError } from './api-client.js';

const PENDING_KEY = 'loader.pending';
const CYCLE = 4.4; // detik per siklus animasi
const MAX_WAIT_MS = 25000;

const TARGETS = {
  '/sklnpt/': { key: 'SKLNPT', title: 'Menuju ke Dashboard Monitoring SKLNPT...' },
  '/sksppi/': { key: 'SKSPPI', title: 'Menuju ke Dashboard Monitoring SKSPPI...' },
};

const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function targetFor(pathname) {
  const hit = Object.keys(TARGETS).find((p) => pathname === p || pathname.startsWith(p));
  return hit ? { prefix: hit, ...TARGETS[hit] } : null;
}

// Keyframe langkah kaki, badan, dan lengan (disisipkan sekali ke <head>).
// Persentase dihitung dari CYCLE agar semua gerakan sinkron dengan siklus 4,4 detik.
function injectWalkKeyframes() {
  if (document.getElementById('loader-walk-keyframes')) return;
  const steps = 8;
  const walkEnd = 55; // persen siklus untuk berjalan; setelahnya berhenti
  const legA = []; const legB = []; const body = []; const arm = []; const head = [];
  for (let i = 0; i <= steps; i++) {
    const p = (i / steps) * walkEnd;
    const up = i % 2 === 0 ? 1 : -1;
    legA.push(`${p.toFixed(2)}% { transform: rotate(${(up * 26).toFixed(1)}deg); }`);
    legB.push(`${p.toFixed(2)}% { transform: rotate(${(-up * 26).toFixed(1)}deg); }`);
    body.push(`${p.toFixed(2)}% { transform: translateY(${i % 2 ? -2.2 : 0}px); }`);
    arm.push(`${p.toFixed(2)}% { transform: rotate(${(-up * 18).toFixed(1)}deg); }`);
    head.push(`${p.toFixed(2)}% { transform: rotate(${(up * 2).toFixed(1)}deg); }`);
  }
  const tail = (name) => `${walkEnd + 0.01}% { transform: none; } 100% { transform: none; }`;
  const css = `
@keyframes ld-leg-a { ${legA.join(' ')} ${tail()} }
@keyframes ld-leg-b { ${legB.join(' ')} ${tail()} }
@keyframes ld-body { ${body.join(' ')} ${tail()} }
@keyframes ld-arm { ${arm.join(' ')} ${tail()} }
@keyframes ld-head { ${head.join(' ')} ${tail()} }`;
  const style = document.createElement('style');
  style.id = 'loader-walk-keyframes';
  style.textContent = css;
  document.head.appendChild(style);
}

const ART = `
<svg class="ld-art" viewBox="0 0 420 240" role="img" aria-label="Karakter membawa dokumen berjalan menuju monitor dashboard">
  <defs>
    <linearGradient id="ld-screen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="var(--ld-screen-a)"/><stop offset="1" stop-color="var(--ld-screen-b)"/>
    </linearGradient>
    <linearGradient id="ld-bar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="var(--ld-accent-2)"/><stop offset="1" stop-color="var(--ld-accent)"/>
    </linearGradient>
    <radialGradient id="ld-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="var(--ld-accent)" stop-opacity="0.35"/><stop offset="1" stop-color="var(--ld-accent)" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Bayangan tanah -->
  <ellipse cx="200" cy="206" rx="170" ry="7" class="ld-ground"/>

  <!-- Cahaya di belakang monitor -->
  <circle cx="345" cy="108" r="78" fill="url(#ld-glow)" class="ld-glow"/>

  <!-- Monitor dashboard -->
  <g class="ld-monitor">
    <rect x="290" y="62" width="114" height="80" rx="9" class="ld-frame"/>
    <rect x="298" y="70" width="98" height="64" rx="5" fill="url(#ld-screen)" class="ld-screen"/>
    <!-- Kartu statistik -->
    <rect x="304" y="75" width="30" height="16" rx="3" class="ld-card ld-card-1"/>
    <rect x="304" y="95" width="30" height="16" rx="3" class="ld-card ld-card-2"/>
    <rect x="339" y="75" width="30" height="16" rx="3" class="ld-card ld-card-3"/>
    <!-- Grafik batang -->
    <g class="ld-bars">
      <rect x="306" y="100" width="6" height="26" rx="1.5" fill="url(#ld-bar)" class="ld-bar ld-bar-1"/>
      <rect x="316" y="92" width="6" height="34" rx="1.5" fill="url(#ld-bar)" class="ld-bar ld-bar-2"/>
      <rect x="326" y="104" width="6" height="22" rx="1.5" fill="url(#ld-bar)" class="ld-bar ld-bar-3"/>
      <rect x="336" y="96" width="6" height="30" rx="1.5" fill="url(#ld-bar)" class="ld-bar ld-bar-4"/>
    </g>
    <!-- Grafik garis -->
    <polyline class="ld-line" points="350,116 358,108 366,112 376,98 386,102" fill="none" stroke="var(--ld-accent-2)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="336" y="62" width="2" height="0" fill="none"/>
    <rect x="344" y="142" width="14" height="14" fill="var(--ld-frame-2)"/>
    <rect x="330" y="154" width="42" height="6" rx="3" class="ld-frame"/>
  </g>

  <!-- Ikon melayang -->
  <g class="ld-float ld-float-1"><rect x="214" y="120" width="5" height="12" rx="1" fill="var(--ld-accent)"/><rect x="222" y="112" width="5" height="20" rx="1" fill="var(--ld-accent-2)"/><rect x="230" y="116" width="5" height="16" rx="1" fill="var(--ld-accent)"/></g>
  <g class="ld-float ld-float-2"><polyline points="0,14 7,6 14,10 22,0" transform="translate(236,70)" fill="none" stroke="var(--ld-accent-2)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>
  <g class="ld-float ld-float-3"><rect x="0" y="0" width="18" height="22" rx="3" transform="translate(190,64)" fill="var(--ld-doc)" stroke="var(--ld-accent)" stroke-width="1.4"/><rect x="4" y="7" width="10" height="2" fill="var(--ld-accent)" transform="translate(190,64)"/><rect x="4" y="12" width="7" height="2" fill="var(--ld-accent)" transform="translate(190,64)"/></g>

  <!-- Kilauan -->
  <path class="ld-spark ld-spark-1" d="M262 52 l3 8 l8 3 l-8 3 l-3 8 l-3-8 l-8-3 l8-3z" fill="var(--ld-accent-2)" transform="translate(0,0)"/>
  <path class="ld-spark ld-spark-2" d="M408 40 l2 5 l5 2 l-5 2 l-2 5 l-2-5 l-5-2 l5-2z" fill="var(--ld-accent)"/>
  <path class="ld-spark ld-spark-3" d="M180 96 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5-6 l-6-2.5 l6-2.5z" fill="var(--ld-accent-2)"/>

  <!-- Karakter -->
  <g class="ld-walker">
    <!-- Bayangan kaki -->
    <g class="ld-char">
      <g class="ld-body">
        <!-- Kaki belakang -->
        <g class="ld-legb" style="transform-origin: 117px 176px;"><rect x="112" y="168" width="9" height="30" rx="4.5" fill="var(--ld-pants)"/><rect x="109" y="194" width="14" height="6" rx="3" fill="var(--ld-shoe)"/></g>
        <!-- Badan (kemeja) -->
        <rect x="101" y="130" width="30" height="46" rx="13" fill="var(--ld-shirt)"/>
        <!-- Kerah -->
        <path d="M111 131 l5 8 l5-8" fill="none" stroke="var(--ld-collar)" stroke-width="2" stroke-linecap="round"/>
        <!-- Lengan belakang -->
        <g class="ld-arma" style="transform-origin: 106px 138px;"><rect x="97" y="136" width="8" height="26" rx="4" fill="var(--ld-shirt-2)"/></g>
        <!-- Kaki depan -->
        <g class="ld-lega" style="transform-origin: 127px 176px;"><rect x="122" y="168" width="9" height="30" rx="4.5" fill="var(--ld-pants)"/><rect x="119" y="194" width="14" height="6" rx="3" fill="var(--ld-shoe)"/></g>
        <!-- Kepala -->
        <g class="ld-head" style="transform-origin: 116px 118px;">
          <circle cx="116" cy="112" r="17" fill="var(--ld-skin)"/>
          <path d="M99 110 q1-18 17-18 q16 0 17 17 q-6-7-17-6 q-9 1-17 7z" fill="var(--ld-hair)"/>
          <circle cx="110" cy="114" r="2" fill="var(--ld-ink)"/>
          <circle cx="122" cy="114" r="2" fill="var(--ld-ink)"/>
          <circle cx="107" cy="121" r="2.6" fill="var(--ld-blush)" opacity="0.6"/>
          <circle cx="125" cy="121" r="2.6" fill="var(--ld-blush)" opacity="0.6"/>
          <path d="M111 121 q5 4 10 0" fill="none" stroke="var(--ld-ink)" stroke-width="1.8" stroke-linecap="round"/>
        </g>
        <!-- Lengan depan + clipboard -->
        <g class="ld-armf" style="transform-origin: 129px 138px;">
          <rect x="127" y="136" width="8" height="26" rx="4" fill="var(--ld-shirt)"/>
          <g class="ld-clip" style="transform-origin: 131px 160px;">
            <rect x="130" y="146" width="22" height="28" rx="3" fill="var(--ld-doc)" stroke="var(--ld-accent)" stroke-width="1.4"/>
            <rect x="137" y="142" width="8" height="6" rx="2" fill="var(--ld-accent)"/>
            <rect x="134" y="154" width="14" height="2" rx="1" fill="var(--ld-accent-2)"/>
            <rect x="134" y="159" width="10" height="2" rx="1" fill="var(--ld-accent-2)"/>
            <rect x="134" y="164" width="12" height="2" rx="1" fill="var(--ld-accent-2)"/>
          </g>
        </g>
      </g>
    </g>
  </g>

  <!-- Titik-titik lantai -->
  <circle cx="40" cy="206" r="2" fill="var(--ld-accent)" class="ld-dot ld-dot-1"/>
  <circle cx="54" cy="206" r="2" fill="var(--ld-accent)" class="ld-dot ld-dot-2"/>
  <circle cx="68" cy="206" r="2" fill="var(--ld-accent)" class="ld-dot ld-dot-3"/>
</svg>`;

// Atribut warna berbasis variabel CSS dipindah ke style agar tema (light/dark) berlaku di semua browser.
function themeArt(svg) {
  return svg.replace(/\s(fill|stroke|stop-color)="var\((--[\w-]+)\)"/g, (m, prop, v) => ` style="${prop}: var(${v})"`);
}

// ---------- Ilustrasi kondisi jaringan bermasalah: "Oops! Connection Problem" ----------
const PROBLEM_ART = `
<svg class="ld-art ld-art-problem" viewBox="0 0 420 240" role="img" aria-label="Karakter kesal di depan laptop yang sinyal Wi-Fi-nya lemah">
  <ellipse cx="210" cy="206" rx="180" ry="7" style="fill: var(--ld-ground)"/>
  <g class="ld-pq-cloud ld-pq-cloud-1"><ellipse cx="70" cy="62" rx="26" ry="12" style="fill: var(--ld-cloud)"/><ellipse cx="58" cy="58" rx="12" ry="10" style="fill: var(--ld-cloud)"/><ellipse cx="82" cy="56" rx="14" ry="11" style="fill: var(--ld-cloud)"/></g>
  <g class="ld-pq-cloud ld-pq-cloud-2"><ellipse cx="350" cy="50" rx="20" ry="9" style="fill: var(--ld-cloud)"/><ellipse cx="338" cy="46" rx="10" ry="8" style="fill: var(--ld-cloud)"/><ellipse cx="362" cy="45" rx="11" ry="9" style="fill: var(--ld-cloud)"/></g>
  <path class="ld-pq-cut" d="M46 92 L96 36" style="stroke: var(--ld-danger)" stroke-width="2.4" stroke-linecap="round"/>
  <rect x="48" y="174" width="324" height="10" rx="5" style="fill: var(--ld-desk)"/>
  <rect x="62" y="184" width="8" height="22" rx="3" style="fill: var(--ld-desk-2)"/>
  <rect x="350" y="184" width="8" height="22" rx="3" style="fill: var(--ld-desk-2)"/>
  <rect x="228" y="158" width="100" height="16" rx="4" style="fill: var(--ld-laptop-base)"/>
  <rect x="236" y="98" width="84" height="60" rx="6" style="fill: var(--ld-laptop)"/>
  <rect x="242" y="104" width="72" height="48" rx="3" style="fill: var(--ld-screen-a)"/>
  <g class="ld-pq-wifi">
    <path d="M262 136 q14-12 28 0" fill="none" stroke-width="2.6" stroke-linecap="round" style="stroke: var(--ld-danger)"/>
    <path d="M267 130 q9-8 18 0" fill="none" stroke-width="2.6" stroke-linecap="round" style="stroke: var(--ld-danger)"/>
    <circle cx="276" cy="140" r="2.6" style="fill: var(--ld-danger)"/>
    <path d="M266 124 L286 144 M286 124 L266 144" stroke-width="2" stroke-linecap="round" style="stroke: var(--ld-ink)"/>
  </g>
  <g class="ld-pq-sig">
    <rect class="ld-pq-bar ld-pq-bar-1" x="326" y="132" width="5" height="10" rx="1.5" style="fill: var(--ld-accent)"/>
    <rect class="ld-pq-bar ld-pq-bar-2" x="334" y="126" width="5" height="16" rx="1.5" style="fill: var(--ld-accent)"/>
    <rect class="ld-pq-bar ld-pq-bar-3" x="342" y="120" width="5" height="22" rx="1.5" style="fill: var(--ld-accent)"/>
  </g>
  <g class="ld-pq-alert">
    <circle cx="180" cy="66" r="13" style="fill: var(--ld-danger)"/>
    <rect x="178.5" y="57" width="3" height="11" rx="1.5" style="fill: var(--ld-white)"/>
    <circle cx="178.5" cy="73.5" r="1.9" style="fill: var(--ld-white)"/>
  </g>
  <g class="ld-pq-char">
    <rect x="112" y="134" width="46" height="46" rx="13" style="fill: var(--ld-shirt)"/>
    <rect x="98" y="166" width="66" height="8" rx="4" style="fill: var(--ld-pants)"/>
    <rect x="150" y="170" width="18" height="30" rx="6" style="fill: var(--ld-pants)"/>
    <rect x="160" y="192" width="30" height="8" rx="4" style="fill: var(--ld-shoe)"/>
    <g class="ld-pq-tap" style="transform-origin: 160px 150px">
      <rect x="152" y="144" width="30" height="9" rx="4.5" style="fill: var(--ld-shirt-2)"/>
      <circle cx="184" cy="156" r="6" style="fill: var(--ld-skin)"/>
    </g>
    <g class="ld-pq-raise" style="transform-origin: 124px 146px">
      <rect x="110" y="140" width="9" height="30" rx="4.5" style="fill: var(--ld-shirt-2)"/>
      <circle cx="115" cy="170" r="6" style="fill: var(--ld-skin)"/>
    </g>
    <g class="ld-pq-head" style="transform-origin: 130px 118px">
      <circle cx="130" cy="116" r="18" style="fill: var(--ld-skin)"/>
      <path d="M112 116 q-2-22 18-22 q20 0 18 20 q-8-8-18-6 q-10 1-18 8z" style="fill: var(--ld-hair)"/>
      <path class="ld-pq-brow" d="M120 108 l8 3" stroke-width="2" stroke-linecap="round" style="stroke: var(--ld-ink)"/>
      <path d="M140 108 l-8 3" stroke-width="2" stroke-linecap="round" style="stroke: var(--ld-ink)"/>
      <circle class="ld-pq-eye" cx="124" cy="118" r="2.2" style="fill: var(--ld-ink)"/>
      <circle class="ld-pq-eye" cx="137" cy="118" r="2.2" style="fill: var(--ld-ink)"/>
      <path class="ld-pq-mouth" d="M123 130 q7 -5 14 0" fill="none" stroke-width="2" stroke-linecap="round" style="stroke: var(--ld-ink)"/>
      <path class="ld-pq-sweat" d="M150 110 q3 6 0 9 q-3-3 0-9z" style="fill: var(--ld-accent)"/>
    </g>
  </g>
  <circle class="ld-pq-dot ld-pq-dot-1" cx="300" cy="78" r="3" style="fill: var(--ld-accent)"/>
  <circle class="ld-pq-dot ld-pq-dot-2" cx="312" cy="78" r="3" style="fill: var(--ld-accent)"/>
  <circle class="ld-pq-dot ld-pq-dot-3" cx="324" cy="78" r="3" style="fill: var(--ld-accent)"/>
</svg>`;

// Status koneksi: teks hanya sesuai hasil deteksi aktual
const STATUS_TEXT = {
  checking: 'Mendeteksi koneksi...',
  slow: 'Koneksi lambat...',
  offline: 'Koneksi terputus...',
  server: 'Server tidak dapat dijangkau...',
  restoring: 'Koneksi kembali, menyiapkan dashboard...',
};
const PROBLEM_MSG = {
  slow: { title: 'Waduh, koneksi internet kamu sedang lambat...', sub: 'Dashboard sedang kesulitan dimuat. Mohon periksa koneksi internet kamu sebentar, ya.' },
  offline: { title: 'Oops! Koneksi internet terputus.', sub: 'Kami sedang menunggu koneksi kembali agar kamu bisa masuk ke dashboard.' },
  server: { title: 'Oops! Server aplikasi sedang tidak dapat dijangkau.', sub: 'Koneksi kamu tampaknya baik, tetapi server belum merespons. Kami akan mencoba lagi secara otomatis.' },
};
const SLOW_MS = 2500;
const DOWN_MS = 8000;
const CHECK_EVERY_MS = 4000;

let overlay = null;
let shownAt = 0;
let monitorTimer = null;
let currentTarget = null;
let currentState = 'checking';
let normalTitle = '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Pemeriksaan koneksi nyata ke server (endpoint ringan /api/ping) dengan batas waktu.
// Hasil: 'ok' | 'slow' | 'offline' | 'server'.
async function probe() {
  if (navigator.onLine === false) return 'offline';
  const ctrl = new AbortController();
  const t0 = performance.now();
  const timer = setTimeout(() => ctrl.abort(), DOWN_MS);
  try {
    const r = await fetch(`/api/ping?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(timer);
    if (!r.ok) return 'server';
    return performance.now() - t0 > SLOW_MS ? 'slow' : 'ok';
  } catch {
    clearTimeout(timer);
    if (navigator.onLine === false) return 'offline';
    // Perangkat mengaku online tetapi server tidak merespons: masalah pada server
    return ctrl.signal.aborted ? 'server' : 'offline';
  }
}

// Tampilan sesuai kondisi. Ilustrasi jaringan bermasalah hanya untuk slow/offline/server.
function setState(next) {
  currentState = next;
  if (!overlay) return;
  const problem = next === 'slow' || next === 'offline' || next === 'server';
  overlay.classList.toggle('is-problem', problem);
  const title = overlay.querySelector('.ld-title');
  const sub = overlay.querySelector('.ld-sub');
  if (problem) {
    title.textContent = PROBLEM_MSG[next].title;
    sub.textContent = PROBLEM_MSG[next].sub;
  } else {
    title.textContent = normalTitle;
    sub.textContent = 'Sedang menyiapkan data dan visualisasi. Mohon tunggu sebentar.';
  }
  const status = overlay.querySelector('.ld-status');
  const text = STATUS_TEXT[next] || '';
  status.textContent = text;
  status.dataset.state = next;
  status.hidden = !text;
}

function startMonitor() {
  stopMonitor();
  const tick = async () => {
    if (!overlay) return stopMonitor();
    const r = await probe();
    if (!overlay) return stopMonitor();
    if (r === 'ok') {
      if (currentState === 'slow' || currentState === 'offline' || currentState === 'server') {
        setState('restoring');
        await sleep(1200);
        if (overlay) setState('ok');
      } else if (currentState !== 'ok') {
        setState('ok');
      }
    } else if (r !== currentState) {
      setState(r);
    }
  };
  tick();
  monitorTimer = setInterval(tick, CHECK_EVERY_MS);
}

function stopMonitor() {
  clearInterval(monitorTimer);
  monitorTimer = null;
}

function buildOverlay(title, sub) {
  const el = document.createElement('div');
  el.id = 'page-loader';
  el.className = 'page-loader' + (reduced() ? ' is-reduced' : '');
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `
    <div class="ld-stage">
      ${themeArt(ART)}
      ${themeArt(PROBLEM_ART)}
      <div class="ld-title">${title}</div>
      <div class="ld-sub">${sub}</div>
      <div class="ld-status" hidden></div>
      <div class="ld-dots" aria-hidden="true"><span></span><span></span><span></span></div>
    </div>`;
  return el;
}

// Tampilkan overlay untuk tujuan dashboard (klik link, halaman tujuan dibuka, atau pemuatan gagal karena koneksi).
export function showLoader(target) {
  currentTarget = target || currentTarget;
  if (overlay) return;
  if (!reduced()) injectWalkKeyframes();
  normalTitle = currentTarget ? currentTarget.title : 'Menyiapkan dashboard...';
  overlay = buildOverlay(normalTitle, 'Sedang menyiapkan data dan visualisasi. Mohon tunggu sebentar.');
  document.body.appendChild(overlay);
  document.documentElement.classList.add('loader-open');
  shownAt = Date.now();
  window.__loaderActive = true;
  currentState = 'checking';
  setState('checking');
  startMonitor();
}

// Tutup overlay dengan fade-out singkat.
export function hideLoader(failed = false) {
  stopMonitor();
  try { sessionStorage.removeItem(PENDING_KEY); } catch { /* abaikan */ }
  window.__loaderActive = false;
  if (!overlay) { document.documentElement.classList.remove('loader-boot'); return; }
  const el = overlay;
  overlay = null;
  const wait = failed ? 0 : Math.max(0, 900 - (Date.now() - shownAt));
  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => { el.remove(); document.documentElement.classList.remove('loader-open', 'loader-boot'); }, 380);
  }, wait);
}

// Jalankan pemuatan halaman tujuan. Bila koneksi bermasalah (termasuk kegagalan yang ditangani
// di dalam halaman), animasi jaringan tampil dan pemuatan diulang otomatis setelah pulih.
// Hanya untuk pemuatan data (GET); penyimpanan tidak diulang.
export async function runWithRecovery(fn, target) {
  let retries = 0;
  for (;;) {
    const before = netStats.failures;
    try {
      const out = await fn();
      if (netStats.failures === before) return out;
      throw Object.assign(new Error('Koneksi bermasalah saat memuat data.'), { kind: 'network' });
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      retries += 1;
      showLoader(target);
      for (;;) {
        const r = await probe();
        if (r === 'ok' || r === 'slow') break;
        if (currentState !== r) setState(r);
        await sleep(Math.min(CHECK_EVERY_MS, 2000 + retries * 500));
      }
      setState('restoring');
      await sleep(1000);
      setState('checking');
      if (retries > 20) throw err;
    }
  }
}

// Dipanggil saat halaman tujuan dibuka: jika ada permintaan pindah, tampilkan lagi overlay.
export function resumeLoaderIfPending() {
  let pending = null;
  try { pending = sessionStorage.getItem(PENDING_KEY); } catch { /* abaikan */ }
  if (!pending) return;
  const target = TARGETS[pending];
  if (!target) return;
  if (!window.location.pathname.startsWith(pending)) return;
  showLoader({ prefix: pending, ...target });
}

// Transisi yang memakai animasi pemuatan: beranda -> dashboard, dan antarmodul SKLNPT <-> SKSPPI.
export function isAnimatedTransition(fromPath, toPath) {
  const fromRoot = fromPath === '/' || fromPath === '/index.html';
  if (fromRoot) return true;
  // Perpindahan antarmodul (SKSPPI <-> SKLNPT) memakai animasi; halaman di dalam modul tidak.
  const modul = (p) => (p.startsWith('/sksppi/') ? 'sksppi' : p.startsWith('/sklnpt/') ? 'sklnpt' : null);
  const dari = modul(fromPath), ke = modul(toPath);
  return !!dari && !!ke && dari !== ke;
}

function installNavInterceptor() {
  if (window.__loaderNavInstalled) return;
  window.__loaderNavInstalled = true;
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    const target = targetFor(url.pathname);
    if (!target) return;
    // Animasi hanya untuk tiga transisi: beranda → SKSPPI, beranda → SKLNPT, dan SKSPPI → SKLNPT.
    // Navigasi lain (menu, tab, SKLNPT → SKSPPI) berjalan langsung tanpa animasi.
    if (!isAnimatedTransition(window.location.pathname, url.pathname)) return;
    if (window.__loaderActive) { e.preventDefault(); return; }
    if (window.location.pathname === url.pathname) return;
    try { sessionStorage.setItem(PENDING_KEY, target.prefix); } catch { /* abaikan */ }
    showLoader(target);
  }, true);
  window.addEventListener('pageshow', (e) => { if (e.persisted) hideLoader(true); });
  window.addEventListener('online', () => { if (overlay) startMonitor(); });
  window.addEventListener('offline', () => { if (overlay) setState('offline'); });
}

installNavInterceptor();
