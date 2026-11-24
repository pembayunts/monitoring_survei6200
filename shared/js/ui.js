// ============================================================
// shared/js/ui.js
// Komponen UI umum: toast (notifikasi), modal, dan dialog konfirmasi.
// ============================================================
import { escapeHtml } from './helpers.js';

function toastWrap() {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    document.body.appendChild(wrap);
  }
  return wrap;
}

// type: "success" | "error" | "info"
export function toast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  toastWrap().appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

// Buka modal. Kembalikan objek { close, body, foot }.
// Isi body/foot bisa berupa HTML (dari kode kita) atau elemen DOM.
export function openModal({ title, bodyHtml = '', footHtml = '', onClose } = {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-head">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" data-close aria-label="Tutup">✕</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ''}
    </div>`;

  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
    if (onClose) onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close]')) close();
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(backdrop);

  return {
    close,
    body: backdrop.querySelector('.modal-body'),
    foot: backdrop.querySelector('.modal-foot'),
    el: backdrop,
  };
}

// Dialog konfirmasi sebelum hapus. Kembalikan Promise<boolean>.
export function confirmDialog(message, { okText = 'Ya, lanjutkan', danger = true } = {}) {
  return new Promise((resolve) => {
    const m = openModal({
      title: 'Konfirmasi',
      bodyHtml: `<p>${escapeHtml(message)}</p>`,
      footHtml: `
        <button type="button" class="btn btn-outline" data-no>Batal</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${escapeHtml(okText)}</button>`,
      onClose: () => resolve(false),
    });
    m.foot.querySelector('[data-no]').addEventListener('click', () => {
      resolve(false);
      m.close();
    });
    m.foot.querySelector('[data-yes]').addEventListener('click', () => {
      resolve(true);
      m.close();
    });
  });
}
