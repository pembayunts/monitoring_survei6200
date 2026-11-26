// ============================================================
// shared/js/uploader.js
// Komponen unggah file dengan drag and drop (desain referensi Dribbble),
// klik untuk memilih file, dan progres unggah yang sebenarnya (XMLHttpRequest).
// Persentase berasal dari upload.onprogress; tidak ada angka palsu.
// ============================================================
import { escapeHtml } from './helpers.js';
import { icon } from './icons.js';

export function uploaderHtml({ id, accept, hint }) {
  return `<div class="uploader" data-up="${escapeHtml(id)}">
    <input type="file" class="uploader-input" id="${escapeHtml(id)}" accept="${escapeHtml(accept)}" hidden>
    <div class="uploader-zone" tabindex="0" role="button" aria-label="Pilih atau tarik file ke sini">
      <span class="uploader-ico">${icon('upload', 22)}</span>
      <div class="uploader-main">Klik untuk memilih file, atau tarik dan lepas file di sini</div>
      <div class="uploader-hint">${escapeHtml(hint || '')}</div>
    </div>
    <div class="uploader-file" hidden>
      <span class="uploader-ico">${icon('file', 20)}</span>
      <div class="uploader-info">
        <div class="uploader-name"></div>
        <div class="uploader-state"></div>
        <div class="uploader-bar" hidden><i></i></div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm uploader-clear">Ganti</button>
    </div>
  </div>`;
}

// Pasang perilaku pada elemen .uploader di dalam root. Mengembalikan API kecil.
export function mountUploader(root, { id, maxBytes, validate }) {
  const box = root.querySelector(`[data-up="${id}"]`);
  const input = box.querySelector('.uploader-input');
  const zone = box.querySelector('.uploader-zone');
  const fileBox = box.querySelector('.uploader-file');
  const nameEl = box.querySelector('.uploader-name');
  const stateEl = box.querySelector('.uploader-state');
  const barEl = box.querySelector('.uploader-bar');
  const barFill = barEl.querySelector('i');
  let file = null;
  let busy = false;

  const setFile = (f) => {
    if (busy) return;
    if (!f) return;
    try { validate(f); } catch (e) { setState(e.message, 'error'); return; }
    file = f;
    zone.hidden = true;
    fileBox.hidden = false;
    nameEl.textContent = f.name;
    stateEl.textContent = `${(f.size / 1024 / 1024).toFixed(2)} MB — siap diunggah`;
    stateEl.className = 'uploader-state';
    barEl.hidden = true;
    box.dispatchEvent(new CustomEvent('uploader:change', { bubbles: true }));
  };
  const setState = (text, kind = '') => { stateEl.textContent = text; stateEl.className = `uploader-state ${kind}`; };

  zone.addEventListener('click', () => { if (!busy) input.click(); });
  zone.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => setFile(input.files[0]));
  ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => {
    e.preventDefault(); if (!busy) zone.classList.add('is-over');
  }));
  ['dragleave', 'dragend'].forEach((ev) => zone.addEventListener(ev, () => zone.classList.remove('is-over')));
  zone.addEventListener('drop', (e) => {
    e.preventDefault(); zone.classList.remove('is-over');
    if (busy) return;
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) setFile(f);
  });
  // Mencegah browser membuka file yang dijatuhkan di luar zona
  ['dragover', 'drop'].forEach((ev) => box.addEventListener(ev, (e) => e.preventDefault()));
  box.querySelector('.uploader-clear').addEventListener('click', () => {
    if (busy) return;
    file = null; input.value = ''; fileBox.hidden = true; zone.hidden = false;
  });

  return {
    getFile: () => file,
    // Tampilkan progres sebenarnya: pct 0–100
    progress(pct, text) {
      busy = true;
      barEl.hidden = false;
      barFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      setState(text || `Mengunggah… ${Math.round(pct)}%`);
      box.querySelector('.uploader-clear').disabled = true;
    },
    // Setelah 100% menunggu server menyimpan; tampilkan status tanpa angka palsu.
    processing() { setState('Menyimpan file…'); },
    success(text = 'Berhasil diunggah') { busy = false; setState(text, 'ok'); barFill.style.width = '100%'; box.querySelector('.uploader-clear').disabled = false; },
    failed(message) {
      busy = false; setState(message, 'error');
      barEl.hidden = true; box.querySelector('.uploader-clear').disabled = false;
    },
    isBusy: () => busy,
    reset() { busy = false; file = null; input.value = ''; fileBox.hidden = true; zone.hidden = false; barEl.hidden = true; },
  };
}

// Kirim body JSON dengan progres unggah sebenarnya. Resolve dengan data sukses; reject dengan pesan.
export function postJsonWithProgress(url, body, { onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress((e.loaded / e.total) * 100);
    };
    xhr.upload.onloadend = () => { if (onProgress) onProgress(100, true); };
    xhr.onload = () => {
      let json = null;
      try { json = JSON.parse(xhr.responseText || '{}'); } catch { /* bukan JSON */ }
      if (xhr.status >= 200 && xhr.status < 300 && json && json.success !== false) return resolve(json);
      reject(new Error((json && (json.error || json.message)) || `Upload gagal (status ${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Koneksi terputus saat mengunggah. Silakan coba lagi.'));
    xhr.ontimeout = () => reject(new Error('Unggahan melebihi batas waktu. Silakan coba lagi.'));
    xhr.send(JSON.stringify(body));
  });
}
