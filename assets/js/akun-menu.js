'use strict';
(() => {
  const MIN_PASS_LEN = 6;
  const STYLE_ID = 'ub-akun-menu-style';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .ub-akun-extra { display: flex; flex-direction: column; gap: 8px; margin-bottom: 10px; }
      .ub-akun-item {
        display: flex; align-items: center; justify-content: space-between;
        width: 100%; padding: 10px 12px; border-radius: 12px;
        border: 1px solid #e5e7eb; background: #fff; color: #1f2937;
        font-size: 13px; font-weight: 600; text-decoration: none;
        cursor: pointer; box-sizing: border-box; transition: background .15s;
      }
      .ub-akun-item:active { background: #f3f4f6; }
      .ub-akun-item-left { display: flex; align-items: center; gap: 8px; }
      .ub-akun-sub { font-size: 11px; color: #6b7280; font-weight: 500; }
      .ub-akun-pass-box {
        display: none; flex-direction: column; gap: 8px;
        padding: 12px; border-radius: 12px;
        border: 1px solid #d1fae5; background: #f0fdf4;
      }
      .ub-akun-pass-box.open { display: flex; }
      .ub-akun-field { position: relative; display: flex; align-items: center; }
      .ub-akun-input {
        width: 100%; padding: 9px 40px 9px 11px; border-radius: 10px;
        border: 1px solid #d1d5db; background: #fff; color: #111827;
        font-size: 13px; box-sizing: border-box; outline: none;
      }
      .ub-akun-input:focus { border-color: #059669; box-shadow: 0 0 0 2px rgba(5,150,105,.18); }
      .ub-akun-eye {
        position: absolute; right: 4px; width: 32px; height: 32px;
        display: inline-flex; align-items: center; justify-content: center;
        border: none; border-radius: 8px; background: transparent;
        color: #6b7280; cursor: pointer;
      }
      .ub-akun-eye:active { background: #e5e7eb; color: #111827; }
      .ub-akun-pass-msg { font-size: 12px; line-height: 1.35; display: none; }
      .ub-akun-pass-msg.err { display: block; color: #b91c1c; }
      .ub-akun-pass-msg.ok { display: block; color: #047857; font-weight: 600; }
      .ub-akun-btn-save {
        width: 100%; padding: 9px 12px; border: none; border-radius: 10px;
        background: #059669; color: #fff; font-size: 13px; font-weight: 600;
        cursor: pointer;
      }
      .ub-akun-btn-save:disabled { opacity: .65; cursor: not-allowed; }
    `;
    document.head.appendChild(style);
  }

  function createEyeIcon(visible) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    const pathEye = document.createElementNS(SVG_NS, 'path');
    pathEye.setAttribute(
      'd',
      'M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z'
    );
    const circlePupil = document.createElementNS(SVG_NS, 'circle');
    circlePupil.setAttribute('cx', '12');
    circlePupil.setAttribute('cy', '12');
    circlePupil.setAttribute('r', '3');
    svg.append(pathEye, circlePupil);

    if (!visible) {
      const lineSlash = document.createElementNS(SVG_NS, 'line');
      lineSlash.setAttribute('x1', '3');
      lineSlash.setAttribute('y1', '3');
      lineSlash.setAttribute('x2', '21');
      lineSlash.setAttribute('y2', '21');
      svg.appendChild(lineSlash);
    }
    return svg;
  }

  function setEyeButtonState(btn, visible) {
    const label = visible ? 'Sembunyikan password' : 'Tampilkan password';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
    btn.replaceChildren(createEyeIcon(visible));
  }

  function getAuthClient() {
    if (typeof db !== 'undefined' && db && db.auth) return db;
    if (typeof supabaseClient !== 'undefined' && supabaseClient && supabaseClient.auth) return supabaseClient;
    if (window.UB_CONFIG && window.supabase && typeof window.supabase.createClient === 'function') {
      if (!window.__ubAkunSb) {
        window.__ubAkunSb = window.supabase.createClient(
          window.UB_CONFIG.SUPABASE_URL,
          window.UB_CONFIG.SUPABASE_ANON_KEY
        );
      }
      return window.__ubAkunSb;
    }
    return null;
  }

  function createField(placeholder) {
    const wrap = document.createElement('div');
    wrap.className = 'ub-akun-field';
    const inp = document.createElement('input');
    inp.type = 'password';
    inp.className = 'ub-akun-input';
    inp.placeholder = placeholder;
    inp.autocomplete = 'new-password';
    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'ub-akun-eye';
    setEyeButtonState(eye, false);
    eye.addEventListener('click', () => {
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      setEyeButtonState(eye, show);
    });
    wrap.append(inp, eye);
    return { wrap, inp, eye };
  }

  function buildExtraSection() {
    const wrap = document.createElement('div');
    wrap.className = 'ub-akun-extra';

    // 1. Link Katalog Toko (index.html)
    const link = document.createElement('a');
    link.href = 'index.html';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'ub-akun-item';
    const linkLeft = document.createElement('span');
    linkLeft.className = 'ub-akun-item-left';
    linkLeft.textContent = 'Lihat Katalog Toko';
    const linkRight = document.createElement('span');
    linkRight.className = 'ub-akun-sub';
    linkRight.textContent = 'index.html \u2197';
    link.append(linkLeft, linkRight);

    // 2. Toggle Ubah Password
    const btnToggle = document.createElement('button');
    btnToggle.type = 'button';
    btnToggle.className = 'ub-akun-item';
    const tLeft = document.createElement('span');
    tLeft.className = 'ub-akun-item-left';
    tLeft.textContent = 'Ubah Password';
    const tRight = document.createElement('span');
    tRight.className = 'ub-akun-sub';
    tRight.textContent = 'Buka \u25bc';
    btnToggle.append(tLeft, tRight);

    const box = document.createElement('form');
    box.className = 'ub-akun-pass-box';
    const f1 = createField('Password baru (min. 6 karakter)');
    const f2 = createField('Ulangi password baru');
    const msg = document.createElement('div');
    msg.className = 'ub-akun-pass-msg';
    const btnSave = document.createElement('button');
    btnSave.type = 'submit';
    btnSave.className = 'ub-akun-btn-save';
    btnSave.textContent = 'Simpan Password';
    box.append(f1.wrap, f2.wrap, msg, btnSave);

    let isSaving = false;
    function showMsg(text, isOk) {
      msg.textContent = text;
      msg.className = 'ub-akun-pass-msg ' + (isOk ? 'ok' : 'err');
    }

    btnToggle.addEventListener('click', () => {
      const open = box.classList.toggle('open');
      tRight.textContent = open ? 'Tutup \u25b2' : 'Buka \u25bc';
      if (open) {
        msg.className = 'ub-akun-pass-msg';
        msg.textContent = '';
        f1.inp.focus();
      }
    });

    box.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSaving) return;
      const p1 = f1.inp.value;
      const p2 = f2.inp.value;

      if (p1.length < MIN_PASS_LEN) {
        showMsg(`Password minimal ${MIN_PASS_LEN} karakter.`, false);
        f1.inp.focus();
        return;
      }
      if (p1 !== p2) {
        showMsg('Ulangi password tidak sama.', false);
        f2.inp.focus();
        return;
      }

      const client = getAuthClient();
      if (!client) {
        showMsg('Koneksi akun belum siap. Coba muat ulang halaman.', false);
        return;
      }

      isSaving = true;
      btnSave.disabled = true;
      btnSave.textContent = 'Menyimpan...';
      msg.className = 'ub-akun-pass-msg';
      try {
        const { error } = await client.auth.updateUser({ password: p1 });
        if (error) throw error;
        f1.inp.value = '';
        f2.inp.value = '';
        f1.inp.type = 'password';
        f2.inp.type = 'password';
        setEyeButtonState(f1.eye, false);
        setEyeButtonState(f2.eye, false);
        showMsg('Password berhasil diubah!', true);
      } catch (err) {
        showMsg('Gagal ubah password: ' + (err && err.message ? err.message : 'Coba lagi.'), false);
      } finally {
        isSaving = false;
        btnSave.disabled = false;
        btnSave.textContent = 'Simpan Password';
      }
    });

    wrap.append(link, btnToggle, box);
    return wrap;
  }

  function init() {
    const targets = [
      { modalId: 'saya-modal', logoutId: 'btn-logout-mobile' },
      { modalId: 'ub-saya-modal-hutang', logoutId: 'ub-logout-saya-hutang' },
      { modalId: 'ub-saya-modal-terjual', logoutId: 'ub-logout-saya-terjual' }
    ];

    for (const t of targets) {
      const modal = document.getElementById(t.modalId);
      const logoutBtn = document.getElementById(t.logoutId);
      if (!modal || !logoutBtn || modal.querySelector('.ub-akun-extra')) continue;
      injectStyle();
      const extra = buildExtraSection();
      logoutBtn.parentNode.insertBefore(extra, logoutBtn);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
