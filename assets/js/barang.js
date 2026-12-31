(() => {
  const cfg = window.UB_CONFIG;
  const supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  const PAGE_SIZE = 20;
  const DESKTOP_MQ = window.matchMedia('(min-width: 768px)');
  let currentPage = 1;
  let daftarBarang = [];
  let filteredList = [];
  let renderedCount = 0;
  let isLoadingBatch = false;
  let batchTimer = null;
  let renderVersion = 0;
  let editId = null;
  let searchQuery = '';

  const loginView = document.getElementById('login-view');
  const appView = document.getElementById('app-view');
  const loginForm = document.getElementById('login-form');
  const loginEmail = document.getElementById('login-email');
  const loginPassword = document.getElementById('login-password');
  const loginError = document.getElementById('login-error');
  const btnLogin = document.getElementById('btn-login');

  const btnLogoutDesktop = document.getElementById('btn-logout-desktop');
  const btnLogoutMobile = document.getElementById('btn-logout-mobile');

  // Tombol pemicu pop-up Tambah Barang
  const btnOpenAdd = document.getElementById('btn-open-add');
  const fabTambah = document.getElementById('fab-tambah');

  // Modal Pop-up Tambah Barang
  const addModal = document.getElementById('add-modal');
  const formBarang = document.getElementById('form-barang');
  const inputNama = document.getElementById('input-nama');
  const inputModal = document.getElementById('input-modal');
  const inputJual = document.getElementById('input-jual');
  const btnSubmitBarang = document.getElementById('btn-submit-barang');
  const btnCloseAdd = document.getElementById('btn-close-add');
  const btnCancelAdd = document.getElementById('btn-cancel-add');

  // Modal Pop-up Edit Barang
  const editModal = document.getElementById('edit-modal');
  const formEdit = document.getElementById('form-edit');
  const editNama = document.getElementById('edit-nama');
  const editModalInput = document.getElementById('edit-modal-input');
  const editJual = document.getElementById('edit-jual');
  const btnSaveEdit = document.getElementById('btn-save-edit');
  const btnCloseEdit = document.getElementById('btn-close-edit');
  const btnCancelEdit = document.getElementById('btn-cancel-edit');

  const searchDesktop = document.getElementById('search-desktop');
  const searchMobile = document.getElementById('search-mobile');
  const clearSearchMobile = document.getElementById('clear-search-mobile');

  const tbodyDesktop = document.getElementById('tbody-desktop');
  const listMobile = document.getElementById('list-mobile');
  const totalCountBadge = document.getElementById('total-count');
  const toastEl = document.getElementById('toast');

  const sentinel = document.createElement('div');
  sentinel.id = 'scroll-sentinel';
  sentinel.className = 'py-4 min-h-[48px] flex items-center justify-center text-center text-xs text-gray-500';
  listMobile.parentNode.insertBefore(sentinel, listMobile.nextSibling);

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRp(num) {
    const n = Number(num) || 0;
    return 'Rp ' + n.toLocaleString('id-ID');
  }

  let toastTimer;
  function showToast(msg, type = 'success') {
    toastEl.textContent = msg;
    toastEl.className = `fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full text-sm font-medium text-white shadow-lg transition-all ${
      type === 'error' ? 'bg-red-600' : 'bg-emerald-700'
    }`;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
  }

  function openAddModal() {
    formBarang.reset();
    addModal.classList.remove('hidden');
    setTimeout(() => inputNama.focus(), 50);
  }

  function closeAddModal() {
    addModal.classList.add('hidden');
    formBarang.reset();
  }

  if (btnOpenAdd) btnOpenAdd.addEventListener('click', openAddModal);
  if (fabTambah) fabTambah.addEventListener('click', openAddModal);
  btnCloseAdd.addEventListener('click', closeAddModal);
  btnCancelAdd.addEventListener('click', closeAddModal);
  addModal.addEventListener('click', (e) => {
    if (e.target === addModal) closeAddModal();
  });

  function openEditModal(item) {
    editId = item.id;
    editNama.value = item.nama;
    editModalInput.value = item.modal;
    editJual.value = item.jual;
    editModal.classList.remove('hidden');
    setTimeout(() => editNama.focus(), 50);
  }

  function closeEditModal() {
    editId = null;
    editModal.classList.add('hidden');
    formEdit.reset();
  }

  btnCloseEdit.addEventListener('click', closeEditModal);
  btnCancelEdit.addEventListener('click', closeEditModal);
  editModal.addEventListener('click', (e) => {
    if (e.target === editModal) closeEditModal();
  });

  async function cekSesi() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) {
      loginView.classList.add('hidden');
      appView.classList.remove('hidden');
      await muatBarang();
    } else {
      window.location.replace('index.html');
    }
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    btnLogin.disabled = true;
    btnLogin.textContent = 'Memeriksa...';

    const { error } = await supabaseClient.auth.signInWithPassword({
      email: loginEmail.value.trim(),
      password: loginPassword.value
    });

    btnLogin.disabled = false;
    btnLogin.textContent = 'Masuk';

    if (error) {
      loginError.textContent = 'Email atau password salah.';
      loginError.classList.remove('hidden');
      return;
    }
    loginForm.reset();
    showToast('Login berhasil!');
    cekSesi();
  });

  async function doLogout() {
    await supabaseClient.auth.signOut();
    daftarBarang = [];
    renderBarang();
    window.location.replace('index.html');
  }
  if (btnLogoutDesktop) btnLogoutDesktop.addEventListener('click', doLogout);
  if (btnLogoutMobile) btnLogoutMobile.addEventListener('click', doLogout);

  function formatTglUpdate(val) {
    if (!val) return '-';
    const s = String(val).trim().slice(0, 10);
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '-';
  }

  async function muatBarang() {
    const [resPub, resPriv] = await Promise.all([
      supabaseClient.from('barang_public').select('id, nama, jual, tanggal_update').order('nama', { ascending: true }),
      supabaseClient.from('barang_private').select('id, modal')
    ]);

    if (resPub.error) {
      showToast('Gagal memuat barang_public.', 'error');
      return;
    }

    const modalMap = new Map();
    if (!resPriv.error && Array.isArray(resPriv.data)) {
      resPriv.data.forEach((p) => modalMap.set(String(p.id), Number(p.modal) || 0));
    }

    daftarBarang = (resPub.data || []).map((item) => ({
      id: String(item.id),
      nama: item.nama || '',
      jual: Number(item.jual) || 0,
      modal: modalMap.has(String(item.id)) ? modalMap.get(String(item.id)) : 0,
      tanggal_update: item.tanggal_update ? String(item.tanggal_update).slice(0, 10) : ''
    }));

    renderBarang();
  }

  function setSentinelStatus(state, text) {
    if (!sentinel) return;
    sentinel.replaceChildren();
    if (state === 'loading') {
      const spinner = document.createElement('span');
      spinner.className = 'inline-block w-6 h-6 rounded-full border-gray-200 border-t-emerald-600 animate-spin';
      spinner.style.borderWidth = '3px';
      spinner.style.borderStyle = 'solid';
      spinner.setAttribute('role', 'status');
      spinner.setAttribute('aria-label', 'Memuat barang lainnya');
      sentinel.appendChild(spinner);
    } else if (text) {
      sentinel.textContent = text;
    }
  }

  function appendBatchItems() {
    const desktopLimit = DESKTOP_MQ.matches ? Math.min(filteredList.length, currentPage * PAGE_SIZE) : filteredList.length;
    const batch = filteredList.slice(renderedCount, Math.min(renderedCount + PAGE_SIZE, desktopLimit));
    const fragDesktop = document.createDocumentFragment();
    const fragMobile = document.createDocumentFragment();
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const buatBarisMeta = (label, value, extraClass) => {
      const row = document.createElement('div');
      row.className = 'flex items-center ' + extraClass;
      const lbl = document.createElement('span');
      lbl.className = 'w-[76px] shrink-0';
      lbl.textContent = label;
      const val = document.createElement('span');
      val.className = 'tabular-nums';
      val.textContent = ': ' + value;
      row.append(lbl, val);
      return row;
    };

    batch.forEach((item) => {
      const untung = item.jual - item.modal;
      const tglText = formatTglUpdate(item.tanggal_update);

      const tr = document.createElement('tr');
      tr.className = 'hover:bg-emerald-50/40 transition-colors border-b border-gray-100 last:border-0';

      const tdNama = document.createElement('td');
      tdNama.className = 'px-5 py-3.5 font-medium text-gray-800';
      const divNamaDesk = document.createElement('div');
      divNamaDesk.textContent = item.nama;
      const divTglDesk = document.createElement('div');
      divTglDesk.className = 'text-xs font-normal text-gray-500 mt-0.5 tabular-nums';
      divTglDesk.textContent = 'Update: ' + tglText;
      tdNama.append(divNamaDesk, divTglDesk);

      const tdModal = document.createElement('td');
      tdModal.className = 'px-5 py-3.5 text-gray-600 tabular-nums';
      tdModal.textContent = formatRp(item.modal);

      const tdJual = document.createElement('td');
      tdJual.className = 'px-5 py-3.5 font-semibold text-emerald-700 tabular-nums';
      tdJual.textContent = formatRp(item.jual);

      const tdUntung = document.createElement('td');
      tdUntung.className = 'px-5 py-3.5 font-medium tabular-nums ' + (untung >= 0 ? 'text-emerald-600' : 'text-red-600');
      tdUntung.textContent = formatRp(untung);

      const tdAksi = document.createElement('td');
      tdAksi.className = 'px-5 py-3.5 text-right whitespace-nowrap space-x-1.5';
      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.dataset.action = 'edit';
      btnEdit.dataset.id = item.id;
      btnEdit.className = 'px-2.5 py-1.5 text-xs font-medium rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100';
      btnEdit.textContent = 'Edit';
      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.dataset.action = 'delete';
      btnDel.dataset.id = item.id;
      btnDel.className = 'px-2.5 py-1.5 text-xs font-medium rounded-lg bg-red-50 text-red-600 hover:bg-red-100';
      btnDel.textContent = 'Hapus';
      tdAksi.append(btnEdit, btnDel);

      tr.append(tdNama, tdModal, tdJual, tdUntung, tdAksi);
      fragDesktop.appendChild(tr);

      const card = document.createElement('div');
      card.className = 'bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-start justify-between gap-3 shadow-sm';

      const infoWrap = document.createElement('div');
      infoWrap.className = 'min-w-0 flex-1';

      const namaMob = document.createElement('div');
      namaMob.className = 'font-semibold text-gray-800 text-[15px] leading-snug truncate';
      namaMob.textContent = item.nama;

      const metaWrap = document.createElement('div');
      metaWrap.className = 'mt-1.5 space-y-0.5 text-[13px] leading-snug';
      metaWrap.append(
        buatBarisMeta('Modal', formatRp(item.modal), 'text-gray-500'),
        buatBarisMeta('Harga jual', formatRp(item.jual), 'text-emerald-700 font-semibold'),
        buatBarisMeta('Laba', formatRp(untung), untung >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium'),
        buatBarisMeta('Update', tglText, 'text-gray-500')
      );

      infoWrap.append(namaMob, metaWrap);

      const menuWrap = document.createElement('div');
      menuWrap.className = 'shrink-0';
      const btnMenu = document.createElement('button');
      btnMenu.type = 'button';
      btnMenu.dataset.ubMenu = '1';
      btnMenu.dataset.id = item.id;
      btnMenu.setAttribute('aria-label', 'Menu aksi');
      btnMenu.setAttribute('aria-haspopup', 'menu');
      btnMenu.setAttribute('aria-expanded', 'false');
      btnMenu.className = 'p-2 -mr-1.5 -mt-1 rounded-lg text-gray-500 hover:bg-gray-100 active:bg-gray-200 transition';

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'w-5 h-5');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('viewBox', '0 0 24 24');
      for (const cy of ['5', '12', '19']) {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', '12');
        c.setAttribute('cy', cy);
        c.setAttribute('r', '1.8');
        svg.appendChild(c);
      }
      btnMenu.appendChild(svg);
      menuWrap.appendChild(btnMenu);

      card.append(infoWrap, menuWrap);
      fragMobile.appendChild(card);
    });

    tbodyDesktop.appendChild(fragDesktop);
    listMobile.appendChild(fragMobile);
    renderedCount += batch.length;

    if (renderedCount >= filteredList.length) {
      setSentinelStatus('done', filteredList.length > PAGE_SIZE ? 'Semua barang sudah ditampilkan.' : '');
    } else {
      setSentinelStatus('idle', '');
    }
  }

  function appendNextBatch(immediate = false) {
    if (DESKTOP_MQ.matches) return;
    if (isLoadingBatch) return;
    if (renderedCount >= filteredList.length) {
      setSentinelStatus('done', filteredList.length > PAGE_SIZE ? 'Semua barang sudah ditampilkan.' : '');
      return;
    }

    if (immediate) {
      appendBatchItems();
      return;
    }

    const ticket = renderVersion;
    isLoadingBatch = true;
    setSentinelStatus('loading', '');

    if (batchTimer) clearTimeout(batchTimer);
    batchTimer = setTimeout(() => {
      batchTimer = null;
      if (ticket !== renderVersion) return;
      appendBatchItems();
      isLoadingBatch = false;
      if (renderedCount < filteredList.length) {
        observer.unobserve(sentinel);
        observer.observe(sentinel);
      }
    }, 320);
  }

  function renderPaginationBar(totalItems, totalPages) {
    let bar = document.getElementById('ub-desktop-pagination');
    if (!DESKTOP_MQ.matches || totalItems <= PAGE_SIZE) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ub-desktop-pagination';
      bar.className = 'hidden md:flex items-center justify-between gap-3 px-5 py-3.5 bg-gray-50/70 border-t border-gray-200 text-sm';
      const tableWrap = tbodyDesktop ? tbodyDesktop.closest('div') : null;
      if (tableWrap) {
        tableWrap.appendChild(bar);
      } else {
        const anchor = sentinel && sentinel.parentNode ? sentinel : (tbodyDesktop ? tbodyDesktop.closest('table') : null);
        if (anchor && anchor.parentNode) {
          anchor.parentNode.insertBefore(bar, anchor.nextSibling);
        }
      }
    }

    const startItem = (currentPage - 1) * PAGE_SIZE + 1;
    const endItem = Math.min(currentPage * PAGE_SIZE, totalItems);

    bar.replaceChildren();

    const info = document.createElement('div');
    info.className = 'text-gray-500 text-xs font-medium tabular-nums';
    info.textContent = `Menampilkan ${startItem}–${endItem} dari ${totalItems} barang`;

    const controls = document.createElement('div');
    controls.className = 'flex items-center gap-2';

    const btnPrev = document.createElement('button');
    btnPrev.type = 'button';
    btnPrev.textContent = 'Sebelumnya';
    btnPrev.disabled = currentPage <= 1;
    btnPrev.className = 'px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed';
    btnPrev.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        renderBarang(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    const pageInfo = document.createElement('span');
    pageInfo.className = 'px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 rounded-lg tabular-nums';
    pageInfo.textContent = `${currentPage} / ${totalPages}`;

    const btnNext = document.createElement('button');
    btnNext.type = 'button';
    btnNext.textContent = 'Selanjutnya';
    btnNext.disabled = currentPage >= totalPages;
    btnNext.className = 'px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed';
    btnNext.addEventListener('click', () => {
      if (currentPage < totalPages) {
        currentPage++;
        renderBarang(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    controls.append(btnPrev, pageInfo, btnNext);
    bar.append(info, controls);
  }

  function renderBarang(resetPage = true) {
    renderVersion++;
    isLoadingBatch = false;
    if (batchTimer) {
      clearTimeout(batchTimer);
      batchTimer = null;
    }

    const q = searchQuery.toLowerCase().trim();
    filteredList = q
      ? daftarBarang.filter((item) => item.nama.toLowerCase().includes(q))
      : daftarBarang;

    totalCountBadge.textContent = filteredList.length;
    tbodyDesktop.innerHTML = '';
    listMobile.innerHTML = '';
    renderedCount = 0;

    if (filteredList.length === 0) {
      tbodyDesktop.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-gray-400">Belum ada data barang.</td></tr>`;
      listMobile.innerHTML = `<div class="bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-400">Belum ada data barang.</div>`;
      setSentinelStatus('done', '');
      renderPaginationBar(0, 1);
      return;
    }

    if (DESKTOP_MQ.matches) {
      const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
      if (resetPage || currentPage > totalPages) currentPage = 1;
      renderedCount = (currentPage - 1) * PAGE_SIZE;
      observer.disconnect();
      if (sentinel) sentinel.style.display = 'none';
      appendBatchItems();
      setSentinelStatus('done', '');
      renderPaginationBar(filteredList.length, totalPages);
    } else {
      renderPaginationBar(0, 1);
      if (sentinel) sentinel.style.display = '';
      appendNextBatch(true);
      observer.unobserve(sentinel);
      observer.observe(sentinel);
    }
  }

  const observer = new IntersectionObserver((entries) => {
    if (DESKTOP_MQ.matches) return;
    if (!DESKTOP_MQ.matches && entries[0].isIntersecting && renderedCount < filteredList.length && !isLoadingBatch) {
      appendNextBatch(false);
    }
  }, { rootMargin: '0px', threshold: 0.1 });
  observer.observe(sentinel);

  let scrollTick = false;
  function checkScrollFallback() {
    scrollTick = false;
    if (isLoadingBatch || renderedCount >= filteredList.length) return;
    const rect = sentinel.getBoundingClientRect();
    if (rect.height === 0) return;
    if (rect.top <= window.innerHeight && rect.bottom >= 0) {
      appendNextBatch(false);
    }
  }
  window.addEventListener('scroll', () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(checkScrollFallback);
  }, { passive: true });
  // ubScrollFallback

  function handleAksiKlik(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const item = daftarBarang.find((x) => x.id === String(id));
    if (!item) return;

    if (action === 'edit') {
      openEditModal(item);
    } else if (action === 'delete') {
      hapusBarang(item);
    }
  }
  tbodyDesktop.addEventListener('click', handleAksiKlik);
  listMobile.addEventListener('click', handleAksiKlik);

  // Menu titik tiga (⋮) khusus kartu barang mode HP
  const mobileItemMenu = document.getElementById('mobile-item-menu');
  const mobileMenuEdit = document.getElementById('mobile-menu-edit');
  const mobileMenuDelete = document.getElementById('mobile-menu-delete');
  let activeMenuBtn = null;

  function closeMobileItemMenu() {
    if (mobileItemMenu) mobileItemMenu.classList.add('hidden');
    if (activeMenuBtn) {
      activeMenuBtn.setAttribute('aria-expanded', 'false');
      activeMenuBtn = null;
    }
  }

  function openMobileItemMenu(btn) {
    if (!mobileItemMenu || !mobileMenuEdit || !mobileMenuDelete) return;
    if (activeMenuBtn === btn && !mobileItemMenu.classList.contains('hidden')) {
      closeMobileItemMenu();
      return;
    }
    closeMobileItemMenu();
    const id = btn.dataset.id || '';
    mobileMenuEdit.dataset.id = id;
    mobileMenuDelete.dataset.id = id;

    mobileItemMenu.style.visibility = 'hidden';
    mobileItemMenu.classList.remove('hidden');
    const r = btn.getBoundingClientRect();
    const menuW = mobileItemMenu.offsetWidth || 144;
    const menuH = mobileItemMenu.offsetHeight || 96;
    const vw = window.innerWidth;
    const safeBottom = window.innerHeight - 72;

    const left = Math.max(8, Math.min(r.right - menuW, vw - menuW - 8));
    let top = r.bottom + 4;
    if (top + menuH > safeBottom && r.top - menuH - 4 >= 8) {
      top = r.top - menuH - 4;
    }
    mobileItemMenu.style.left = left + 'px';
    mobileItemMenu.style.top = Math.max(8, top) + 'px';
    mobileItemMenu.style.visibility = 'visible';

    activeMenuBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
  }

  if (listMobile && mobileItemMenu) {
    listMobile.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-ub-menu]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      openMobileItemMenu(btn);
    }, true);

    mobileItemMenu.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('button[data-action]');
      if (!actionBtn) return;
      const action = actionBtn.dataset.action;
      const id = actionBtn.dataset.id;
      closeMobileItemMenu();
      if ((action === 'edit' || action === 'delete') && id !== undefined && id !== '') {
        handleAksiKlik(e);
      }
    });

    document.addEventListener('click', (e) => {
      if (mobileItemMenu.classList.contains('hidden')) return;
      if (mobileItemMenu.contains(e.target)) return;
      if (e.target.closest && e.target.closest('button[data-ub-menu]')) return;
      closeMobileItemMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMobileItemMenu();
    });
    document.addEventListener('scroll', closeMobileItemMenu, { passive: true, capture: true });
    window.addEventListener('resize', closeMobileItemMenu, { passive: true });
  }

  let isSavingBarang = false;
  let isSavingEdit = false;
  let isDeletingBarang = false;
  let pendingAddBarang = null; // { sig, id }

  const MAX_BARANG_NAMA = 200;
  const MAX_BARANG_HARGA = 9999999999.99;

  function bulat2Barang(n) {
    return Math.round(n * 100) / 100;
  }

  function buatIdBarang() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return 'BRG-' + crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const b = new Uint8Array(16);
      crypto.getRandomValues(b);
      b[6] = (b[6] & 0x0f) | 0x40;
      b[8] = (b[8] & 0x3f) | 0x80;
      const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      return `BRG-${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
    return 'BRG-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  async function refreshDaftarSetelahSimpan(pesanSukses) {
    showToast(pesanSukses);
    try {
      await muatBarang();
    } catch (_) {
      showToast('Data tersimpan, silakan muat ulang daftar.', 'error');
    }
  }

  formBarang.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSavingBarang) return;

    const nama = inputNama.value.trim();
    const rawModal = String(inputModal.value ?? '').trim();
    const rawJual = String(inputJual.value ?? '').trim();
    const modal = Number(rawModal);
    const jual = Number(rawJual);

    if (
      !nama ||
      nama.length > MAX_BARANG_NAMA ||
      rawModal === '' ||
      rawJual === '' ||
      !Number.isFinite(modal) ||
      modal < 0 ||
      modal > MAX_BARANG_HARGA ||
      !Number.isFinite(jual) ||
      jual < 0 ||
      jual > MAX_BARANG_HARGA
    ) {
      showToast('Isi nama barang dan harga dengan benar.', 'error');
      return;
    }

    const modalFix = bulat2Barang(modal);
    const jualFix = bulat2Barang(jual);
    const sig = JSON.stringify({ nama, modal: modalFix, jual: jualFix });
    if (!pendingAddBarang || pendingAddBarang.sig !== sig) {
      pendingAddBarang = { sig, id: buatIdBarang() };
    }
    const idBaru = pendingAddBarang.id;

    isSavingBarang = true;
    btnSubmitBarang.disabled = true;
    btnSubmitBarang.textContent = 'Menyimpan...';
    if (btnCancelAdd) btnCancelAdd.disabled = true;
    if (btnCloseAdd) btnCloseAdd.disabled = true;

    let savedRes = null;
    try {
      const { data, error } = await supabaseClient.rpc('tambah_barang_atomik', {
        p_id: idBaru,
        p_nama: nama,
        p_modal: modalFix,
        p_jual: jualFix
      });
      if (error) throw error;
      savedRes = data;
    } catch (err) {
      const msg = err && err.message ? err.message : '';
      if (msg.includes('ID barang sudah dipakai')) {
        pendingAddBarang = null;
      }
      showToast(msg ? 'Gagal menambah barang: ' + msg : 'Gagal menambah barang. Coba lagi.', 'error');
      return;
    } finally {
      isSavingBarang = false;
      btnSubmitBarang.disabled = false;
      btnSubmitBarang.textContent = '+ Tambah';
      if (btnCancelAdd) btnCancelAdd.disabled = false;
      if (btnCloseAdd) btnCloseAdd.disabled = false;
    }

    pendingAddBarang = null;
    closeAddModal();
    const pesan = savedRes && savedRes.sudah_ada ? 'Barang sudah tersimpan sebelumnya.' : 'Barang ditambahkan.';
    await refreshDaftarSetelahSimpan(pesan);
  });

  formEdit.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSavingEdit || !editId) return;

    const nama = editNama.value.trim();
    const rawModal = String(editModalInput.value ?? '').trim();
    const rawJual = String(editJual.value ?? '').trim();
    const modal = Number(rawModal);
    const jual = Number(rawJual);

    if (
      !nama ||
      nama.length > MAX_BARANG_NAMA ||
      rawModal === '' ||
      rawJual === '' ||
      !Number.isFinite(modal) ||
      modal < 0 ||
      modal > MAX_BARANG_HARGA ||
      !Number.isFinite(jual) ||
      jual < 0 ||
      jual > MAX_BARANG_HARGA
    ) {
      showToast('Isi nama barang dan harga dengan benar.', 'error');
      return;
    }

    isSavingEdit = true;
    btnSaveEdit.disabled = true;
    btnSaveEdit.textContent = 'Menyimpan...';
    if (btnCancelEdit) btnCancelEdit.disabled = true;
    if (btnCloseEdit) btnCloseEdit.disabled = true;

    try {
      const { error } = await supabaseClient.rpc('edit_barang_atomik', {
        p_id: String(editId),
        p_nama: nama,
        p_modal: bulat2Barang(modal),
        p_jual: bulat2Barang(jual)
      });
      if (error) throw error;
    } catch (err) {
      const msg = err && err.message ? err.message : '';
      showToast(msg ? 'Gagal menyimpan perubahan: ' + msg : 'Gagal menyimpan perubahan.', 'error');
      return;
    } finally {
      isSavingEdit = false;
      btnSaveEdit.disabled = false;
      btnSaveEdit.textContent = 'Simpan';
      if (btnCancelEdit) btnCancelEdit.disabled = false;
      if (btnCloseEdit) btnCloseEdit.disabled = false;
    }

    closeEditModal();
    await refreshDaftarSetelahSimpan('Barang diperbarui.');
  });

  async function hapusBarang(item) {
    if (isDeletingBarang || !item || !item.id) return;
    if (!confirm(`Hapus "${item.nama}"?`)) return;

    isDeletingBarang = true;
    try {
      const { error } = await supabaseClient.rpc('hapus_barang_atomik', {
        p_id: String(item.id)
      });
      if (error) throw error;
    } catch (err) {
      const msg = err && err.message ? err.message : '';
      showToast(msg ? 'Gagal menghapus barang: ' + msg : 'Gagal menghapus barang.', 'error');
      return;
    } finally {
      isDeletingBarang = false;
    }

    await refreshDaftarSetelahSimpan('Barang dihapus.');
  }

  function syncSearch(val) {
    searchQuery = val;
    if (searchDesktop.value !== val) searchDesktop.value = val;
    if (searchMobile.value !== val) searchMobile.value = val;
    clearSearchMobile.classList.toggle('hidden', !val);
    renderBarang();
  }
  searchDesktop.addEventListener('input', (e) => syncSearch(e.target.value));
  searchMobile.addEventListener('input', (e) => syncSearch(e.target.value));
  clearSearchMobile.addEventListener('click', () => syncSearch(''));

  cekSesi();
})();

if (typeof DESKTOP_MQ !== 'undefined') {
  const onModeChange = () => renderBarang(true);
  if (DESKTOP_MQ.addEventListener) DESKTOP_MQ.addEventListener('change', onModeChange);
  else if (DESKTOP_MQ.addListener) DESKTOP_MQ.addListener(onModeChange);
}
