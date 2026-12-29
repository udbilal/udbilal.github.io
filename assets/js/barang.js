(() => {
  const cfg = window.UB_CONFIG;
  const supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  const PAGE_SIZE = 20;
  let daftarBarang = [];
  let filteredList = [];
  let renderedCount = 0;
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
  sentinel.className = 'py-3 text-center text-xs text-gray-400';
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
      appView.classList.add('hidden');
      loginView.classList.remove('hidden');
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
    showToast('Anda sudah keluar.');
    cekSesi();
  }
  btnLogoutDesktop.addEventListener('click', doLogout);
  btnLogoutMobile.addEventListener('click', doLogout);

  async function muatBarang() {
    const [resPub, resPriv] = await Promise.all([
      supabaseClient.from('barang_public').select('id, nama, jual').order('nama', { ascending: true }),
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
      modal: modalMap.has(String(item.id)) ? modalMap.get(String(item.id)) : 0
    }));

    renderBarang();
  }

  function appendNextBatch() {
    if (renderedCount >= filteredList.length) {
      sentinel.textContent = filteredList.length > PAGE_SIZE ? 'Semua barang sudah ditampilkan.' : '';
      return;
    }

    const batch = filteredList.slice(renderedCount, renderedCount + PAGE_SIZE);
    const fragDesktop = document.createDocumentFragment();
    const fragMobile = document.createDocumentFragment();

    batch.forEach((item) => {
      const untung = item.jual - item.modal;

      const tr = document.createElement('tr');
      tr.className = 'hover:bg-emerald-50/40 transition-colors border-b border-gray-100 last:border-0';
      tr.innerHTML = `
        <td class="px-5 py-3.5 font-medium text-gray-800">${esc(item.nama)}</td>
        <td class="px-5 py-3.5 text-gray-600">${formatRp(item.modal)}</td>
        <td class="px-5 py-3.5 font-semibold text-emerald-700">${formatRp(item.jual)}</td>
        <td class="px-5 py-3.5 font-medium ${untung >= 0 ? 'text-emerald-600' : 'text-red-600'}">${formatRp(untung)}</td>
        <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
          <button type="button" data-action="edit" data-id="${esc(item.id)}" class="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100">Edit</button>
          <button type="button" data-action="delete" data-id="${esc(item.id)}" class="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-red-50 text-red-600 hover:bg-red-100">Hapus</button>
        </td>
      `;
      fragDesktop.appendChild(tr);

      const card = document.createElement('div');
      card.className = 'bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center justify-between gap-3 shadow-sm';
      card.innerHTML = `
        <div class="min-w-0 flex-1">
          <div class="font-semibold text-gray-800 text-sm truncate">${esc(item.nama)}</div>
          <div class="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs">
            <span class="text-gray-500">Modal: ${formatRp(item.modal)}</span>
            <span class="text-emerald-700 font-semibold">Jual: ${formatRp(item.jual)}</span>
            <span class="${untung >= 0 ? 'text-emerald-600' : 'text-red-600'}">Untung: ${formatRp(untung)}</span>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-action="edit" data-id="${esc(item.id)}" aria-label="Edit" class="p-2 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
          </button>
          <button type="button" data-action="delete" data-id="${esc(item.id)}" aria-label="Hapus" class="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          </button>
        </div>
      `;
      fragMobile.appendChild(card);
    });

    tbodyDesktop.appendChild(fragDesktop);
    listMobile.appendChild(fragMobile);
    renderedCount += batch.length;

    if (renderedCount < filteredList.length) {
      sentinel.textContent = `Memuat lagi... (${renderedCount} dari ${filteredList.length})`;
    } else {
      sentinel.textContent = filteredList.length > PAGE_SIZE ? 'Semua barang sudah ditampilkan.' : '';
    }
  }

  function renderBarang() {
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
      sentinel.textContent = '';
      return;
    }

    appendNextBatch();
  }

  const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting && renderedCount < filteredList.length) {
      appendNextBatch();
    }
  }, { rootMargin: '180px' });
  observer.observe(sentinel);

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

  formBarang.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nama = inputNama.value.trim();
    const modal = Number(inputModal.value);
    const jual = Number(inputJual.value);
    const tgl = new Date().toISOString().slice(0, 10);

    if (!nama || Number.isNaN(modal) || modal < 0 || Number.isNaN(jual) || jual < 0) {
      showToast('Isi nama barang dan harga dengan benar.', 'error');
      return;
    }

    btnSubmitBarang.disabled = true;
    btnSubmitBarang.textContent = 'Menyimpan...';
    const idBaru = 'BRG-' + Date.now();

    const [resPub, resPriv] = await Promise.all([
      supabaseClient.from('barang_public').insert([{ id: idBaru, nama, jual, tanggal_update: tgl }]),
      supabaseClient.from('barang_private').insert([{ id: idBaru, modal }])
    ]);

    btnSubmitBarang.disabled = false;
    btnSubmitBarang.textContent = '+ Tambah';

    if (resPub.error || resPriv.error) {
      showToast('Gagal menambah barang.', 'error');
      return;
    }

    closeAddModal();
    showToast('Barang ditambahkan.');
    await muatBarang();
  });

  formEdit.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editId) return;

    const nama = editNama.value.trim();
    const modal = Number(editModalInput.value);
    const jual = Number(editJual.value);
    const tgl = new Date().toISOString().slice(0, 10);

    if (!nama || Number.isNaN(modal) || modal < 0 || Number.isNaN(jual) || jual < 0) {
      showToast('Isi nama barang dan harga dengan benar.', 'error');
      return;
    }

    btnSaveEdit.disabled = true;
    btnSaveEdit.textContent = 'Menyimpan...';

    const [resPub, resPriv] = await Promise.all([
      supabaseClient.from('barang_public').upsert({ id: editId, nama, jual, tanggal_update: tgl }),
      supabaseClient.from('barang_private').upsert({ id: editId, modal })
    ]);

    btnSaveEdit.disabled = false;
    btnSaveEdit.textContent = 'Simpan';

    if (resPub.error || resPriv.error) {
      showToast('Gagal menyimpan perubahan.', 'error');
      return;
    }

    closeEditModal();
    showToast('Barang diperbarui.');
    await muatBarang();
  });

  async function hapusBarang(item) {
    if (!confirm(`Hapus "${item.nama}"?`)) return;
    const [resPriv, resPub] = await Promise.all([
      supabaseClient.from('barang_private').delete().eq('id', item.id),
      supabaseClient.from('barang_public').delete().eq('id', item.id)
    ]);
    if (resPriv.error || resPub.error) {
      showToast('Gagal menghapus barang.', 'error');
      return;
    }
    showToast('Barang dihapus.');
    await muatBarang();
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
