// js/ui/helpers.js — Shared UI Helpers, Bitmap fnum Numbers, Avatars, Modals & Toast
(function (global) {
  'use strict';

  const ELEM_LABEL = {
    fire: 'Hỏa', water: 'Thủy', thunder: 'Lôi', light: 'Quang', dark: 'Ám',
  };

  const SLOT_LABEL = {
    weapon: 'Vũ Khí', armor: 'Giáp', helm: 'Mũ', shoe: 'Giày',
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtNum(n) {
    n = Math.round(Number(n) || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
    if (n >= 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return n.toLocaleString('vi-VN');
  }

  function renderFnumHtml(num) {
    const str = String(Math.max(0, Math.round(num || 0)));
    let html = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch >= '0' && ch <= '9') {
        html += `<img src="./assets/orig_ui/fnum_${ch}.webp" alt="${ch}">`;
      }
    }
    return html;
  }

  function renderHeroAvatar(heroDef, roleMeta, tagText, sizePx) {
    const elem = (heroDef && heroDef.elem) || 'water';
    const p3 = (roleMeta && roleMeta.p3) || '';
    const style = sizePx ? `style="width:${sizePx}px;height:${sizePx}px;"` : '';
    return `
      <div class="hero-ava" ${style}>
        <img class="ha-bg" src="./assets/ui/headbg_${elem}.webp" alt="">
        ${p3 ? `<img class="ha-img" src="./${p3}" alt="${esc(heroDef ? heroDef.name : '')}" loading="lazy">` : ''}
        <img class="ha-frame" src="./assets/ui/headframe_${elem}.webp" alt="">
        <img class="ha-elem" src="./assets/ui/elem_${elem}.webp" alt="${elem}">
        ${tagText ? `<span class="ha-tag">${esc(tagText)}</span>` : ''}
      </div>
    `;
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function openModal(title, bodyHtml, opts) {
    opts = opts || {};
    const bd = document.getElementById('modal-backdrop');
    if (!bd) return null;
    if (opts.raw) {
      bd.innerHTML = bodyHtml;
    } else {
      bd.innerHTML = `
        <div class="modal-card">
          <div class="modal-hdr">
            <h3>${esc(title)}</h3>
            <button class="modal-close" id="btn-modal-close" type="button" aria-label="Đóng">✕</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      `;
      const cls = bd.querySelector('#btn-modal-close');
      if (cls) cls.onclick = () => closeModal();
    }
    bd.classList.remove('hidden');
    bd.onclick = (e) => {
      if (e.target === bd && !opts.locked) closeModal();
    };
    return bd;
  }

  function closeModal() {
    const bd = document.getElementById('modal-backdrop');
    if (!bd) return;
    bd.classList.add('hidden');
    bd.innerHTML = '';
  }

  function starsStr(n) {
    const c = Math.max(1, Math.min(7, n || 5));
    return '★'.repeat(c);
  }

  global.MHGH_UI = {
    ELEM_LABEL,
    SLOT_LABEL,
    esc,
    fmtNum,
    renderFnumHtml,
    renderHeroAvatar,
    toast,
    openModal,
    closeModal,
    starsStr,
  };
})(window);
