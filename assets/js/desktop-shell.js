'use strict';
(() => {
  const MQ = window.matchMedia('(min-width: 768px)');
  const STYLE_ID = 'ub-desktop-shell-style';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MIN_PASS_LEN = 6;

  const ICONS = {
    dashboard: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    hutang: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
    terjual: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z',
    katalog: 'M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14',
    pass: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
    logout: 'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1'
  };

  function currentPage() {
    const raw = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
    const seg = raw.split('/').pop() || '';
    if (seg === 'hutang' || seg === 'hutang.html') return 'hutang';
    if (seg === 'terjual' || seg === 'terjual.html') return 'terjual';
    return 'dashboard';
  }

  function createIcon(pathD, size = 20) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('w-5', 'h-5', 'shrink-0');
    svg.style.cssText = `width:${size}px;height:${size}px;flex-shrink:0;display:block;`;
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    p.setAttribute('d', pathD);
    svg.appendChild(p);
    return svg;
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
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '3');
    svg.append(pathEye, circle);

    // Samakan dengan index.html: mata tercoret saat tersembunyi, mata terbuka saat terlihat
    if (!visible) {
      const slash = document.createElementNS(SVG_NS, 'line');
      slash.setAttribute('x1', '3');
      slash.setAttribute('y1', '3');
      slash.setAttribute('x2', '21');
      slash.setAttribute('y2', '21');
      svg.appendChild(slash);
    }
    return svg;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      @media (min-width: 768px) {
        html body .note-header,
        body.ub-desktop-shell-active .note-header,
        body.ub-desktop-shell-active .wrap > header:first-of-type,
        body.ub-desktop-shell-active main > header:first-of-type,
        body.ub-desktop-shell-active .sales-header,
        body.ub-desktop-shell-active .top-header {
          display: none !important;
        }

        #app-view aside nav {
          flex: 0 0 auto !important;
        }

        body.ub-desktop-shell-active {
          position: relative !important;
          margin: 0 !important;
          padding: 0 0 32px 240px !important;
          display: block !important;
          min-height: 0 !important;
          height: auto !important;
          background: #f3f5f4;
          overflow-x: hidden;
        }

        #ub-desktop-sidebar {
          position: fixed;
          top: 0;
          left: 0;
          width: 240px;
          height: 100vh;
          height: 100dvh;
          background: #ffffff;
          border-right: 1px solid #e5e7eb;
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          z-index: 40;
          box-sizing: border-box;
          font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
          line-height: 1.4;
        }

        #ub-desktop-sidebar .ub-ds-brand {
          height: 72px;
          padding: 0 20px;
          border-bottom: 1px solid #e5e7eb;
          display: flex;
          align-items: center;
          gap: 12px;
          flex-shrink: 0;
          box-sizing: border-box;
        }

        #ub-desktop-topbar {
          display: none;
        }

        body.ub-desktop-shell-active #ub-desktop-topbar {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 16px !important;
          height: 72px !important;
          margin: 0 !important;
          padding: 0 24px !important;
          background: #ffffff !important;
          border: 0 !important;
          border-bottom: 1px solid #e5e7eb !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          position: sticky;
          top: 0;
          z-index: 30;
          box-sizing: border-box !important;
          font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        }

        #ub-desktop-topbar .ub-ds-topbar-title {
          margin: 0 !important;
          padding: 0 !important;
          font-size: 18px !important;
          font-weight: 700 !important;
          color: #064e3b !important;
          line-height: 1.25 !important;
        }

        #ub-desktop-topbar .ub-ds-topbar-sub {
          margin: 2px 0 0 !important;
          padding: 0 !important;
          font-size: 12px !important;
          font-weight: 400 !important;
          color: #6b7280 !important;
          line-height: 1.25 !important;
        }

        #ub-desktop-topbar .ub-ds-topbar-badge {
          font-size: 14px !important;
          font-weight: 500 !important;
          background: #ecfdf5 !important;
          color: #065f46 !important;
          padding: 6px 14px !important;
          border-radius: 9999px !important;
          white-space: nowrap !important;
        }

        #ub-desktop-sidebar .ub-ds-logo {
          width: 40px;
          height: 40px;
          border-radius: 12px;
          flex-shrink: 0;
          background: linear-gradient(135deg, #065f46 0%, #059669 100%);
          color: #ffffff;
          font-weight: 700;
          font-size: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        #ub-desktop-sidebar .ub-ds-title-row {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        #ub-desktop-sidebar .ub-ds-title {
          font-size: 16px;
          font-weight: 700;
          color: #065f46;
          line-height: 22px;
        }

        #ub-desktop-sidebar .ub-ds-badge {
          font-size: 10px;
          font-weight: 700;
          background: #fcd34d;
          color: #451a03;
          padding: 2px 6px;
          border-radius: 4px;
          line-height: 1.2;
        }

        #ub-desktop-sidebar .ub-ds-sub {
          font-size: 12px;
          color: #6b7280;
          margin: 2px 0 0;
        }

        #ub-desktop-sidebar .ub-ds-nav {
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          flex: 0 0 auto;
        }

        #ub-desktop-sidebar .ub-ds-foot {
          padding: 12px;
          border-top: 1px solid #e5e7eb;
          display: flex;
          flex-direction: column;
          gap: 4px;
          flex: 1 1 auto;
        }

        #ub-desktop-sidebar .ub-ds-link,
        #ub-desktop-sidebar .ub-ds-btn {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          min-height: 0;
          height: auto;
          margin: 0;
          padding: 10px 14px;
          border: 0;
          border-radius: 12px;
          box-shadow: none;
          background: transparent;
          color: #4b5563;
          font-family: inherit;
          font-size: 14px;
          font-weight: 500;
          line-height: 20px;
          text-align: left;
          text-decoration: none;
          cursor: pointer;
          box-sizing: border-box;
          transition: background .15s, color .15s;
        }

        #ub-desktop-sidebar .ub-ds-link:hover,
        #ub-desktop-sidebar .ub-ds-btn:hover {
          background: #f9fafb;
          color: #111827;
        }

        #ub-desktop-sidebar .ub-ds-link.active {
          background: #ecfdf5;
          color: #047857;
        }

        #ub-desktop-sidebar .ub-ds-btn-pass {
          color: #374151;
          margin-bottom: 20px;
        }

        #ub-desktop-sidebar .ub-ds-logout {
          color: #dc2626;
          margin-top: auto;
          position: relative;
        }

        #ub-desktop-sidebar .ub-ds-logout::before {
          content: "";
          position: absolute;
          top: -12px;
          left: -12px;
          right: -12px;
          height: 1px;
          background: #e5e7eb;
          pointer-events: none;
        }

        #ub-desktop-sidebar .ub-ds-logout:hover {
          background: #fef2f2;
          color: #b91c1c;
        }

        #ub-desktop-sidebar .ub-ds-btn:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        body.ub-desktop-shell-active > .wrap,
        body.ub-desktop-shell-active > main,
        body.ub-desktop-shell-active > .page-wrap,
        body.ub-desktop-shell-active > .container {
          position: relative;
          z-index: 1;
          width: 100% !important;
          max-width: none !important;
          margin: 0 !important;
          padding: 24px 24px 0 !important;
          box-sizing: border-box !important;
        }

        body.ub-desktop-shell-active > .wrap > :last-child,
        body.ub-desktop-shell-active > main > :last-child,
        body.ub-desktop-shell-active > .page-wrap > :last-child,
        body.ub-desktop-shell-active > .container > :last-child {
          margin-bottom: 0 !important;
        }

        /* --- Tahap 2 & 3: Toolbar terjual, tombol ringkas hutang, konsistensi & grid lebar --- */
        html body.ub-desktop-shell-active > .container > div.sales-header {
          display: flex !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 10px !important;
          background: #ffffff !important;
          background-image: none !important;
          color: #111827 !important;
          border: 1px solid #e5e7eb !important;
          border-radius: 16px !important;
          padding: 12px 16px !important;
          margin: 0 0 16px 0 !important;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
          box-sizing: border-box !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header > div.header-main {
          order: 1 !important;
          display: flex !important;
          align-items: center !important;
          flex-wrap: wrap !important;
          gap: 8px !important;
          margin: 0 !important;
          padding: 0 !important;
          width: auto !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header > div.header-main h1,
        html body.ub-desktop-shell-active > .container > div.sales-header .btn-back,
        html body.ub-desktop-shell-active > .container > div.sales-header .badge-toko {
          display: none !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header .tgl-wrap {
          display: flex !important;
          align-items: center !important;
          flex-wrap: wrap !important;
          gap: 8px !important;
          margin: 0 !important;
          padding: 0 !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header .tgl-wrap::before {
          content: "Tanggal";
          font-size: 13px;
          font-weight: 600;
          color: #4b5563;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header #inputTanggal {
          width: auto !important;
          min-width: 150px !important;
          max-width: 180px !important;
          margin: 0 !important;
          padding: 7px 10px !important;
          background: #f9fafb !important;
          color: #111827 !important;
          border: 1px solid #d1d5db !important;
          border-radius: 10px !important;
          font-size: 13px !important;
          font-weight: 600 !important;
          outline: none !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header #inputTanggal:focus {
          background: #ffffff !important;
          border-color: #059669 !important;
          box-shadow: 0 0 0 2px rgba(5, 150, 105, 0.18) !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header #labelHari,
        html body.ub-desktop-shell-active > .container > div.sales-header .hari-badge {
          background: #ecfdf5 !important;
          color: #065f46 !important;
          border: 1px solid #a7f3d0 !important;
          border-radius: 9999px !important;
          padding: 5px 12px !important;
          font-size: 12px !important;
          font-weight: 700 !important;
          line-height: 1.2 !important;
          white-space: nowrap !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header > div.top-nav {
          order: 2 !important;
          display: flex !important;
          align-items: center !important;
          margin: 0 !important;
          padding: 0 !important;
          width: auto !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header .btn-csv {
          display: inline-flex !important;
          align-items: center !important;
          gap: 6px !important;
          background: #fef3c7 !important;
          color: #92400e !important;
          border: 1px solid #fcd34d !important;
          border-radius: 10px !important;
          padding: 8px 14px !important;
          font-size: 13px !important;
          font-weight: 700 !important;
          line-height: 1.2 !important;
          white-space: nowrap !important;
          cursor: pointer !important;
          box-shadow: none !important;
        }

        html body.ub-desktop-shell-active > .container > div.sales-header .btn-csv:hover {
          background: #fde68a !important;
        }

        /* Seragamkan sudut, bayangan kartu & tombol Simpan dengan dashboard */
        html body.ub-desktop-shell-active .card,
        html body.ub-desktop-shell-active .sum-card,
        html body.ub-desktop-shell-active .table-wrap,
        html body.ub-desktop-shell-active .item {
          border-color: #e5e7eb;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
        }

        html body.ub-desktop-shell-active .action-bar #btnSimpan,
        html body.ub-desktop-shell-active .action-bar .btn-add {
          background: #059669 !important;
          color: #ffffff !important;
          border-radius: 12px !important;
          padding: 9px 18px !important;
          font-size: 13.5px !important;
          font-weight: 600 !important;
          box-shadow: none !important;
        }

        html body.ub-desktop-shell-active .action-bar #btnSimpan:hover,
        html body.ub-desktop-shell-active .action-bar .btn-add:hover {
          background: #047857 !important;
        }

        html body.ub-desktop-shell-active .action-bar #btnSimpan:disabled,
        html body.ub-desktop-shell-active .action-bar .btn-add:disabled {
          background: #6ee7b7 !important;
        }

        /* Ringkaskan tombol kartu pelanggan di desktop hutang.html */
        html body.ub-desktop-shell-active .item .actions {
          display: flex !important;
          justify-content: flex-end !important;
          align-items: center !important;
          gap: 8px !important;
          margin-top: 10px !important;
        }

        html body.ub-desktop-shell-active .item .actions button {
          width: auto !important;
          min-width: 0 !important;
          padding: 7px 14px !important;
          font-size: 12.5px !important;
          font-weight: 600 !important;
          border-radius: 10px !important;
        }

        /* Layout 2 kolom khusus layar lebar (laptop/PC >= 1180px) */
        @media (min-width: 1180px) {
          body.ub-desktop-shell-active > .wrap,
          body.ub-desktop-shell-active > .container {
            max-width: 1280px !important;
            margin: 0 auto !important;
          }

          body.ub-desktop-shell-active .note-grid,
          body.ub-desktop-shell-active .pos-grid {
            display: grid !important;
            grid-template-columns: minmax(340px, 380px) minmax(0, 1fr) !important;
            gap: 16px !important;
            align-items: start !important;
          }

          body.ub-desktop-shell-active .note-left,
          body.ub-desktop-shell-active .pos-left,
          body.ub-desktop-shell-active .note-right,
          body.ub-desktop-shell-active .pos-right {
            min-width: 0 !important;
          }

          body.ub-desktop-shell-active .note-left > .card,
          body.ub-desktop-shell-active .pos-left > .card {
            margin-bottom: 0 !important;
          }
        }

        #ub-desktop-pass-modal {
          position: fixed;
          inset: 0;
          z-index: 60;
          background: rgba(0, 0, 0, .45);
          display: none;
          align-items: center;
          justify-content: center;
          padding: 16px;
          font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        }

        #ub-desktop-pass-modal.open {
          display: flex;
        }

        #ub-desktop-pass-modal .ub-dp-card {
          width: 100%;
          max-width: 400px;
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e5e7eb;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, .15);
          overflow: hidden;
        }

        #ub-desktop-pass-modal .ub-dp-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px 18px;
          border-bottom: 1px solid #f3f4f6;
          font-size: 15px;
          font-weight: 700;
          color: #111827;
        }

        #ub-desktop-pass-modal .ub-dp-close {
          width: 32px;
          height: 32px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: #6b7280;
          font-size: 22px;
          line-height: 1;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        #ub-desktop-pass-modal .ub-dp-close:hover {
          background: #f3f4f6;
          color: #111827;
        }

        #ub-desktop-pass-modal .ub-dp-form {
          padding: 16px 18px 18px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        #ub-desktop-pass-modal .ub-dp-field {
          position: relative;
          display: flex;
          align-items: center;
        }

        #ub-desktop-pass-modal .ub-dp-input {
          width: 100%;
          margin: 0;
          padding: 10px 42px 10px 12px;
          border-radius: 10px;
          border: 1px solid #d1d5db;
          background: #ffffff;
          color: #111827;
          font-size: 14px;
          box-sizing: border-box;
          outline: none;
        }

        #ub-desktop-pass-modal .ub-dp-input:focus {
          border-color: #059669;
          box-shadow: 0 0 0 2px rgba(5, 150, 105, .18);
        }

        #ub-desktop-pass-modal .ub-dp-eye {
          position: absolute;
          right: 5px;
          width: 32px;
          height: 32px;
          padding: 0;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: #6b7280;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        #ub-desktop-pass-modal .ub-dp-eye:hover {
          background: #ecfdf5;
          color: #059669;
        }

        #ub-desktop-pass-modal .ub-dp-msg {
          font-size: 12px;
          line-height: 1.4;
          display: none;
        }

        #ub-desktop-pass-modal .ub-dp-msg.err {
          display: block;
          color: #b91c1c;
        }

        #ub-desktop-pass-modal .ub-dp-msg.ok {
          display: block;
          color: #047857;
          font-weight: 600;
        }

        #ub-desktop-pass-modal .ub-dp-save {
          width: 100%;
          padding: 10px 14px;
          border: 0;
          border-radius: 10px;
          background: #059669;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }

        #ub-desktop-pass-modal .ub-dp-save:hover {
          background: #047857;
        }

        #ub-desktop-pass-modal .ub-dp-save:disabled {
          opacity: .65;
          cursor: not-allowed;
        }
      }

      @media (max-width: 767px) {
        #ub-desktop-sidebar,
          #ub-desktop-topbar,
        #ub-desktop-pass-modal {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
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

  function createPassField(placeholder) {
    const wrap = document.createElement('div');
    wrap.className = 'ub-dp-field';

    const inp = document.createElement('input');
    inp.type = 'password';
    inp.className = 'ub-dp-input';
    inp.placeholder = placeholder;
    inp.autocomplete = 'new-password';

    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'ub-dp-eye';

    const setEye = (shown) => {
      const lbl = shown ? 'Sembunyikan password' : 'Tampilkan password';
      eye.setAttribute('aria-label', lbl);
      eye.setAttribute('title', lbl);
      eye.setAttribute('aria-pressed', shown ? 'true' : 'false');
      eye.replaceChildren(createEyeIcon(shown));
    };

    setEye(false);
    eye.addEventListener('click', () => {
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      setEye(show);
    });

    wrap.append(inp, eye);
    return { wrap, inp, setEye };
  }

  function ensurePassModal() {
    let modal = document.getElementById('ub-desktop-pass-modal');
    if (modal) return modal;

    injectStyle();
    modal = document.createElement('div');
    modal.id = 'ub-desktop-pass-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Ubah Password Admin');

    const card = document.createElement('div');
    card.className = 'ub-dp-card';

    const head = document.createElement('div');
    head.className = 'ub-dp-head';
    const title = document.createElement('span');
    title.textContent = 'Ubah Password Admin';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ub-dp-close';
    closeBtn.setAttribute('aria-label', 'Tutup');
    closeBtn.textContent = '\u00d7';
    head.append(title, closeBtn);

    const form = document.createElement('form');
    form.className = 'ub-dp-form';
    const f1 = createPassField('Password baru (min. 6 karakter)');
    const f2 = createPassField('Ulangi password baru');
    const msg = document.createElement('div');
    msg.className = 'ub-dp-msg';
    const btnSave = document.createElement('button');
    btnSave.type = 'submit';
    btnSave.className = 'ub-dp-save';
    btnSave.textContent = 'Simpan Password';
    form.append(f1.wrap, f2.wrap, msg, btnSave);

    const showMsg = (text, isOk) => {
      msg.textContent = text;
      msg.className = 'ub-dp-msg ' + (isOk ? 'ok' : 'err');
    };

    const resetFields = () => {
      f1.inp.value = '';
      f2.inp.value = '';
      f1.inp.type = 'password';
      f2.inp.type = 'password';
      f1.setEye(false);
      f2.setEye(false);
    };

    const closeModal = () => {
      modal.classList.remove('open');
      msg.className = 'ub-dp-msg';
      msg.textContent = '';
      resetFields();
    };

    closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
    });

    let isSaving = false;
    form.addEventListener('submit', async (e) => {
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
      msg.className = 'ub-dp-msg';
      try {
        const { error } = await client.auth.updateUser({ password: p1 });
        if (error) throw error;
        resetFields();
        showMsg('Password berhasil diubah!', true);
      } catch (err) {
        showMsg('Gagal ubah password: ' + (err && err.message ? err.message : 'Coba lagi.'), false);
      } finally {
        isSaving = false;
        btnSave.disabled = false;
        btnSave.textContent = 'Simpan Password';
      }
    });

    card.append(head, form);
    modal.appendChild(card);
    document.body.appendChild(modal);
    return modal;
  }

  function openDesktopPasswordModal() {
    if (!MQ.matches) return;
    const modal = ensurePassModal();
    modal.classList.add('open');
    const first = modal.querySelector('input');
    if (first) first.focus();
  }

  async function doLogout(btn) {
    if (!btn || btn.disabled) return;
    if (!confirm('Keluar dari akun Admin?')) return;
    const labelSpan = btn.querySelector('.ub-ds-label');
    btn.disabled = true;
    if (labelSpan) labelSpan.textContent = 'Keluar...';
    try {
      const client = getAuthClient();
      if (!client || !client.auth || typeof client.auth.signOut !== 'function') {
        throw new Error('Koneksi sesi belum siap.');
      }
      const { error } = await client.auth.signOut();
      if (error) throw error;
      if (typeof _adminCache !== 'undefined') {
        _adminCache = null;
        _adminCacheAt = 0;
      }
      window.location.replace('index.html');
    } catch (err) {
      btn.disabled = false;
      if (labelSpan) labelSpan.textContent = 'Logout';
      alert('Gagal logout: ' + (err && err.message ? err.message : 'Coba lagi.'));
    }
  }

  function ensureTopbar(page) {
    if (page === 'dashboard') return;
    let topbar = document.getElementById('ub-desktop-topbar');
    if (topbar) return;
    const meta = {
      hutang: { title: 'Catatan Hutang', sub: 'Catat dan kelola hutang pelanggan' },
      terjual: { title: 'Catatan Penjualan', sub: 'Catat barang terjual dan pantau omzet' }
    }[page];
    if (!meta) return;

    topbar = document.createElement('div');
    topbar.id = 'ub-desktop-topbar';
    topbar.setAttribute('role', 'banner');

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'ub-ds-topbar-title';
    title.textContent = meta.title;
    const sub = document.createElement('div');
    sub.className = 'ub-ds-topbar-sub';
    sub.textContent = meta.sub;
    left.append(title, sub);

    const badge = document.createElement('span');
    badge.className = 'ub-ds-topbar-badge';
    badge.textContent = 'Admin UD. BILAL';

    topbar.append(left, badge);

    const aside = document.getElementById('ub-desktop-sidebar');
    if (aside && aside.parentNode) {
      aside.insertAdjacentElement('afterend', topbar);
    } else {
      document.body.insertBefore(topbar, document.body.firstChild);
    }
  }

  function buildSidebar(page) {
    injectStyle();
    document.body.classList.add('ub-desktop-shell-active');
    if (document.getElementById('ub-desktop-sidebar')) return;

    const aside = document.createElement('aside');
    aside.id = 'ub-desktop-sidebar';
    aside.setAttribute('aria-label', 'Navigasi Desktop');

    const brand = document.createElement('div');
    brand.className = 'ub-ds-brand';
    const logo = document.createElement('div');
    logo.className = 'ub-ds-logo';
    logo.textContent = 'UB';
    const info = document.createElement('div');
    const titleRow = document.createElement('div');
    titleRow.className = 'ub-ds-title-row';
    const title = document.createElement('span');
    title.className = 'ub-ds-title';
    title.textContent = 'UD. BILAL';
    const badge = document.createElement('span');
    badge.className = 'ub-ds-badge';
    badge.textContent = 'ADMIN';
    titleRow.append(title, badge);
    const sub = document.createElement('p');
    sub.className = 'ub-ds-sub';
    sub.textContent = 'Halo Admin';
    info.append(titleRow, sub);
    brand.append(logo, info);

    const nav = document.createElement('nav');
    nav.className = 'ub-ds-nav';
    const links = [
      { key: 'dashboard', href: 'dashboard.html', label: 'Beranda', icon: ICONS.dashboard },
      { key: 'terjual', href: 'terjual.html', label: 'Penjualan', icon: ICONS.terjual },
      { key: 'hutang', href: 'hutang.html', label: 'Hutang', icon: ICONS.hutang },
      { key: 'katalog', href: 'index.html', label: 'Lihat Katalog', icon: ICONS.katalog, external: true }
    ];

    for (const item of links) {
      const a = document.createElement('a');
      a.href = item.href;
      a.className = 'ub-ds-link' + (item.key === page ? ' active' : '');
      if (item.external) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      const txt = document.createElement('span');
      txt.textContent = item.label;
      a.append(createIcon(item.icon), txt);
      nav.appendChild(a);
    }

    const foot = document.createElement('div');
    foot.className = 'ub-ds-foot';

    const btnPass = document.createElement('button');
    btnPass.type = 'button';
    btnPass.className = 'ub-ds-btn ub-ds-btn-pass';
    const passLbl = document.createElement('span');
    passLbl.textContent = 'Ubah Password';
    btnPass.append(createIcon(ICONS.pass), passLbl);
    btnPass.addEventListener('click', openDesktopPasswordModal);

    const btnLogout = document.createElement('button');
    btnLogout.type = 'button';
    btnLogout.className = 'ub-ds-btn ub-ds-logout';
    const outLbl = document.createElement('span');
    outLbl.className = 'ub-ds-label';
    outLbl.textContent = 'Logout';
    btnLogout.append(createIcon(ICONS.logout), outLbl);
    btnLogout.addEventListener('click', () => doLogout(btnLogout));

    foot.append(btnPass, btnLogout);
    aside.append(brand, nav, foot);
    document.body.insertBefore(aside, document.body.firstChild);
  }

  function enhanceDashboardSidebar() {
    injectStyle();
    const nav = document.querySelector('#app-view aside nav');
    const foot = document.querySelector('#app-view aside > div.border-t');
    if (nav && !nav.querySelector('[data-ub-katalog]')) {
      const katalog = document.createElement('a');
      katalog.href = 'index.html';
      katalog.target = '_blank';
      katalog.rel = 'noopener noreferrer';
      katalog.dataset.ubKatalog = '1';
      katalog.className = 'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-gray-600 hover:bg-gray-50';
      const txt = document.createElement('span');
      txt.textContent = 'Lihat Katalog';
      katalog.append(createIcon(ICONS.katalog), txt);
      nav.appendChild(katalog);
    }

    if (foot) {
      foot.classList.add('space-y-1');
      if (!foot.querySelector('#btn-pass-desktop')) {
        const btnPass = document.createElement('button');
        btnPass.id = 'btn-pass-desktop';
        btnPass.type = 'button';
        btnPass.className = 'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50';
        const txt = document.createElement('span');
        txt.textContent = 'Ubah Password';
        btnPass.append(createIcon(ICONS.pass), txt);
        btnPass.addEventListener('click', openDesktopPasswordModal);
        foot.insertBefore(btnPass, foot.firstChild);
      }
    }
  }

  function sync() {
    const page = currentPage();
    if (page === 'dashboard') {
      enhanceDashboardSidebar();
      return;
    }
    if (MQ.matches) {
      buildSidebar(page);
    ensureTopbar(page);
      } else {
      document.body.classList.remove('ub-desktop-shell-active');
      const modal = document.getElementById('ub-desktop-pass-modal');
      if (modal) modal.classList.remove('open');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sync);
  } else {
    sync();
  }
  window.addEventListener('pageshow', sync);
  if (MQ.addEventListener) MQ.addEventListener('change', sync);
  else if (MQ.addListener) MQ.addListener(sync);
})();
