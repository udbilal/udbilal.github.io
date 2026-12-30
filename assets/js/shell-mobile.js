'use strict';
(() => {
  const U = window.UBUtils;
  const page = document.getElementById('ub-saya-modal-hutang')
    ? 'hutang'
    : (document.getElementById('ub-saya-modal-terjual') ? 'terjual' : '');

  const mqMobile = window.matchMedia('(max-width: 767px)');

  async function lakukanLogout(btn) {
    if (!btn || btn.disabled) return;
    if (!confirm('Keluar dari akun Admin?')) return;
    btn.disabled = true;
    btn.textContent = 'Keluar...';
    try {
      if (typeof db === 'undefined' || !db || !db.auth || typeof db.auth.signOut !== 'function') {
        throw new Error('Koneksi sesi belum siap.');
      }
      const { error } = await db.auth.signOut();
      if (error) throw error;
      if (typeof _adminCache !== 'undefined') {
        _adminCache = null;
        _adminCacheAt = 0;
      }
      window.location.replace('index.html');
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Logout';
      alert('Gagal logout: ' + (err && err.message ? err.message : 'Coba lagi.'));
    }
  }

  const btnLogoutHdr = document.getElementById('btn-logout-mobile-ub');
  if (btnLogoutHdr) {
    btnLogoutHdr.addEventListener('click', () => lakukanLogout(btnLogoutHdr));
  }

  if (!page) return;

  const hdr = document.getElementById('ub-mobile-header');
  const hdrRow = hdr ? hdr.querySelector('.ub-mh-row') : null;
  const pillId = 'ub-' + page + '-date-pill';
  let pill = document.getElementById(pillId);
  if (hdrRow && !pill) {
    pill = document.createElement('div');
    pill.id = pillId;
    pill.setAttribute('aria-label', 'Tanggal hari ini');
    hdrRow.appendChild(pill);
  }

  const sayaModal = document.getElementById('ub-saya-modal-' + page);
  const btnSaya = document.getElementById('ub-btn-tab-saya');
  const btnClose = document.getElementById('ub-close-saya-' + page);
  const btnLogoutSaya = document.getElementById('ub-logout-saya-' + page);
  const elTgl = document.getElementById('ub-saya-tgl-' + page);
  const elEmail = document.getElementById('ub-saya-email-' + page);

  function formatTanggalHeader() {
    if (U && typeof U.formatTanggalPanjangWib === 'function') {
      return U.formatTanggalPanjangWib();
    }
    const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
    return `${Number(get('day'))} ${bulan[Number(get('month')) - 1] || get('month')} ${get('year')}`;
  }

  function refreshDate() {
    const teks = formatTanggalHeader();
    if (pill && pill.textContent !== teks) pill.textContent = teks;
    if (elTgl && elTgl.textContent !== teks) elTgl.textContent = teks;
  }

  let emailTicket = 0;
  async function loadEmail() {
    if (!elEmail) return;
    const ticket = ++emailTicket;
    try {
      if (typeof db !== 'undefined' && db && db.auth && typeof db.auth.getSession === 'function') {
        const { data } = await db.auth.getSession();
        if (ticket !== emailTicket) return;
        const email = data && data.session && data.session.user ? data.session.user.email : '';
        if (email) {
          if (elEmail.textContent !== email) elEmail.textContent = email;
          return;
        }
      }
    } catch (_) {}
    if (ticket === emailTicket) elEmail.textContent = 'Admin UD. BILAL';
  }

  function openSaya() {
    if (!sayaModal || !mqMobile.matches) return;
    refreshDate();
    loadEmail();
    sayaModal.classList.add('ub-open');
    document.body.classList.add('ub-modal-locked');
  }

  function closeSaya() {
    if (!sayaModal || !sayaModal.classList.contains('ub-open')) return;
    sayaModal.classList.remove('ub-open');
    if (!document.querySelector('.ub-modal-open')) {
      document.body.classList.remove('ub-modal-locked');
    }
  }

  refreshDate();
  setInterval(refreshDate, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshDate();
  });

  if (btnSaya) btnSaya.addEventListener('click', openSaya);
  if (btnClose) btnClose.addEventListener('click', closeSaya);
  if (sayaModal) {
    sayaModal.addEventListener('click', (e) => {
      if (e.target === sayaModal) closeSaya();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSaya();
  });

  const onMqChange = () => {
    if (!mqMobile.matches) closeSaya();
  };
  if (mqMobile.addEventListener) mqMobile.addEventListener('change', onMqChange);
  else if (mqMobile.addListener) mqMobile.addListener(onMqChange);

  if (btnLogoutSaya) {
    btnLogoutSaya.addEventListener('click', () => lakukanLogout(btnLogoutSaya));
  }
})();
