'use strict';
(() => {
  const U = window.UBUtils;
  if (!U) {
    alert('Modul utils.js gagal dimuat. Coba muat ulang halaman.');
    return;
  }

  const TABLE_NAME = 'catatan_terjual';
  const SUMMARY_RPC = 'ringkasan_terjual_harian';
  const SELECT_COLS = 'id,seq,tanggal,nama_barang,jumlah,harga_satuan,subtotal';
  const PAGE_SIZE = 30;
  const CSV_BATCH_SIZE = 500;
  const CSV_MAX_BATCHES = 200; // batas pengaman 100.000 baris/hari
  const MAX_NUMERIC = 9999999999.99;
  const MAX_NAMA_LEN = 200;

  // --- Elemen DOM ---
  const elTanggal = document.getElementById('inputTanggal');
  const elHari = document.getElementById('labelHari');
  const elDaftarInput = document.getElementById('daftarInputBarang');
  const elSubtotal = document.getElementById('textSubtotal');
  const elBtnTambahBaris = document.getElementById('btnTambahBaris');
  const elBtnSimpan = document.getElementById('btnSimpan');
  const elStatus = document.getElementById('statusBar');
  const elTabelBody = document.getElementById('tabelBody');
  const elTotalUnit = document.getElementById('totalUnit');
  const elTotalOmzet = document.getElementById('totalOmzet');
  const elForm = document.getElementById('formPenjualan');
  const elBtnCsv = document.querySelector('.btn-csv');

  const elGate = document.getElementById('gatePenjualan');
  const elGateChecking = document.getElementById('gateChecking');
  const elGateForm = document.getElementById('gateForm');
  const elGateEmail = document.getElementById('gateEmail');
  const elGatePass = document.getElementById('gatePass');
  const elBtnGateLogin = document.getElementById('btnGateLogin');

  // Elemen Modal FAB HP (disatukan di sini agar tidak bocor variabel global)
  const elPanel = document.querySelector('div.pos-left');
  const elCard = elPanel ? elPanel.querySelector('.card') : null;
  const elFab = document.getElementById('ub-fab-action');
  const elCloseModal = document.getElementById('ub-close-terjual-modal');
  const elDateInfo = document.getElementById('ub-terjual-date-info');
  const mqMobile = window.matchMedia('(max-width: 767px)');

  if (!elTanggal || !elTabelBody || !elDaftarInput || !elForm) return;

  // --- State Lokal ---
  let boleh = false;
  let simpanBusy = false;
  let hapusBusy = false;
  let csvBusy = false;
  let loadingMore = false;
  let loadVersion = 0;

  let activeTanggal = U.tanggalWib();
  let lastTodayWib = activeTanggal;
  let lastSeq = null;
  let hasMore = false;
  let totalBaris = 0;
  let totalUnit = 0;
  let totalOmzet = 0;

  // Idempotency draft untuk anti dobel simpan saat jaringan putus
  let pendingBatch = null; // { sig, ids: [] }

  // Penyimpanan ringkas per ID baris yang sedang tampil (hanya untuk info hapus)
  const renderedItems = new Map();
  let statusTimer = null;
  let sentinelObserver = null;

  // Node tabel permanen (dibuat sekali, dipakai ulang)
  const trTotal = document.createElement('tr');
  trTotal.className = 'total-row';
  const tdTotLabel = document.createElement('td');
  tdTotLabel.textContent = 'TOTAL HARIAN';
  const tdTotQty = document.createElement('td');
  tdTotQty.className = 'num';
  const tdTotPad1 = document.createElement('td');
  const tdTotOmzet = document.createElement('td');
  tdTotOmzet.className = 'num';
  const tdTotPad2 = document.createElement('td');
  trTotal.append(tdTotLabel, tdTotQty, tdTotPad1, tdTotOmzet, tdTotPad2);

  const trSentinel = document.createElement('tr');
  trSentinel.id = 'ub-terjual-sentinel';
  const tdSentinel = document.createElement('td');
  tdSentinel.colSpan = 5;
  tdSentinel.style.textAlign = 'center';
  tdSentinel.style.color = '#6b7280';
  tdSentinel.style.fontSize = '12px';
  tdSentinel.style.padding = '10px';
  trSentinel.appendChild(tdSentinel);

  const trEmpty = document.createElement('tr');
  const tdEmpty = document.createElement('td');
  tdEmpty.colSpan = 5;
  tdEmpty.className = 'empty-msg';
  trEmpty.appendChild(tdEmpty);

  // --- Helper UI ---
  function bulat2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function setStatus(msg, autoClearMs = 0) {
    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    if (elStatus) elStatus.textContent = msg || '';
    if (autoClearMs > 0 && msg) {
      statusTimer = setTimeout(() => {
        if (elStatus && elStatus.textContent === msg) elStatus.textContent = '';
        statusTimer = null;
      }, autoClearMs);
    }
  }

  function updateRingkasanDOM() {
    if (elTotalUnit) elTotalUnit.textContent = U.formatAngka(totalUnit) + ' Unit';
    if (elTotalOmzet) elTotalOmzet.textContent = U.formatRp(totalOmzet);
    tdTotQty.textContent = U.formatAngka(totalUnit);
    tdTotOmzet.textContent = U.formatAngka(totalOmzet);
  }

  function setBusyUI(isBusy) {
    if (elTanggal) elTanggal.disabled = isBusy;
    if (elBtnSimpan) elBtnSimpan.disabled = isBusy;
    if (elBtnTambahBaris) elBtnTambahBaris.disabled = isBusy;
    if (elBtnCsv) elBtnCsv.disabled = isBusy || csvBusy;
    elDaftarInput.querySelectorAll('input, button').forEach((el) => {
      el.disabled = isBusy;
    });
    elTabelBody.querySelectorAll('.btn-del').forEach((b) => {
      b.disabled = isBusy;
    });
  }

  function tampilkanPesanTunggal(msg) {
    renderedItems.clear();
    tdEmpty.textContent = msg;
    const frag = document.createDocumentFragment();
    frag.appendChild(trEmpty);
    elTabelBody.replaceChildren(frag);
  }

  function setSentinelState(mode) {
    tdSentinel.replaceChildren();
    if (mode === 'hidden') {
      trSentinel.remove();
      return;
    }
    if (trSentinel.parentNode !== elTabelBody) {
      if (trTotal.parentNode === elTabelBody) {
        elTabelBody.insertBefore(trSentinel, trTotal);
      } else {
        elTabelBody.appendChild(trSentinel);
      }
    }
    if (mode === 'loading') {
      tdSentinel.textContent = 'Memuat baris berikutnya...';
    } else if (mode === 'more') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ub-load-more-btn';
      btn.style.cssText = 'background:transparent;border:1px solid #d1d5db;border-radius:8px;padding:6px 14px;font-size:12px;color:#065f46;font-weight:600;cursor:pointer;';
      btn.textContent = 'Muat baris berikutnya';
      btn.addEventListener('click', () => muatHalamanBerikutnya());
      tdSentinel.appendChild(btn);
    } else if (mode === 'error') {
      const span = document.createElement('span');
      span.textContent = 'Gagal memuat data tambahan. ';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = 'background:transparent;border:1px solid #fca5a5;border-radius:8px;padding:4px 10px;font-size:12px;color:#b91c1c;font-weight:600;cursor:pointer;';
      btn.textContent = 'Coba lagi';
      btn.addEventListener('click', () => muatHalamanBerikutnya());
      tdSentinel.append(span, btn);
    }
  }

  function pastikanKerangkaTabel() {
    if (trEmpty.parentNode === elTabelBody) trEmpty.remove();
    if (trTotal.parentNode !== elTabelBody) elTabelBody.appendChild(trTotal);
  }

  function buatRowTransaksi(item) {
    const tr = document.createElement('tr');
    tr.dataset.id = String(item.id);

    const tdNama = document.createElement('td');
    tdNama.textContent = String(item.nama_barang ?? '');

    const tdQty = document.createElement('td');
    tdQty.className = 'num';
    tdQty.textContent = U.formatAngka(item.jumlah);

    const tdHarga = document.createElement('td');
    tdHarga.className = 'num';
    tdHarga.textContent = U.formatAngka(item.harga_satuan);

    const tdSub = document.createElement('td');
    tdSub.className = 'num';
    tdSub.textContent = U.formatAngka(item.subtotal);

    const tdAct = document.createElement('td');
    tdAct.className = 'num';
    const btnDel = document.createElement('button');
    btnDel.type = 'button';
    btnDel.className = 'btn-del';
    btnDel.title = 'Hapus';
    btnDel.setAttribute('aria-label', 'Hapus barang');
    btnDel.dataset.id = String(item.id);
    btnDel.textContent = '×';
    btnDel.disabled = simpanBusy || hapusBusy;
    tdAct.appendChild(btnDel);

    tr.append(tdNama, tdQty, tdHarga, tdSub, tdAct);
    return tr;
  }

  function appendBarisKeDom(items) {
    if (!items || !items.length) return;
    pastikanKerangkaTabel();
    const frag = document.createDocumentFragment();
    let added = 0;

    for (const item of items) {
      const id = String(item.id || '');
      if (!id || renderedItems.has(id)) continue;
      renderedItems.set(id, {
        id,
        seq: Number(item.seq),
        nama_barang: String(item.nama_barang ?? '')
      });
      frag.appendChild(buatRowTransaksi(item));
      added++;
    }

    if (added > 0) {
      const anchor = trSentinel.parentNode === elTabelBody ? trSentinel : trTotal;
      elTabelBody.insertBefore(frag, anchor);
    }
  }

  function resetObserver() {
    if (sentinelObserver) {
      sentinelObserver.disconnect();
      sentinelObserver = null;
    }
    if (!('IntersectionObserver' in window)) return;
    sentinelObserver = new IntersectionObserver((entries) => {
      if (!boleh || !hasMore || loadingMore || simpanBusy || hapusBusy) return;
      if (entries.some((e) => e.isIntersecting)) {
        muatHalamanBerikutnya();
      }
    }, { root: null, rootMargin: '250px 0px', threshold: 0 });
    sentinelObserver.observe(trSentinel);
  }

  // --- Form Multi-Barang (DOM Murni) ---
  function buatElemenInputBarang() {
    const box = document.createElement('div');
    box.className = 'item-box';

    const head = document.createElement('div');
    head.className = 'item-header';
    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = 'Barang #1';

    const right = document.createElement('div');
    right.className = 'item-right';
    const sub = document.createElement('span');
    sub.className = 'item-sub';
    sub.textContent = 'Rp 0';
    const btnRem = document.createElement('button');
    btnRem.type = 'button';
    btnRem.className = 'btn-remove-row';
    btnRem.textContent = 'Hapus';
    right.append(sub, btnRem);
    head.append(title, right);

    const grpNama = document.createElement('div');
    grpNama.className = 'input-group';
    const lblNama = document.createElement('label');
    lblNama.textContent = 'Nama Barang';
    const inpNama = document.createElement('input');
    inpNama.type = 'text';
    inpNama.className = 'inp-nama';
    inpNama.placeholder = 'Contoh: Beras 5kg';
    inpNama.maxLength = MAX_NAMA_LEN;
    inpNama.required = true;
    inpNama.autocomplete = 'off';
    grpNama.append(lblNama, inpNama);

    const row2 = document.createElement('div');
    row2.className = 'row-2';

    const colQty = document.createElement('div');
    const lblQty = document.createElement('label');
    lblQty.textContent = 'Jumlah';
    const inpQty = document.createElement('input');
    inpQty.type = 'number';
    inpQty.className = 'inp-jumlah';
    inpQty.placeholder = '0';
    inpQty.min = '0.01';
    inpQty.step = 'any';
    inpQty.inputMode = 'decimal';
    inpQty.required = true;
    colQty.append(lblQty, inpQty);

    const colHarga = document.createElement('div');
    const lblHarga = document.createElement('label');
    lblHarga.textContent = 'Harga Satuan (Rp)';
    const inpHarga = document.createElement('input');
    inpHarga.type = 'number';
    inpHarga.className = 'inp-harga';
    inpHarga.placeholder = '0';
    inpHarga.min = '0';
    inpHarga.step = 'any';
    inpHarga.inputMode = 'decimal';
    inpHarga.required = true;
    colHarga.append(lblHarga, inpHarga);

    row2.append(colQty, colHarga);
    box.append(head, grpNama, row2);
    return box;
  }

  function perbaruiNomorBaris() {
    const boxes = elDaftarInput.querySelectorAll('.item-box');
    boxes.forEach((box, idx) => {
      const titleEl = box.querySelector('.item-title');
      if (titleEl) titleEl.textContent = `Barang #${idx + 1}`;
      const btnDel = box.querySelector('.btn-remove-row');
      if (btnDel) btnDel.style.display = boxes.length > 1 ? 'inline-block' : 'none';
    });
  }

  function hitungTotalForm() {
    const boxes = elDaftarInput.querySelectorAll('.item-box');
    let grandTotal = 0;
    boxes.forEach((box) => {
      const qty = Number(box.querySelector('.inp-jumlah')?.value) || 0;
      const harga = Number(box.querySelector('.inp-harga')?.value) || 0;
      const sub = bulat2(qty * harga);
      grandTotal += sub;
      const subEl = box.querySelector('.item-sub');
      if (subEl) subEl.textContent = U.formatRp(sub);
    });
    if (elSubtotal) elSubtotal.textContent = U.formatRp(grandTotal);
  }

  function tambahBarisInput(autoFocus = false) {
    const box = buatElemenInputBarang();
    elDaftarInput.appendChild(box);
    perbaruiNomorBaris();
    if (autoFocus) {
      const inp = box.querySelector('.inp-nama');
      if (inp) inp.focus();
    }
  }

  function resetFormInput(autoFocus = false) {
    pendingBatch = null;
    elDaftarInput.replaceChildren();
    tambahBarisInput(autoFocus);
    if (elSubtotal) elSubtotal.textContent = 'Rp 0';
  }

  // --- Modal FAB HP ---
  function updateDateInfo() {
    if (!elDateInfo) return;
    const raw = String(elTanggal.value || '');
    const tglFmt = U.formatTanggalIndo(raw);
    const hari = U.isValidTanggalIso(raw) ? U.namaHariIndonesia(raw) : '';
    elDateInfo.textContent = hari ? `${tglFmt} • ${hari}` : `Tanggal: ${tglFmt}`;
  }

  function openModal() {
    if (!elPanel || !mqMobile.matches || !boleh) return;
    updateDateInfo();
    elPanel.classList.add('ub-modal-open');
    document.body.classList.add('ub-modal-locked');
    if (elCard) elCard.scrollTop = 0;
    const firstNama = elPanel.querySelector('.inp-nama');
    if (firstNama && !firstNama.value) {
      setTimeout(() => {
        if (elPanel.classList.contains('ub-modal-open')) {
          try { firstNama.focus({ preventScroll: true }); } catch (_) {}
        }
      }, 80);
    }
  }

  function closeModal(force) {
    if (!elPanel) return;
    if (!force && simpanBusy) return;
    if (document.activeElement && elPanel.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    elPanel.classList.remove('ub-modal-open');
    if (!document.querySelector('.ub-open')) {
      document.body.classList.remove('ub-modal-locked');
    }
  }

  window.ubOpenTerjualModal = openModal;
  window.ubCloseTerjualModal = closeModal;

  // --- Akses Supabase ---
  function pastikanDb() {
    if (typeof db === 'undefined' || !db || typeof db.from !== 'function') {
      throw new Error('Koneksi database belum siap.');
    }
  }

  async function ambilRingkasan(tanggal) {
    pastikanDb();
    const { data, error } = await db.rpc(SUMMARY_RPC, { p_tanggal: tanggal });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      total_baris: Number(row?.total_baris) || 0,
      total_unit: bulat2(row?.total_unit),
      total_omzet: bulat2(row?.total_omzet)
    };
  }

  async function refreshRingkasanSaja(tanggal, ticket) {
    try {
      const r = await ambilRingkasan(tanggal);
      if (!boleh || ticket !== loadVersion || tanggal !== activeTanggal) return;
      totalBaris = r.total_baris;
      totalUnit = r.total_unit;
      totalOmzet = r.total_omzet;
      updateRingkasanDOM();
    } catch (_) {}
  }

  async function ambilHalaman(tanggal, afterSeq, limit = PAGE_SIZE) {
    pastikanDb();
    let q = db
      .from(TABLE_NAME)
      .select(SELECT_COLS)
      .eq('tanggal', tanggal)
      .order('seq', { ascending: true })
      .limit(limit + 1);

    if (afterSeq !== null && Number.isFinite(Number(afterSeq))) {
      q = q.gt('seq', Number(afterSeq));
    }

    const { data, error } = await q;
    if (error) throw error;
    const arr = Array.isArray(data) ? data : [];
    const adaLagi = arr.length > limit;
    const rows = adaLagi ? arr.slice(0, limit) : arr;
    return { rows, hasMore: adaLagi };
  }

  function updateLabelHari(tanggal) {
    if (elHari) elHari.textContent = U.isValidTanggalIso(tanggal) ? U.namaHariIndonesia(tanggal) : '-';
    updateDateInfo();
  }

  async function muatData() {
    if (!boleh) return;
    const tanggal = String(elTanggal.value || '');
    if (!U.isValidTanggalIso(tanggal)) {
      activeTanggal = '';
      if (elHari) elHari.textContent = '-';
      totalBaris = 0; totalUnit = 0; totalOmzet = 0;
      updateRingkasanDOM();
      tampilkanPesanTunggal('Tanggal tidak valid.');
      setStatus('Pilih tanggal yang valid.');
      return;
    }

    const ticket = ++loadVersion;
    activeTanggal = tanggal;
    lastSeq = null;
    hasMore = false;
    loadingMore = false;
    renderedItems.clear();
    updateLabelHari(tanggal);
    setSentinelState('hidden');
    tampilkanPesanTunggal('Memuat data...');
    setStatus('Memuat data...');

    try {
      const [ringkasan, page] = await Promise.all([
        ambilRingkasan(tanggal),
        ambilHalaman(tanggal, null, PAGE_SIZE)
      ]);
      if (!boleh || ticket !== loadVersion) return;

      totalBaris = ringkasan.total_baris;
      totalUnit = ringkasan.total_unit;
      totalOmzet = ringkasan.total_omzet;
      updateRingkasanDOM();

      elTabelBody.replaceChildren();
      if (!page.rows.length) {
        hasMore = false;
        tampilkanPesanTunggal('Belum ada barang terjual pada tanggal ini.');
        setStatus('');
        return;
      }

      hasMore = page.hasMore;
      lastSeq = Number(page.rows[page.rows.length - 1].seq);
      appendBarisKeDom(page.rows);
      setSentinelState(hasMore ? 'more' : 'hidden');
      if (hasMore) resetObserver();
      setStatus('');
    } catch (err) {
      if (!boleh || ticket !== loadVersion) return;
      totalBaris = 0; totalUnit = 0; totalOmzet = 0;
      updateRingkasanDOM();
      tampilkanPesanTunggal('Gagal memuat data. Coba ubah tanggal atau muat ulang halaman.');
      setStatus('Gagal memuat: ' + (err && err.message ? err.message : 'Cek koneksi internet.'));
    }
  }

  async function muatHalamanBerikutnya() {
    if (!boleh || !hasMore || loadingMore || simpanBusy || hapusBusy) return;
    if (!U.isValidTanggalIso(activeTanggal)) return;

    const ticket = loadVersion;
    const tanggal = activeTanggal;
    loadingMore = true;
    setSentinelState('loading');

    try {
      const page = await ambilHalaman(tanggal, lastSeq, PAGE_SIZE);
      if (!boleh || ticket !== loadVersion || tanggal !== activeTanggal) return;

      hasMore = page.hasMore;
      if (page.rows.length) {
        lastSeq = Number(page.rows[page.rows.length - 1].seq);
        appendBarisKeDom(page.rows);
      }
      setSentinelState(hasMore ? 'more' : 'hidden');
      if (!hasMore && renderedItems.size === 0) {
        tampilkanPesanTunggal('Belum ada barang terjual pada tanggal ini.');
      }
    } catch (_) {
      if (!boleh || ticket !== loadVersion || tanggal !== activeTanggal) return;
      setSentinelState('error');
    } finally {
      if (ticket === loadVersion) loadingMore = false;
    }
  }

  async function simpanSemuaBarang(e) {
    e.preventDefault();
    if (!boleh || simpanBusy || hapusBusy) return;

    const tanggal = String(elTanggal.value || '');
    if (!U.isValidTanggalIso(tanggal)) {
      alert('Pilih tanggal penjualan terlebih dahulu.');
      elTanggal.focus();
      return;
    }

    const boxes = Array.from(elDaftarInput.querySelectorAll('.item-box'));
    const items = [];
    for (let i = 0; i < boxes.length; i++) {
      const inpNama = boxes[i].querySelector('.inp-nama');
      const inpJumlah = boxes[i].querySelector('.inp-jumlah');
      const inpHarga = boxes[i].querySelector('.inp-harga');
      const nama = String(inpNama?.value || '').trim();
      const rawJumlah = String(inpJumlah?.value ?? '').trim();
      const rawHarga = String(inpHarga?.value ?? '').trim();
      const jumlah = Number(rawJumlah);
      const harga = Number(rawHarga);

      if (!nama) {
        alert(`Nama barang pada Barang #${i + 1} tidak boleh kosong.`);
        inpNama?.focus();
        return;
      }
      if (nama.length > MAX_NAMA_LEN) {
        alert(`Nama barang pada Barang #${i + 1} maksimal ${MAX_NAMA_LEN} karakter.`);
        inpNama?.focus();
        return;
      }
      if (rawJumlah === '' || !Number.isFinite(jumlah) || jumlah <= 0 || jumlah > MAX_NUMERIC) {
        alert(`Jumlah pada Barang #${i + 1} harus lebih dari 0.`);
        inpJumlah?.focus();
        return;
      }
      if (rawHarga === '' || !Number.isFinite(harga) || harga < 0 || harga > MAX_NUMERIC) {
        alert(`Harga satuan pada Barang #${i + 1} harus 0 atau lebih.`);
        inpHarga?.focus();
        return;
      }

      items.push({
        nama_barang: nama,
        jumlah: bulat2(jumlah),
        harga_satuan: bulat2(harga)
      });
    }

    // Pakai ulang UUID yang sama bila user mengulang draf identik setelah putus koneksi
    const sig = JSON.stringify({ tanggal, items });
    if (!pendingBatch || pendingBatch.sig !== sig || pendingBatch.ids.length !== items.length) {
      pendingBatch = { sig, ids: items.map(() => U.buatIdUnik()) };
    }

    const payload = items.map((it, idx) => ({
      id: pendingBatch.ids[idx],
      tanggal,
      nama_barang: it.nama_barang,
      jumlah: it.jumlah,
      harga_satuan: it.harga_satuan
    }));

    simpanBusy = true;
    setBusyUI(true);
    if (elBtnSimpan) elBtnSimpan.textContent = 'Menyimpan...';
    setStatus(`Menyimpan ${payload.length} barang...`);

    const ticketBefore = loadVersion;
    try {
      pastikanDb();
      const { data: saved, error } = await db
        .from(TABLE_NAME)
        .insert(payload)
        .select(SELECT_COLS);

      if (error) {
        // 23505 = PK sudah ada di DB (kemungkinan request sebelumnya sebenarnya masuk)
        if (error.code === '23505') {
          pendingBatch = null;
          resetFormInput(true);
          closeModal(true);
          await muatData();
          setStatus('Data sudah tersimpan sebelumnya.', 3000);
          return;
        }
        throw error;
      }

      pendingBatch = null;
      resetFormInput(true);
      closeModal(true);

      if (boleh && ticketBefore === loadVersion && tanggal === activeTanggal) {
        if (!hasMore && Array.isArray(saved) && saved.length) {
          saved.sort((a, b) => Number(a.seq) - Number(b.seq));
          appendBarisKeDom(saved);
          lastSeq = Number(saved[saved.length - 1].seq);
          setSentinelState('hidden');
          await refreshRingkasanSaja(tanggal, ticketBefore);
        } else {
          await muatData();
        }
      } else if (boleh) {
        elTanggal.value = tanggal;
        await muatData();
      }

      setStatus(payload.length > 1 ? `${payload.length} barang tersimpan!` : 'Tersimpan!', 2500);
    } catch (err) {
      alert('Gagal menyimpan: ' + (err && err.message ? err.message : 'Cek koneksi internet lalu coba lagi.'));
      setStatus('');
    } finally {
      simpanBusy = false;
      setBusyUI(false);
      if (elBtnSimpan) elBtnSimpan.textContent = 'Simpan';
    }
  }

  async function hapusBarang(id) {
    if (!boleh || hapusBusy || simpanBusy) return;
    const item = renderedItems.get(id);
    if (!item) return;
    if (!confirm(`Hapus "${item.nama_barang}" dari catatan?`)) return;

    const ticket = loadVersion;
    const tanggal = activeTanggal;
    hapusBusy = true;
    setBusyUI(true);
    setStatus('Menghapus...');

    try {
      pastikanDb();
      const { data: deleted, error } = await db
        .from(TABLE_NAME)
        .delete()
        .eq('id', id)
        .eq('tanggal', tanggal)
        .select('id');

      if (error) throw error;
      if (!boleh || ticket !== loadVersion) return;

      if (!Array.isArray(deleted) || deleted.length === 0) {
        setStatus('Catatan sudah tidak ada, memuat ulang...', 2500);
        await muatData();
        return;
      }

      renderedItems.delete(id);
      const tr = elTabelBody.querySelector(`tr[data-id="${CSS.escape ? CSS.escape(id) : id}"]`);
      if (tr) tr.remove();

      await refreshRingkasanSaja(tanggal, ticket);

      if (renderedItems.size === 0) {
        if (hasMore) {
          hapusBusy = false;
          setBusyUI(false);
          setStatus('');
          await muatHalamanBerikutnya();
          return;
        }
        tampilkanPesanTunggal('Belum ada barang terjual pada tanggal ini.');
      }
      setStatus('');
    } catch (err) {
      alert('Gagal menghapus: ' + (err && err.message ? err.message : 'Cek koneksi internet.'));
      setStatus('');
    } finally {
      hapusBusy = false;
      setBusyUI(false);
    }
  }

  async function exportCSV() {
    if (!boleh || csvBusy || simpanBusy || hapusBusy) return;
    const tanggal = String(elTanggal.value || '');
    if (!U.isValidTanggalIso(tanggal)) {
      alert('Pilih tanggal penjualan yang valid.');
      return;
    }

    csvBusy = true;
    if (elBtnCsv) elBtnCsv.disabled = true;
    setStatus('Menyiapkan CSV...');

    try {
      let cursor = null;
      let iter = 0;
      let totalQtyCsv = 0;
      let totalOmzetCsv = 0;
      const rows = [['Tanggal', 'Nama Barang', 'Jumlah', 'Harga Satuan', 'Subtotal']];

      while (iter < CSV_MAX_BATCHES) {
        iter++;
        const page = await ambilHalaman(tanggal, cursor, CSV_BATCH_SIZE);
        for (const item of page.rows) {
          const qty = bulat2(item.jumlah);
          const harga = bulat2(item.harga_satuan);
          const sub = bulat2(item.subtotal);
          totalQtyCsv = bulat2(totalQtyCsv + qty);
          totalOmzetCsv = bulat2(totalOmzetCsv + sub);
          rows.push([tanggal, U.amanSelCsv(item.nama_barang), qty, harga, sub]);
        }
        if (!page.hasMore || !page.rows.length) break;
        cursor = Number(page.rows[page.rows.length - 1].seq);
        setStatus(`Menyiapkan CSV... (${rows.length - 1} baris)`);
      }

      if (rows.length <= 1) {
        alert('Belum ada data penjualan pada tanggal ini untuk di-export.');
        setStatus('');
        return;
      }

      rows.push([tanggal, 'TOTAL HARIAN', totalQtyCsv, '', totalOmzetCsv]);
      U.unduhCsv(`Penjualan_UD_BILAL_${tanggal}.csv`, rows, ';');
      setStatus(`CSV siap (${rows.length - 2} baris).`, 3000);
    } catch (err) {
      alert('Gagal export CSV: ' + (err && err.message ? err.message : 'Cek koneksi internet.'));
      setStatus('');
    } finally {
      csvBusy = false;
      if (elBtnCsv) elBtnCsv.disabled = simpanBusy || hapusBusy;
    }
  }

  function setAksesPenjualan(allowed) {
    document.querySelector('.container')?.classList.toggle('butuh-login', !allowed);
    if (elGate) elGate.style.display = allowed ? 'none' : 'flex';
  }

  async function gateMasuk() {
    if (!elBtnGateLogin || elBtnGateLogin.disabled) return;
    elBtnGateLogin.disabled = true;
    try {
      await masuk(String(elGateEmail?.value || '').trim(), String(elGatePass?.value || ''));
    } catch (err) {
      alert(err && err.message ? err.message : 'Gagal masuk.');
    } finally {
      elBtnGateLogin.disabled = false;
      if (elGatePass) elGatePass.value = '';
    }
  }

  // --- Event Listeners (Tanpa inline onclick/onsubmit) ---
  elForm.addEventListener('submit', simpanSemuaBarang);
  if (elBtnTambahBaris) elBtnTambahBaris.addEventListener('click', () => tambahBarisInput(true));
  if (elBtnCsv) elBtnCsv.addEventListener('click', exportCSV);
  if (elBtnGateLogin) elBtnGateLogin.addEventListener('click', gateMasuk);
  if (elGatePass) {
    elGatePass.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') gateMasuk();
    });
  }

  elDaftarInput.addEventListener('input', (e) => {
    if (e.target.matches('.inp-jumlah, .inp-harga')) hitungTotalForm();
  });
  elDaftarInput.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-remove-row');
    if (!btn || simpanBusy) return;
    const boxes = elDaftarInput.querySelectorAll('.item-box');
    if (boxes.length <= 1) return;
    const box = btn.closest('.item-box');
    if (box) box.remove();
    perbaruiNomorBaris();
    hitungTotalForm();
  });

  elTabelBody.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-del');
    if (!btn || btn.disabled) return;
    const id = String(btn.dataset.id || '');
    if (id) hapusBarang(id);
  });

  elTanggal.addEventListener('change', () => {
    pendingBatch = null;
    muatData();
  });

  if (elFab) elFab.addEventListener('click', openModal);
  if (elCloseModal) elCloseModal.addEventListener('click', () => closeModal(false));
  if (elPanel) {
    elPanel.addEventListener('click', (e) => {
      if (e.target === elPanel) closeModal(false);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elPanel && elPanel.classList.contains('ub-modal-open')) {
      closeModal(false);
    }
  });
  const onMqChange = () => {
    if (!mqMobile.matches && elPanel && elPanel.classList.contains('ub-modal-open')) {
      closeModal(true);
    }
  };
  if (mqMobile.addEventListener) mqMobile.addEventListener('change', onMqChange);
  else if (mqMobile.addListener) mqMobile.addListener(onMqChange);

  // Otomatis pindah ke tanggal hari baru (WIB) bila aplikasi dibuka lagi keesokan harinya
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const todayNow = U.tanggalWib();
    if (todayNow !== lastTodayWib) {
      const sedangDiHariLama = elTanggal.value === lastTodayWib;
      lastTodayWib = todayNow;
      if (sedangDiHariLama) {
        elTanggal.value = todayNow;
        if (boleh) muatData();
      }
    }
  });

  // --- Inisialisasi Awal ---
  elTanggal.value = lastTodayWib;
  updateLabelHari(lastTodayWib);
  resetFormInput(false);

  if (typeof pantauAdmin === 'function') {
    pantauAdmin(async (allowed) => {
      boleh = allowed;
      loadVersion++;
      hasMore = false;
      lastSeq = null;
      renderedItems.clear();
      setAksesPenjualan(allowed);
      if (elGateChecking) elGateChecking.style.display = 'none';
      if (elGateForm) elGateForm.style.display = 'block';
      if (allowed) {
        await muatData();
      } else {
        closeModal(true);
        totalBaris = 0; totalUnit = 0; totalOmzet = 0;
        updateRingkasanDOM();
        setSentinelState('hidden');
        tampilkanPesanTunggal('Silakan login sebagai admin.');
      }
    }, (err) => alert(err && err.message ? err.message : 'Gagal memeriksa sesi admin.'));
  }
})();
