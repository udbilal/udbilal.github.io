'use strict';
(() => {
  const MQ = window.matchMedia('(min-width: 768px)');
  const STYLE_ID = 'ub-desktop-shell-style';

  function currentPage() {
    const p = (window.location.pathname || '').toLowerCase();
    if (p.endsWith('/hutang.html') || p === 'hutang.html') return 'hutang';
    if (p.endsWith('/terjual.html') || p === 'terjual.html') return 'terjual';
    return 'dashboard';
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      @media (min-width: 768px) {
        .note-header,
        body.ub-desktop-shell-active .wrap > header:first-of-type,
        body.ub-desktop-shell-active main > header:first-of-type,
        body.ub-desktop-shell-active .sales-header,
        body.ub-desktop-shell-active .top-header { display: none !important; }

        body.ub-desktop-shell-active {
          margin: 0 !important;
          padding: 0 0 0 240px !important;
          display: block !important;
          min-height: 100vh;
          background: #f3f5f4;
          overflow-x: hidden;
        }

        #ub-desktop-sidebar {
          position: fixed;
          top: 0;
          left: 0;
          bottom: 0;
          width: 240px;
          background: #ffffff;
          border-right: 1px solid #e5e7eb;
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          z-index: 40;
          box-sizing: border-box;
        }

        .ub-ds-brand {
          padding: 18px 16px;
          border-bottom: 1px solid #f3f4f6;
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }

        .ub-ds-logo {
          width: 38px; height: 38px; border-radius: 12px; flex-shrink: 0;
          background: linear-gradient(135deg, #047857, #059669);
          color: #fff; font-weight: 700; font-size: 14px;
          display: flex; align-items: center; justify-content: center;
        }

        .ub-ds-nav {
          padding: 10px 10px 0;
          display: flex;
          flex-direction: column;
          gap: 4px;
          flex: 0 0 auto;
        }

        .ub-ds-link, .ub-ds-btn {
          display: flex; align-items: center; gap: 10px;
          padding: 10px 12px; border-radius: 10px;
          font-size: 13px; font-weight: 500; color: #374151;
          text-decoration: none; background: transparent; border: 0;
          cursor: pointer; width: 100%; text-align: left; box-sizing: border-box;
        }

        .ub-ds-link:hover, .ub-ds-btn:hover { background: #f3f4f6; color: #111827; }
        .ub-ds-link.active { background: #ecfdf5; color: #047857; font-weight: 600; }

        .ub-ds-foot {
          margin-top: 6px;
          padding: 8px 10px 12px;
          border-top: 1px solid #f3f4f6;
          display: flex;
          flex-direction: column;
          gap: 4px;
          flex: 0 0 auto;
        }

        .ub-ds-logout { color: #dc2626; }
        .ub-ds-logout:hover { background: #fef2f2; color: #b91c1c; }

        body.ub-desktop-shell-active > .wrap,
        body.ub-desktop-shell-active > main,
        body.ub-desktop-shell-active > .page-wrap {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: 1040px;
          margin: 24px auto !important;
          padding: 0 24px 56px !important;
          box-sizing: border-box;
        }

        body.ub-desktop-shell-active .wrap > *,
        body.ub-desktop-shell-active main > * {
          position: relative;
          z-index: auto;
          margin-bottom: 16px;
        }

        #ub-desktop-pass-modal {
          position: fixed; inset: 0; z-index: 60;
          background: rgba(0,0,0,.45);
          display: none; align-items: center; justify-content: center; padding: 16px;
        }

        #ub-desktop-pass-modal.open { display: flex; }

        .ub-dp-card {
          width: 100%; max-width: 400px; background: #fff;
          border-radius: 16px; border: 1px solid #e5e7eb;
          box-shadow: 0 20px 25px -5px rgba(0,0,0,.15); overflow: hidden;
        }

        .ub-dp-head {
          display: flex; align-items: center; justify-content: space-between;
          padding: 14px 18px; border-bottom: 1px solid #f3f4f6; font-weight: 700; color: #111827;
        }

        .ub-dp-body { padding: 16px 18px; }
      }
      @media (max-width: 767px) {
        #ub-desktop-sidebar, #ub-desktop-pass-modal { display: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function getAuthClient() {
    if (typeof db !== 'undefined' && db && db.auth) return db;
    if (typeof supabaseClient !== 'undefined' && supabaseClient && supabaseClient.auth) return supabaseClient;
    return null;
  }

  function openDesktopPasswordModal() {
    let modal = document.getElementById('ub-desktop-pass-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ub-desktop-pass-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-label', 'Ubah Password');

      const card = document.createElement('div');
      card.className = 'ub-dp-card';

      const head = document.createElement('div');
      head.className = 'ub-dp-head';
      const title = document.createElement('span');
      title.textContent = 'Ubah Password Admin';
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '\u00d7';
      closeBtn.style.cssText = 'border:0;background:transparent;font-size:20px;color:#6b7280;cursor:pointer;';
      closeBtn.addEventListener('click', () => modal.classList.remove('open'));
      head.append(title, closeBtn);

      const body = document.createElement('div');
      body.className = 'ub-dp-body';

      const existingExtra = document.querySelector('.ub-akun-extra');
      if (existingExtra) {
        const clone = existingExtra.cloneNode(true);
        const link = clone.querySelector('a');
        if (link) link.remove();
        const toggle = clone.querySelector('button.ub-akun-item');
        const box = clone.querySelector('form.ub-akun-pass-box');
        if (toggle) toggle.remove();
        if (box) {
          box.classList.add('open');
          box.addEventListener('submit', async (e) => {
            e.preventDefault();
            const inputs = box.querySelectorAll('input[type="password"], input[type="text"]');
            const p1 = inputs[0] ? inputs[0].value : '';
            const p2 = inputs[1] ? inputs[1].value : '';
            const msg = box.querySelector('.ub-akun-pass-msg');
            const btnSave = box.querySelector('.ub-akun-btn-save');
            const showMsg = (t, ok) => {
              if (!msg) return;
              msg.textContent = t;
              msg.className = 'ub-akun-pass-msg ' + (ok ? 'ok' : 'err');
            };
            if (p1.length < 6) return showMsg('Password minimal 6 karakter.', false);
            if (p1 !== p2) return showMsg('Ulangi password tidak sama.', false);
            const client = getAuthClient();
            if (!client) return showMsg('Koneksi akun belum siap.', false);
            if (btnSave) { btnSave.disabled = true; btnSave.textContent = 'Menyimpan...'; }
            try {
              const { error } = await client.auth.updateUser({ password: p1 });
              if (error) throw error;
              inputs.forEach((i) => { i.value = ''; i.type = 'password'; });
              showMsg('Password berhasil diubah!', true);
            } catch (err) {
              showMsg('Gagal: ' + (err && err.message ? err.message : 'Coba lagi.'), false);
            } finally {
              if (btnSave) { btnSave.disabled = false; btnSave.textContent = 'Simpan Password'; }
            }
          });
          // Pasang toggle mata pada clone
          const eyes = box.querySelectorAll('.ub-akun-eye');
          eyes.forEach((eye, idx) => {
            const inp = box.querySelectorAll('input')[idx];
            if (!inp) return;
            eye.addEventListener('click', () => {
              const show = inp.type === 'password';
              inp.type = show ? 'text' : 'password';
            });
          });
        }
        body.appendChild(clone);
      } else {
        const note = document.createElement('p');
        note.textContent = 'Buka menu Akun Saya di mode HP untuk mengubah password.';
        note.style.cssText = 'font-size:13px;color:#4b5563;margin:0;';
        body.appendChild(note);
      }

      card.append(head, body);
      modal.appendChild(card);
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
      document.body.appendChild(modal);
    }
    modal.classList.add('open');
  }

  async function doLogout() {
    if (!confirm('Keluar dari akun Admin?')) return;
    const client = getAuthClient();
    try {
      if (client && client.auth && typeof client.auth.signOut === 'function') {
        await client.auth.signOut();
      }
    } catch (_) {}
    window.location.replace('index.html');
  }

  function buildSidebar(page) {
    if (page === 'dashboard' || document.getElementById('ub-desktop-sidebar')) return;
    injectStyle();
    document.body.classList.add('ub-desktop-shell-active');

    const aside = document.createElement('aside');
    aside.id = 'ub-desktop-sidebar';
    aside.setAttribute('aria-label', 'Navigasi Desktop');

    const brand = document.createElement('div');
    brand.className = 'ub-ds-brand';
    const logo = document.createElement('div');
    logo.className = 'ub-ds-logo';
    logo.textContent = 'UB';
    const info = document.createElement('div');
    const nameRow = document.createElement('div');
    nameRow.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const bName = document.createElement('span');
    bName.textContent = 'UD. BILAL';
    bName.style.cssText = 'font-weight:700;color:#065f46;';
    const badge = document.createElement('span');
    badge.textContent = 'ADMIN';
    badge.style.cssText = 'font-size:10px;font-weight:700;background:#fcd34d;color:#451a03;padding:2px 6px;border-radius:4px;';
    nameRow.append(bName, badge);
    const sub = document.createElement('div');
    sub.textContent = 'Halo Admin';
    sub.style.cssText = 'font-size:12px;color:#6b7280;';
    info.append(nameRow, sub);
    brand.append(logo, info);

    const nav = document.createElement('nav');
    nav.className = 'ub-ds-nav';
    const links = [
      { key: 'dashboard', href: 'dashboard.html', label: 'Beranda / Barang' },
      { key: 'hutang', href: 'hutang.html', label: 'Catatan Hutang' },
      { key: 'terjual', href: 'terjual.html', label: 'Catatan Penjualan' },
      { key: 'katalog', href: 'index.html', label: 'Lihat Katalog \u2197', external: true }
    ];
    for (const item of links) {
      const a = document.createElement('a');
      a.href = item.href;
      a.className = 'ub-ds-link' + (item.key === page ? ' active' : '');
      a.textContent = item.label;
      if (item.external) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      nav.appendChild(a);
    }

    const foot = document.createElement('div');
    foot.className = 'ub-ds-foot';
    const btnPass = document.createElement('button');
    btnPass.type = 'button';
    btnPass.className = 'ub-ds-btn';
    btnPass.textContent = 'Ubah Password';
    btnPass.addEventListener('click', openDesktopPasswordModal);

    const btnLogout = document.createElement('button');
    btnLogout.type = 'button';
    btnLogout.className = 'ub-ds-btn ub-ds-logout';
    btnLogout.textContent = 'Logout';
    btnLogout.addEventListener('click', doLogout);

    foot.append(btnPass, btnLogout);
    aside.append(brand, nav, foot);
    document.body.insertBefore(aside, document.body.firstChild);
  }

  function enhanceDashboardSidebar() {
    const aside = document.querySelector('#app-view aside nav');
    const foot = document.querySelector('#app-view aside > div.border-t');
    if (!aside || aside.dataset.ubEnhanced) return;
    aside.dataset.ubEnhanced = '1';

    const katalog = document.createElement('a');
    katalog.href = 'index.html';
    katalog.target = '_blank';
    katalog.rel = 'noopener noreferrer';
    katalog.className = 'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-gray-600 hover:bg-gray-50';
    katalog.textContent = 'Lihat Katalog \u2197';
    aside.appendChild(katalog);

    if (foot && !foot.querySelector('#btn-pass-desktop')) {
      const btnPass = document.createElement('button');
      btnPass.id = 'btn-pass-desktop';
      btnPass.type = 'button';
      btnPass.className = 'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 mb-1';
      btnPass.textContent = 'Ubah Password';
      btnPass.addEventListener('click', openDesktopPasswordModal);
      foot.insertBefore(btnPass, foot.firstChild);
    }
  }

  function init() {
    const page = currentPage();
    if (!MQ.matches) return;
    if (page === 'dashboard') enhanceDashboardSidebar();
    else buildSidebar(page);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  if (MQ.addEventListener) MQ.addEventListener('change', init);
})();
