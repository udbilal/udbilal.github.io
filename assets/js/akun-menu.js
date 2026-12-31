'use strict';
(() => {
  const MIN_PASS_LEN = 6;
  const STYLE_ID = 'ub-akun-menu-style';
  const PASS_MODAL_ID = 'ub-akun-pass-modal';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .ub-akun-extra {
        display: flex;
        flex-direction: column;
        gap: 0;
        margin: 0 0 10px;
        padding: 0 2px;
      }
      .ub-akun-extra .ub-akun-item {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        width: 100%;
        min-height: 0;
        height: auto;
        margin: 0;
        padding: 12px 4px;
        border: 0;
        border-bottom: 1px solid #f3f4f6;
        border-radius: 0;
        box-shadow: none;
        background: transparent;
        color: #1f2937;
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        line-height: 1.35;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
        box-sizing: border-box;
        transition: opacity .15s;
        -webkit-tap-highlight-color: transparent;
      }
      .ub-akun-extra .ub-akun-item:last-child {
        border-bottom: 0;
      }
      .ub-akun-extra .ub-akun-item:hover {
        color: #047857;
      }
      .ub-akun-extra .ub-akun-item:active {
        opacity: .55;
      }

      #${PASS_MODAL_ID} {
        position: fixed;
        inset: 0;
        z-index: 10050;
        background: rgba(17, 24, 39, .55);
        backdrop-filter: blur(1px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        box-sizing: border-box;
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        line-height: 1.4;
      }
      #${PASS_MODAL_ID}.open {
        display: flex;
      }
      #${PASS_MODAL_ID} .ub-ap-card {
        width: 100%;
        max-width: 360px;
        background: #ffffff;
        border-radius: 16px;
        border: 1px solid #e5e7eb;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, .18);
        overflow: hidden;
        box-sizing: border-box;
      }
      #${PASS_MODAL_ID} .ub-ap-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 16px;
        border-bottom: 1px solid #f3f4f6;
      }
      #${PASS_MODAL_ID} .ub-ap-title {
        margin: 0;
        font-size: 15px;
        font-weight: 700;
        color: #111827;
      }
      #${PASS_MODAL_ID} .ub-ap-close {
        width: 32px;
        height: 32px;
        min-height: 0;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 9999px;
        background: #f3f4f6;
        color: #4b5563;
        font-size: 20px;
        font-weight: 400;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: none;
      }
      #${PASS_MODAL_ID} .ub-ap-close:active {
        background: #e5e7eb;
      }
      #${PASS_MODAL_ID} .ub-ap-form {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin: 0;
      }
      #${PASS_MODAL_ID} .ub-ap-field {
        position: relative;
        display: flex;
        align-items: center;
      }
      #${PASS_MODAL_ID} .ub-ap-input {
        width: 100%;
        min-height: 0;
        height: auto;
        margin: 0;
        padding: 10px 42px 10px 12px;
        border: 1px solid #d1d5db;
        border-radius: 10px;
        background: #ffffff;
        color: #111827;
        font-family: inherit;
        font-size: 14px;
        font-weight: 400;
        box-sizing: border-box;
        outline: none;
        box-shadow: none;
      }
      #${PASS_MODAL_ID} .ub-ap-input:focus {
        border-color: #059669;
        box-shadow: 0 0 0 2px rgba(5, 150, 105, .18);
      }
      #${PASS_MODAL_ID} .ub-ap-eye {
        position: absolute;
        right: 4px;
        width: 32px;
        height: 32px;
        min-height: 0;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: #6b7280;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: none;
      }
      #${PASS_MODAL_ID} .ub-ap-eye:active {
        background: #f3f4f6;
        color: #111827;
      }
      #${PASS_MODAL_ID} .ub-ap-msg {
        font-size: 12px;
        line-height: 1.35;
        display: none;
        margin: 0;
      }
      #${PASS_MODAL_ID} .ub-ap-msg.err {
        display: block;
        color: #b91c1c;
      }
      #${PASS_MODAL_ID} .ub-ap-msg.ok {
        display: block;
        color: #047857;
        font-weight: 600;
      }
      #${PASS_MODAL_ID} .ub-ap-actions {
        display: flex;
        gap: 8px;
        margin-top: 4px;
      }
      #${PASS_MODAL_ID} .ub-ap-btn-cancel,
      #${PASS_MODAL_ID} .ub-ap-btn-save {
        flex: 1;
        min-height: 0;
        height: auto;
        margin: 0;
        padding: 10px 12px;
        border-radius: 10px;
        font-family: inherit;
        font-size: 13.5px;
        font-weight: 600;
        line-height: 1.2;
        cursor: pointer;
        box-shadow: none;
      }
      #${PASS_MODAL_ID} .ub-ap-btn-cancel {
        background: #f3f4f6;
        color: #374151;
        border: 1px solid #e5e7eb;
      }
      #${PASS_MODAL_ID} .ub-ap-btn-save {
        background: #059669;
        color: #ffffff;
        border: 0;
      }
      #${PASS_MODAL_ID} .ub-ap-btn-save:disabled,
      #${PASS_MODAL_ID} .ub-ap-btn-cancel:disabled {
        opacity: .6;
        cursor: not-allowed;
      }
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
    pathEye.setAttribute('d', 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z');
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
    const label = visible ? 'Sembunyikan sandi' : 'Tampilkan sandi';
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

  function formatLastLoginWib(isoStr) {
    if (!isoStr) return '-';
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return '-';
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(dt);
    const val = (type) => {
      const item = parts.find((p) => p.type === type);
      return item ? item.value : '';
    };
    const d = val('day');
    const m = val('month');
    const y = val('year');
    const hh = val('hour');
    const mm = val('minute');
    if (!d || !m || !y || !hh || !mm) return '-';
    return `${d}/${m}/${y} \u2022 ${hh}:${mm} WIB`;
  }

  async function refreshLastLogin(loginEl) {
    if (!loginEl) return;
    const client = getAuthClient();
    if (!client) return;
    try {
      const { data, error } = await client.auth.getSession();
      if (error || !data || !data.session) {
        loginEl.textContent = '-';
        return;
      }
      let lastSignIn = (data.session.user && data.session.user.last_sign_in_at) || '';
      if (!lastSignIn) {
        const uRes = await client.auth.getUser();
        if (!uRes.error && uRes.data && uRes.data.user && uRes.data.user.last_sign_in_at) {
          lastSignIn = uRes.data.user.last_sign_in_at;
        }
      }
      loginEl.textContent = formatLastLoginWib(lastSignIn);
    } catch (_) {
      loginEl.textContent = '-';
    }
  }

  function createField(placeholder) {
    const wrap = document.createElement('div');
    wrap.className = 'ub-ap-field';
    const inp = document.createElement('input');
    inp.type = 'password';
    inp.className = 'ub-ap-input';
    inp.placeholder = placeholder;
    inp.autocomplete = 'new-password';
    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'ub-ap-eye';
    setEyeButtonState(eye, false);
    eye.addEventListener('click', () => {
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      setEyeButtonState(eye, show);
    });
    wrap.append(inp, eye);
    return { wrap, inp, eye };
  }

  let modalApi = null;

  function ensurePassModal() {
    if (modalApi) return modalApi;
    injectStyle();

    const modal = document.createElement('div');
    modal.id = PASS_MODAL_ID;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'ub-akun-pass-title');

    const card = document.createElement('div');
    card.className = 'ub-ap-card';

    const head = document.createElement('div');
    head.className = 'ub-ap-head';
    const title = document.createElement('h3');
    title.id = 'ub-akun-pass-title';
    title.className = 'ub-ap-title';
    title.textContent = 'Ubah Sandi';
    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'ub-ap-close';
    btnClose.setAttribute('aria-label', 'Tutup');
    btnClose.textContent = '\u00d7';
    head.append(title, btnClose);

    const form = document.createElement('form');
    form.className = 'ub-ap-form';
    const f1 = createField('Sandi baru (min. 6 karakter)');
    const f2 = createField('Ulangi sandi baru');
    const msg = document.createElement('div');
    msg.className = 'ub-ap-msg';

    const actions = document.createElement('div');
    actions.className = 'ub-ap-actions';
    const btnCancel = document.createElement('button');
    btnCancel.type = 'button';
    btnCancel.className = 'ub-ap-btn-cancel';
    btnCancel.textContent = 'Batal';
    const btnSave = document.createElement('button');
    btnSave.type = 'submit';
    btnSave.className = 'ub-ap-btn-save';
    btnSave.textContent = 'Simpan Sandi';
    actions.append(btnCancel, btnSave);

    form.append(f1.wrap, f2.wrap, msg, actions);
    card.append(head, form);
    modal.appendChild(card);
    document.body.appendChild(modal);

    let isSaving = false;
    let lastTrigger = null;
    let autoCloseTimer = null;

    function showMsg(text, isOk) {
      msg.textContent = text;
      msg.className = 'ub-ap-msg ' + (isOk ? 'ok' : 'err');
    }

    function resetFields() {
      f1.inp.value = '';
      f2.inp.value = '';
      f1.inp.type = 'password';
      f2.inp.type = 'password';
      setEyeButtonState(f1.eye, false);
      setEyeButtonState(f2.eye, false);
    }

    function clearTimer() {
      if (autoCloseTimer) {
        clearTimeout(autoCloseTimer);
        autoCloseTimer = null;
      }
    }

    function open(triggerEl) {
      clearTimer();
      lastTrigger = triggerEl || null;
      resetFields();
      msg.className = 'ub-ap-msg';
      msg.textContent = '';
      modal.classList.add('open');
      f1.inp.focus();
    }

    function close() {
      if (isSaving) return;
      clearTimer();
      modal.classList.remove('open');
      resetFields();
      msg.className = 'ub-ap-msg';
      msg.textContent = '';
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
      lastTrigger = null;
    }

    btnClose.addEventListener('click', close);
    btnCancel.addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('open')) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSaving) return;
      const p1 = f1.inp.value;
      const p2 = f2.inp.value;

      if (p1.length < MIN_PASS_LEN) {
        showMsg(`Sandi minimal ${MIN_PASS_LEN} karakter.`, false);
        f1.inp.focus();
        return;
      }
      if (p1 !== p2) {
        showMsg('Ulangi sandi tidak sama.', false);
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
      btnCancel.disabled = true;
      f1.inp.disabled = true;
      f2.inp.disabled = true;
      btnSave.textContent = 'Menyimpan...';
      msg.className = 'ub-ap-msg';
      try {
        const { error } = await client.auth.updateUser({ password: p1 });
        if (error) throw error;
        resetFields();
        showMsg('Sandi berhasil diubah!', true);
        clearTimer();
        autoCloseTimer = setTimeout(() => {
          autoCloseTimer = null;
          close();
        }, 1200);
      } catch (err) {
        showMsg('Gagal ubah sandi: ' + (err && err.message ? err.message : 'Coba lagi.'), false);
      } finally {
        isSaving = false;
        btnSave.disabled = false;
        btnCancel.disabled = false;
        f1.inp.disabled = false;
        f2.inp.disabled = false;
        btnSave.textContent = 'Simpan Sandi';
      }
    });

    modalApi = { open, close };
    return modalApi;
  }

  function buildExtraSection() {
    const wrap = document.createElement('div');
    wrap.className = 'ub-akun-extra';

    const link = document.createElement('a');
    link.href = 'index.html';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'ub-akun-item';
    link.textContent = 'Lihat Katalog';

    const btnPass = document.createElement('button');
    btnPass.type = 'button';
    btnPass.className = 'ub-akun-item';
    btnPass.textContent = 'Ubah Password';
    btnPass.addEventListener('click', () => {
      ensurePassModal().open(btnPass);
    });

    wrap.append(link, btnPass);
    return wrap;
  }

  function init() {
    const targets = [
      { modalId: 'saya-modal', logoutId: 'btn-logout-mobile', loginId: 'saya-login-terakhir', tabId: 'btn-tab-saya' },
      { modalId: 'ub-saya-modal-hutang', logoutId: 'ub-logout-saya-hutang', loginId: 'ub-saya-login-hutang', tabId: 'ub-btn-tab-saya' },
      { modalId: 'ub-saya-modal-terjual', logoutId: 'ub-logout-saya-terjual', loginId: 'ub-saya-login-terjual', tabId: 'ub-btn-tab-saya' }
    ];

    for (const t of targets) {
      const modal = document.getElementById(t.modalId);
      const logoutBtn = document.getElementById(t.logoutId);
      if (!modal || !logoutBtn) continue;

      if (!modal.querySelector('.ub-akun-extra')) {
        injectStyle();
        const extra = buildExtraSection();
        logoutBtn.parentNode.insertBefore(extra, logoutBtn);
      }

      const loginEl = document.getElementById(t.loginId);
      if (loginEl) {
        refreshLastLogin(loginEl);
        setTimeout(() => {
          if (loginEl.textContent === '-') refreshLastLogin(loginEl);
        }, 800);
        const tabBtn = document.getElementById(t.tabId);
        if (tabBtn && !tabBtn.dataset.ubLoginBound) {
          tabBtn.dataset.ubLoginBound = '1';
          tabBtn.addEventListener('click', () => refreshLastLogin(loginEl));
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
