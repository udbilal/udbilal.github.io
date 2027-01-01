'use strict';
(() => {
  const U = window.UBUtils;
  if (!U) {
    alert('Modul utils.js gagal dimuat. Coba muat ulang halaman.');
    return;
  }

  const TABLE_NAME = 'catatan_hutang';
  const PAGE_CARDS = 20;
  const PAGE_DETAIL = 20;
  const MAX_NAMA_LEN = 150;
  const MAX_KET_LEN = 250;
  const MAX_NUMERIC = 9999999999.99;
  const VALID_STATUS = new Set(['Belum Lunas', 'Lunas']);

  // --- Elemen DOM ---
  const elNama = document.getElementById('nama');
  const elDaftarBarang = document.getElementById('daftarBarangHutang');
  const elTotalFormHutang = document.getElementById('totalFormHutang');
  const elBtnTambahBarang = document.getElementById('btnTambahBarang');
  const elBtnSimpan = document.getElementById('btnSimpan');
  const elTotalHutang = document.getElementById('totalHutang');
  const elTotalOrang = document.getElementById('totalOrang');
  const elList = document.getElementById('list');

  const elModalEdit = document.getElementById('modalEdit');
  const elEditId = document.getElementById('editId');
  const elEditNama = document.getElementById('editNama');
  const elEditJumlah = document.getElementById('editJumlah');
  const elEditTgl = document.getElementById('editTgl');
  const elEditJam = document.getElementById('editTglJam');
  const elEditKet = document.getElementById('editKet');
  const elEditStatus = document.getElementById('editStatus');
  const elBtnEditCancel = elModalEdit ? elModalEdit.querySelector('.btn-detail') : null;
  const elBtnEditSave = elModalEdit ? elModalEdit.querySelector('.btn-add') : null;

  const elGate = document.getElementById('gateNote');
  const elGateChecking = document.getElementById('gateChecking');
  const elGateForm = document.getElementById('gateForm');
  const elGateEmail = document.getElementById('gateEmail');
  const elGatePass = document.getElementById('gatePass');
  const elBtnGateLogin = document.getElementById('btnGateLogin');

  // Elemen Modal FAB HP
  const elPanel = document.querySelector('div.note-left');
  const elPanelCard = elPanel ? elPanel.querySelector('.card') : null;
  const elFab = document.getElementById('ub-fab-action');
  const elCloseModal = document.getElementById('ub-close-hutang-modal');
  const mqMobile = window.matchMedia('(max-width: 767px)');

  if (!elList || !elDaftarBarang || !elNama) return;

  // --- State Lokal ---
  let boleh = false;
  let busy = false;
  let loadingMoreCards = false;
  let loadVersion = 0;

  let totalOrang = 0;
  let totalHutang = 0;
  let hasMoreCards = false;
  let cardCursor = null; // { tgl, jam, key }

  const openRiwayat = new Set();
  const cardRefs = new Map(); // norm_key -> { el, btnDetail, riwayatEl, rowsEl, footEl, totalCatatan, sisa, namaDisplay }
  const rincianState = new Map(); // norm_key -> { loaded, loading, hasMore, cursor, items: Map(id -> item), version }
  const remoteNames = new Map(); // norm_key -> { key, nama, totalCatatan: null, sisa: null }
  let prefilledFromCard = false;
  let editOrigKey = null;
  let editOrigNama = '';
  let editOrigCount = 0;
  let checkingMirip = false;
  let saranTimer = null;
  let saranVersion = 0;

  let sentinelObserver = null;

  // Node sentinel infinite scroll (dibuat sekali, dipakai ulang)
  const elSentinel = document.createElement('div');
  elSentinel.id = 'ub-hutang-sentinel';
  elSentinel.style.cssText = 'text-align:center;color:#6b7280;font-size:12px;padding:10px 6px;';

  // --- Helper Format, Normalisasi & Anti-Dobel Nama ---
  const STOP_KATA = new Set([
    'pak', 'bu', 'buk', 'ibu', 'bg', 'bang', 'kak', 'mas',
    'mbak', 'om', 'lek', 'cek', 'haji', 'hj', 'ust', 'toke', 'tokeh', 'bapak'
  ]);
  const MAX_CHIPS_AKTIF = 12;
  const MAX_MIRIP_TAMPIL = 3;

  function bulat2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function bersihSpasi(str) {
    return String(str || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  function normKey(str) {
    return bersihSpasi(str).toLowerCase();
  }

  function titleCase(str) {
    return bersihSpasi(str)
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function jarakEdit(a, b) {
    if (a === b) return 0;
    const la = a.length;
    const lb = b.length;
    if (la === 0) return lb;
    if (lb === 0) return la;
    if (Math.abs(la - lb) > 2) return 3;
    let prev = Array.from({ length: lb + 1 }, (_, j) => j);
    for (let i = 1; i <= la; i++) {
      const cur = [i];
      let rowMin = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= lb; j++) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        const val = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        cur.push(val);
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > 2) return 3;
      prev = cur;
    }
    return prev[lb];
  }

  function skorMiripNama(inputKey, candKey) {
    if (!inputKey || !candKey || inputKey === candKey) return 0;
    const compIn = inputKey.replace(/ /g, '');
    const compC = candKey.replace(/ /g, '');
    if (compIn && compIn === compC) return 100;
    if ((inputKey.length >= 4 && candKey.includes(inputKey)) || (candKey.length >= 4 && inputKey.includes(candKey))) {
      return 90;
    }
    const ti = inputKey.split(' ').filter((w) => w.length >= 3 && !STOP_KATA.has(w));
    const tc = candKey.split(' ').filter((w) => w.length >= 3 && !STOP_KATA.has(w));
    if (ti.length && tc.length) {
      const si = new Set(ti);
      const sc = new Set(tc);
      if (ti.every((w) => sc.has(w)) || tc.every((w) => si.has(w))) return 85;
    }
    const mx = Math.max(compIn.length, compC.length);
    const d = jarakEdit(compIn, compC);
    if (mx >= 4 && mx <= 6 && d === 1) return 75;
    if (mx >= 7 && d <= 2) return d === 1 ? 75 : 65;
    return 0;
  }

  function daftarSemuaKandidat() {
    const out = [];
    const seen = new Set();
    for (const [k, ref] of cardRefs.entries()) {
      const nk = normKey(ref.namaDisplay || k);
      if (!nk || seen.has(nk)) continue;
      seen.add(nk);
      out.push({ key: k, nk, nama: ref.namaDisplay, totalCatatan: ref.totalCatatan, sisa: ref.sisa });
    }
    for (const [rk, info] of remoteNames.entries()) {
      const nk = normKey(info.nama || rk);
      if (!nk || seen.has(nk)) continue;
      seen.add(nk);
      out.push({ key: rk, nk, nama: info.nama, totalCatatan: null, sisa: null });
    }
    return out;
  }

  function cariKandidatNama(rawNama, excludeKey) {
    const ik = normKey(rawNama);
    const ex = excludeKey ? normKey(excludeKey) : null;
    if (!ik) return { exact: null, mirip: [] };
    const semua = daftarSemuaKandidat();
    let exact = null;
    const mirip = [];
    for (const cand of semua) {
      if (cand.nk === ik) {
        if (!exact) exact = cand;
        continue;
      }
      if (ex && cand.nk === ex) continue;
      const skor = skorMiripNama(ik, cand.nk);
      if (skor > 0) mirip.push({ ...cand, skor });
    }
    mirip.sort((a, b) => b.skor - a.skor || a.nama.localeCompare(b.nama, 'id'));
    return { exact, mirip: mirip.slice(0, MAX_MIRIP_TAMPIL) };
  }

  function formatLabelKandidat(c) {
    if (typeof c.totalCatatan === 'number' && typeof c.sisa === 'number') {
      return `${c.nama} (${c.totalCatatan} catatan • ${U.formatRp(c.sisa)})`;
    }
    return c.nama;
  }

  if (!document.getElementById('ub-antidobel-style')) {
    const st = document.createElement('style');
    st.id = 'ub-antidobel-style';
    st.textContent = [
      '.nama-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.btn-add-person{background:#dcfce7;color:#15803d;border:1px solid #86efac;border-radius:8px;padding:3px 9px;font-size:11px;font-weight:800;line-height:1.3;cursor:pointer;white-space:nowrap;flex-shrink:0}',
      '.btn-add-person:hover{background:#bbf7d0}',
      '.btn-add-person:disabled{opacity:.55;cursor:not-allowed}',
      '.ub-saran-wrap{grid-column:1 / -1;margin-top:4px;margin-bottom:2px;font-size:12px}',
      '.ub-saran-wrap.is-add{margin-top:-3px;margin-bottom:0}',
      '.ub-saran-box{border-radius:10px;padding:7px 9px;line-height:1.35}',
      '.ub-saran-box.is-exact{background:#ecfdf5;border:1px solid #86efac;color:#166534;font-weight:700}',
      '.ub-saran-box.is-warn{background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-weight:700}',
      '.ub-saran-box.is-list{background:#f8faf9;border:1px solid #e5ebe7;color:#4b5563}',
      '.ub-saran-box.is-info{background:#f3f4f6;border:1px solid #e5e7eb;color:#4b5563;font-weight:600}',
      '.ub-saran-title{font-size:11px;font-weight:800;margin-bottom:5px;display:block}',
      '.ub-saran-chips{display:flex;flex-wrap:wrap;gap:6px}',
      '.ub-saran-chip{background:#fff;color:#15803d;border:1px solid #86efac;border-radius:99px;padding:4px 10px;font-size:11.5px;font-weight:700;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ub-saran-chip:hover{background:#dcfce7}',
      '.ub-saran-chip.is-warn{color:#92400e;border-color:#fbbf24}',
      '.ub-saran-chip.is-warn:hover{background:#fef3c7}',
      '.ub-saran-chip:disabled{opacity:.55;cursor:not-allowed}',
      '.ub-saran-clear{background:#fff;color:#166534;border:1px solid #86efac;border-radius:7px;padding:2px 7px;font-size:11px;font-weight:800;margin-left:6px;cursor:pointer}',
      '#ub-konf-dobel{z-index:2000}',
      '#ub-konf-dobel .ub-konf-desc{font-size:13px;color:#374151;line-height:1.45;margin:0 0 10px}',
      '#ub-konf-dobel .ub-konf-list{display:flex;flex-direction:column;gap:7px;margin-top:8px}',
      '#ub-konf-dobel .ub-konf-btn{width:100%;padding:10px 12px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;border:none;text-align:center}',
      '#ub-konf-dobel .ub-konf-merge{background:#059669;color:#fff}',
      '#ub-konf-dobel .ub-konf-new{background:#fef3c7;color:#92400e;border:1px solid #fcd34d}',
      '#ub-konf-dobel .ub-konf-cancel{background:#f3f4f6;color:#374151}'
    ].join('\n');
    document.head.appendChild(st);
  }

  const elAddSaran = document.createElement('div');
  elAddSaran.className = 'ub-saran-wrap is-add';
  elNama.insertAdjacentElement('afterend', elAddSaran);

  let elEditSaran = null;
  if (elEditNama) {
    elEditNama.setAttribute('autocomplete', 'off');
    elEditSaran = document.createElement('div');
    elEditSaran.className = 'ub-saran-wrap';
    elEditNama.insertAdjacentElement('afterend', elEditSaran);
  }

  const elKonfModal = document.createElement('div');
  elKonfModal.className = 'modal';
  elKonfModal.id = 'ub-konf-dobel';
  elKonfModal.setAttribute('role', 'dialog');
  elKonfModal.setAttribute('aria-modal', 'true');
  elKonfModal.setAttribute('aria-label', 'Cegah Nama Dobel');
  const elKonfBox = document.createElement('div');
  elKonfBox.className = 'modal-box';
  const elKonfTitle = document.createElement('h3');
  elKonfTitle.textContent = 'Mirip Nama yang Sudah Ada';
  const elKonfDesc = document.createElement('p');
  elKonfDesc.className = 'ub-konf-desc';
  const elKonfList = document.createElement('div');
  elKonfList.className = 'ub-konf-list';
  elKonfBox.append(elKonfTitle, elKonfDesc, elKonfList);
  elKonfModal.appendChild(elKonfBox);
  document.body.appendChild(elKonfModal);

  let konfCallback = null;
  function tutupKonfirmasiDobel() {
    elKonfModal.classList.remove('show');
    elKonfList.replaceChildren();
    konfCallback = null;
  }

  function bukaKonfirmasiDobel(namaBaru, daftarMirip, onPilih) {
    elKonfDesc.textContent = `Nama "${namaBaru}" mirip dengan pelanggan yang sudah tercatat. Pilih gabung agar tidak muncul 2 kartu dobel:`;
    elKonfList.replaceChildren();
    konfCallback = onPilih;

    for (const c of daftarMirip) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ub-konf-btn ub-konf-merge';
      btn.disabled = busy;
      btn.textContent = `Gabung ke "${formatLabelKandidat(c)}"`;
      btn.addEventListener('click', () => {
        const cb = konfCallback;
        tutupKonfirmasiDobel();
        if (cb) cb(c.nama);
      });
      elKonfList.appendChild(btn);
    }

    const btnBaru = document.createElement('button');
    btnBaru.type = 'button';
    btnBaru.className = 'ub-konf-btn ub-konf-new';
    btnBaru.disabled = busy;
    btnBaru.textContent = `Tetap "${namaBaru}" (orang berbeda)`;
    btnBaru.addEventListener('click', () => {
      const cb = konfCallback;
      tutupKonfirmasiDobel();
      if (cb) cb(namaBaru);
    });

    const btnBatal = document.createElement('button');
    btnBatal.type = 'button';
    btnBatal.className = 'ub-konf-btn ub-konf-cancel';
    btnBatal.textContent = 'Batal';
    btnBatal.addEventListener('click', () => {
      const cb = konfCallback;
      tutupKonfirmasiDobel();
      if (cb) cb(null);
    });

    elKonfList.append(btnBaru, btnBatal);
    elKonfModal.classList.add('show');
  }

  elKonfModal.addEventListener('click', (e) => {
    if (e.target === elKonfModal) {
      const cb = konfCallback;
      tutupKonfirmasiDobel();
      if (cb) cb(null);
    }
  });

  function perbaruiSaranNama(mode) {
    const isEdit = mode === 'edit';
    const inp = isEdit ? elEditNama : elNama;
    const container = isEdit ? elEditSaran : elAddSaran;
    if (!inp || !container) return;

    container.replaceChildren();
    const rawVal = inp.value;
    const ik = normKey(rawVal);

    if (!ik) {
      const aktif = Array.from(cardRefs.values()).slice(0, MAX_CHIPS_AKTIF);
      if (!aktif.length) return;
      const box = document.createElement('div');
      box.className = 'ub-saran-box is-list';
      const ttl = document.createElement('span');
      ttl.className = 'ub-saran-title';
      ttl.textContent = 'Pilih cepat pelanggan aktif:';
      const chips = document.createElement('div');
      chips.className = 'ub-saran-chips';
      for (const ref of aktif) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ub-saran-chip';
        chip.disabled = busy;
        chip.textContent = ref.namaDisplay;
        chip.addEventListener('click', () => {
          if (busy) return;
          inp.value = ref.namaDisplay;
          if (!isEdit) prefilledFromCard = true;
          perbaruiSaranNama(mode);
          if (!isEdit) elDaftarBarang.querySelector('.inp-barang')?.focus();
        });
        chips.appendChild(chip);
      }
      box.append(ttl, chips);
      container.appendChild(box);
      return;
    }

    if (isEdit && editOrigKey && ik === editOrigKey) {
      const miripLain = cariKandidatNama(rawVal, editOrigKey).mirip;
      if (miripLain.length === 0) {
        const box = document.createElement('div');
        box.className = 'ub-saran-box is-info';
        box.textContent = `Tetap di kartu ${editOrigNama || titleCase(rawVal)}.`;
        container.appendChild(box);
        return;
      }
      const box = document.createElement('div');
      box.className = 'ub-saran-box is-warn';
      const ttl = document.createElement('span');
      ttl.className = 'ub-saran-title';
      ttl.textContent = '⚠ Mirip nama lain (ketuk jika orang yang sama):';
      const chips = document.createElement('div');
      chips.className = 'ub-saran-chips';
      for (const c of miripLain) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ub-saran-chip is-warn';
        chip.disabled = busy;
        chip.textContent = `Pakai: ${formatLabelKandidat(c)}`;
        chip.addEventListener('click', () => {
          if (busy) return;
          inp.value = c.nama;
          perbaruiSaranNama('edit');
        });
        chips.appendChild(chip);
      }
      box.append(ttl, chips);
      container.appendChild(box);
      return;
    }

    const excludeKey = (isEdit && editOrigKey && editOrigCount <= 1) ? editOrigKey : null;
    const { exact, mirip } = cariKandidatNama(rawVal, excludeKey);
    if (exact) {
      const box = document.createElement('div');
      box.className = 'ub-saran-box is-exact';
      const span = document.createElement('span');
      span.textContent = `✓ Akan digabung ke kartu ${formatLabelKandidat(exact)}`;
      box.appendChild(span);
      if (!isEdit) {
        const btnGanti = document.createElement('button');
        btnGanti.type = 'button';
        btnGanti.className = 'ub-saran-clear';
        btnGanti.disabled = busy;
        btnGanti.textContent = 'Ganti';
        btnGanti.addEventListener('click', () => {
          if (busy) return;
          elNama.value = '';
          prefilledFromCard = false;
          perbaruiSaranNama('add');
          elNama.focus();
        });
        box.appendChild(btnGanti);
      }
      container.appendChild(box);
      return;
    }

    if (mirip.length > 0) {
      const box = document.createElement('div');
      box.className = 'ub-saran-box is-warn';
      const ttl = document.createElement('span');
      ttl.className = 'ub-saran-title';
      ttl.textContent = '⚠ Mirip dengan nama yang sudah ada (ketuk untuk gabung):';
      const chips = document.createElement('div');
      chips.className = 'ub-saran-chips';
      for (const c of mirip) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ub-saran-chip is-warn';
        chip.disabled = busy;
        chip.textContent = `Pakai: ${formatLabelKandidat(c)}`;
        chip.addEventListener('click', () => {
          if (busy) return;
          inp.value = c.nama;
          if (!isEdit) prefilledFromCard = true;
          perbaruiSaranNama(mode);
          if (!isEdit) elDaftarBarang.querySelector('.inp-barang')?.focus();
        });
        chips.appendChild(chip);
      }
      box.append(ttl, chips);
      container.appendChild(box);
    }
  }

  async function cariRemoteMirip(rawNama) {
    if (!hasMoreCards || !boleh) return;
    const nk = normKey(rawNama);
    if (nk.length < 2) return;
    const words = nk.split(' ').filter((w) => w.length >= 3 && !STOP_KATA.has(w));
    const kataCari = words[0] || nk.split(' ')[0];
    if (!kataCari || kataCari.length < 2) return;
    const escaped = kataCari.replace(/[\\%_]/g, '\\$&');
    try {
      pastikanDb();
      const { data, error } = await db
        .from(TABLE_NAME)
        .select('nama')
        .eq('status', 'Belum Lunas')
        .ilike('nama', `%${escaped}%`)
        .limit(30);
      if (error || !Array.isArray(data)) return;
      for (const r of data) {
        const nm = titleCase(r?.nama || '');
        const rk = normKey(nm);
        if (!rk || cardRefs.has(rk) || remoteNames.has(rk)) continue;
        remoteNames.set(rk, { key: rk, nama: nm, totalCatatan: null, sisa: null });
      }
    } catch (_) {
      // Abaikan gangguan jaringan pencarian tambahan
    }
  }

  function jadwalkanCekRemote(mode, val) {
    if (!hasMoreCards) return;
    if (saranTimer) clearTimeout(saranTimer);
    const ticket = ++saranVersion;
    saranTimer = setTimeout(async () => {
      if (mode === 'edit' && (!elModalEdit || !elModalEdit.classList.contains('show'))) return;
      await cariRemoteMirip(val);
      if (ticket === saranVersion) perbaruiSaranNama(mode);
    }, 260);
  }

  function wibSekarang() {
    const p = U.getWibParts();
    return { tanggal: `${p.year}-${p.month}-${p.day}`, jam: `${p.hour}:${p.minute}` };
  }

  function fmtTgl(val) {
    return val ? String(val).trim().slice(0, 10) : '';
  }

  function fmtJam(val) {
    return val ? String(val).trim().slice(0, 5) : '';
  }

  function isValidJam(val) {
    return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(val || '').trim());
  }

  function fmtTglJam(tglVal, jamVal) {
    const t = fmtTgl(tglVal);
    const j = fmtJam(jamVal);
    if (!t) return '-';
    const p = t.split('-');
    const dmy = p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : t;
    return j ? `${dmy} • ${j}` : dmy;
  }

  function hitungHari(tglAwal, tglAkhir) {
    const a = fmtTgl(tglAwal);
    const b = fmtTgl(tglAkhir);
    if (!a || !b) return 0;
    const msA = Date.parse(a + 'T00:00:00Z');
    const msB = Date.parse(b + 'T00:00:00Z');
    if (isNaN(msA) || isNaN(msB)) return 0;
    return Math.max(0, Math.round((msB - msA) / 86400000));
  }

  function pastikanDb() {
    if (typeof db === 'undefined' || !db || typeof db.from !== 'function') {
      throw new Error('Koneksi database belum siap.');
    }
  }

  function syncBodyLock() {
    const adaTerbuka =
      (elPanel && elPanel.classList.contains('ub-modal-open')) ||
      document.querySelector('.ub-open');
    if (adaTerbuka) document.body.classList.add('ub-modal-locked');
    else document.body.classList.remove('ub-modal-locked');
  }

  // --- Form Multi-Barang Hutang (DOM Murni) ---
  function buatBarisBarang() {
    const box = document.createElement('div');
    box.className = 'item-box';

    const head = document.createElement('div');
    head.className = 'item-head-row';
    const badge = document.createElement('span');
    badge.className = 'item-badge';
    badge.textContent = 'Barang #1';
    const btnDel = document.createElement('button');
    btnDel.type = 'button';
    btnDel.className = 'btn-del-row';
    btnDel.textContent = 'Hapus';
    head.append(badge, btnDel);

    const fields = document.createElement('div');
    fields.className = 'item-fields';
    const inpBarang = document.createElement('input');
    inpBarang.type = 'text';
    inpBarang.className = 'inp-barang';
    inpBarang.placeholder = 'Nama barang (cth: Beras)';
    inpBarang.maxLength = MAX_KET_LEN;
    inpBarang.autocomplete = 'off';
    const inpHarga = document.createElement('input');
    inpHarga.type = 'number';
    inpHarga.className = 'inp-harga';
    inpHarga.placeholder = 'Harga (Rp)';
    inpHarga.min = '1';
    inpHarga.step = 'any';
    inpHarga.inputMode = 'decimal';
    fields.append(inpBarang, inpHarga);

    box.append(head, fields);
    return box;
  }

  function perbaruiNomorBarang() {
    const boxes = elDaftarBarang.querySelectorAll('.item-box');
    boxes.forEach((box, idx) => {
      const b = box.querySelector('.item-badge');
      if (b) b.textContent = `Barang #${idx + 1}`;
      const btnDel = box.querySelector('.btn-del-row');
      if (btnDel) btnDel.style.display = boxes.length > 1 ? 'inline-block' : 'none';
    });
  }

  function hitungTotalFormHutang() {
    const boxes = elDaftarBarang.querySelectorAll('.item-box');
    let total = 0;
    boxes.forEach((box) => {
      total += Number(box.querySelector('.inp-harga')?.value) || 0;
    });
    if (elTotalFormHutang) elTotalFormHutang.textContent = U.formatRp(total);
  }

  function tambahBarisBarang(autoFocus = false) {
    const box = buatBarisBarang();
    elDaftarBarang.appendChild(box);
    perbaruiNomorBarang();
    if (autoFocus) box.querySelector('.inp-barang')?.focus();
  }

  function resetFormBarang() {
    elDaftarBarang.replaceChildren();
    tambahBarisBarang(false);
    if (elTotalFormHutang) elTotalFormHutang.textContent = 'Rp 0';
  }

  // --- Busy Lock ---
  function setBusy(state) {
    busy = state;
    if (elBtnSimpan) {
      elBtnSimpan.disabled = state;
      elBtnSimpan.textContent = state ? 'Menyimpan...' : 'Simpan';
    }
    if (elBtnTambahBarang) elBtnTambahBarang.disabled = state;
    elDaftarBarang.querySelectorAll('input, button').forEach((el) => {
      el.disabled = state;
    });
    if (elNama) elNama.disabled = state;
    document.querySelectorAll('.modal button, .actions button, .row-r-act button, .btn-add-person, .ub-saran-chip, .ub-saran-clear').forEach((b) => {
      b.disabled = state;
    });
  }

  // --- Helper Tampilan List & Sentinel ---
  function updateRingkasanDOM() {
    if (elTotalHutang) elTotalHutang.textContent = U.formatRp(totalHutang);
    if (elTotalOrang) elTotalOrang.textContent = totalOrang + ' Orang';
  }

  function tampilkanPesanList(teks, tampilkanRetry = false) {
    cardRefs.clear();
    elSentinel.remove();
    const wrap = document.createElement('div');
    wrap.className = 'empty';
    wrap.textContent = teks;
    if (tampilkanRetry) {
      const br = document.createElement('br');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = 'margin-top:8px;background:#fff;border:1px solid #d1d5db;border-radius:8px;padding:6px 14px;font-size:12px;color:#065f46;font-weight:600;cursor:pointer;';
      btn.textContent = 'Coba lagi';
      btn.addEventListener('click', () => muatData());
      wrap.append(br, btn);
    }
    elList.replaceChildren(wrap);
  }

  function setSentinel(mode) {
    elSentinel.replaceChildren();
    if (mode === 'hidden') {
      elSentinel.remove();
      return;
    }
    if (elSentinel.parentNode !== elList) elList.appendChild(elSentinel);
    if (mode === 'loading') {
      elSentinel.textContent = 'Memuat pelanggan berikutnya...';
    } else if (mode === 'more') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ub-more-cards-btn';
      btn.style.cssText = 'background:#fff;border:1px solid #d1d5db;border-radius:8px;padding:6px 14px;font-size:12px;color:#065f46;font-weight:600;cursor:pointer;';
      btn.textContent = 'Muat pelanggan berikutnya';
      elSentinel.appendChild(btn);
    } else if (mode === 'error') {
      const span = document.createElement('span');
      span.textContent = 'Gagal memuat data tambahan. ';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ub-more-cards-btn';
      btn.style.cssText = 'background:#fff;border:1px solid #fca5a5;border-radius:8px;padding:4px 10px;font-size:12px;color:#b91c1c;font-weight:600;cursor:pointer;';
      btn.textContent = 'Coba lagi';
      elSentinel.append(span, btn);
    }
  }

  function resetObserver() {
    if (sentinelObserver) {
      sentinelObserver.disconnect();
      sentinelObserver = null;
    }
    if (!('IntersectionObserver' in window)) return;
    sentinelObserver = new IntersectionObserver((entries) => {
      if (!boleh || !hasMoreCards || loadingMoreCards || busy) return;
      if (entries.some((e) => e.isIntersecting)) {
        muatHalamanKartuBerikutnya();
      }
    }, { root: null, rootMargin: '250px 0px', threshold: 0 });
    sentinelObserver.observe(elSentinel);
  }

  // --- Pembuat Kartu & Baris Rincian (DOM Murni, Bebas XSS) ---
  function buatElemenKartu(card, hariIniWib) {
    const key = String(card.norm_key);
    const namaTampil = titleCase(card.nama_terakhir || key);
    const totalCatatan = Number(card.total_catatan) || 0;
    const sisa = Math.max(0, Number(card.sisa) || 0);
    const tglAcuan = fmtTgl(card.tgl_acuan);
    const hari = hitungHari(tglAcuan, hariIniWib);
    const daftarBarang = String(card.daftar_barang || '').trim();
    const isOpen = openRiwayat.has(key);

    const itemEl = document.createElement('div');
    itemEl.className = 'item';

    const head = document.createElement('div');
    head.className = 'item-head';

    const left = document.createElement('div');
    const divNamaRow = document.createElement('div');
    divNamaRow.className = 'nama-row';
    const divNama = document.createElement('div');
    divNama.className = 'nama';
    divNama.textContent = namaTampil;
    const btnAddPerson = document.createElement('button');
    btnAddPerson.type = 'button';
    btnAddPerson.className = 'btn-add-person';
    btnAddPerson.dataset.key = key;
    btnAddPerson.disabled = busy;
    btnAddPerson.textContent = '+ Tambah';
    btnAddPerson.setAttribute('aria-label', `Tambah hutang untuk ${namaTampil}`);
    divNamaRow.append(divNama, btnAddPerson);
    left.appendChild(divNamaRow);

    if (daftarBarang) {
      const divBrg = document.createElement('div');
      divBrg.className = 'barang-list';
      divBrg.textContent = '📦 ' + daftarBarang;
      left.appendChild(divBrg);
    }

    const divMeta = document.createElement('div');
    divMeta.className = 'meta';
    const jamAcuan = card.last_jam || card.jam_acuan || card.jam || '';
    const tglTampil = card.last_tgl ? fmtTgl(card.last_tgl) : tglAcuan;
    divMeta.textContent = `${totalCatatan} catatan • ${fmtTglJam(tglTampil, jamAcuan)} • ${hari}\u00A0hari`;
    left.appendChild(divMeta);

    const right = document.createElement('div');
    const divSisa = document.createElement('div');
    divSisa.className = 'sisa';
    divSisa.textContent = U.formatRp(sisa);
    const badgeWrap = document.createElement('div');
    badgeWrap.style.textAlign = 'right';
    const badge = document.createElement('span');
    badge.className = 'badge b-belum';
    badge.textContent = 'Belum Lunas';
    badgeWrap.appendChild(badge);
    right.append(divSisa, badgeWrap);

    head.append(left, right);

    const actions = document.createElement('div');
    actions.className = 'actions';
    const btnLunas = document.createElement('button');
    btnLunas.type = 'button';
    btnLunas.className = 'btn-lunas';
    btnLunas.dataset.key = key;
    btnLunas.disabled = busy;
    btnLunas.textContent = 'Tandai Lunas';

    const btnDetail = document.createElement('button');
    btnDetail.type = 'button';
    btnDetail.className = 'btn-detail';
    btnDetail.dataset.key = key;
    btnDetail.disabled = busy;
    btnDetail.textContent = isOpen ? 'Tutup Rincian' : `Rincian (${totalCatatan})`;
    actions.append(btnLunas, btnDetail);

    const riwayatEl = document.createElement('div');
    riwayatEl.className = isOpen ? 'riwayat open' : 'riwayat';
    const rowsEl = document.createElement('div');
    const footEl = document.createElement('div');
    footEl.style.cssText = 'text-align:center;font-size:12px;color:#6b7280;padding-top:6px;';
    riwayatEl.append(rowsEl, footEl);

    itemEl.append(head, actions, riwayatEl);

    cardRefs.set(key, {
      el: itemEl,
      btnDetail,
      riwayatEl,
      rowsEl,
      footEl,
      totalCatatan,
      sisa,
      namaDisplay: namaTampil
    });
    return itemEl;
  }

  function buatElemenRowRincian(item, key) {
    const row = document.createElement('div');
    row.className = 'row-r';

    const info = document.createElement('div');
    info.className = 'row-r-info';

    const bHarga = document.createElement('b');
    bHarga.textContent = U.formatRp(item.jumlah);
    info.appendChild(bHarga);

    if (item.ket) {
      info.appendChild(document.createTextNode(' • ' + item.ket));
    }
    if (item.status === 'Lunas') {
      info.appendChild(document.createTextNode(' (Lunas)'));
    }

    info.appendChild(document.createElement('br'));
    const spanTgl = document.createElement('span');
    spanTgl.style.color = '#6b7280';
    spanTgl.textContent = fmtTglJam(item.tanggal, item.jam);
    info.appendChild(spanTgl);

    const act = document.createElement('div');
    act.className = 'row-r-act';

    const btnEdit = document.createElement('button');
    btnEdit.type = 'button';
    btnEdit.className = 'btn-edit btn-mini';
    btnEdit.dataset.key = key;
    btnEdit.dataset.id = String(item.id);
    btnEdit.disabled = busy;
    btnEdit.textContent = 'Edit';

    const btnDel = document.createElement('button');
    btnDel.type = 'button';
    btnDel.className = 'btn-del btn-mini';
    btnDel.dataset.key = key;
    btnDel.dataset.id = String(item.id);
    btnDel.disabled = busy;
    btnDel.textContent = 'Hapus';

    act.append(btnEdit, btnDel);
    row.append(info, act);
    return row;
  }

  function setFooterRincian(ref, key, mode) {
    ref.footEl.replaceChildren();
    if (mode === 'hidden') return;
    if (mode === 'loading') {
      ref.footEl.textContent = 'Memuat rincian...';
    } else if (mode === 'empty') {
      ref.footEl.textContent = 'Tidak ada rincian.';
    } else if (mode === 'more') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ub-more-detail-btn';
      btn.dataset.key = key;
      btn.style.cssText = 'background:#fff;border:1px solid #d1d5db;border-radius:8px;padding:5px 12px;font-size:12px;color:#065f46;font-weight:600;cursor:pointer;';
      btn.textContent = 'Muat rincian lainnya';
      ref.footEl.appendChild(btn);
    } else if (mode === 'error') {
      const span = document.createElement('span');
      span.textContent = 'Gagal memuat rincian. ';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ub-more-detail-btn';
      btn.dataset.key = key;
      btn.style.cssText = 'background:#fff;border:1px solid #fca5a5;border-radius:8px;padding:4px 10px;font-size:12px;color:#b91c1c;font-weight:600;cursor:pointer;';
      btn.textContent = 'Coba lagi';
      ref.footEl.append(span, btn);
    }
  }

  // --- Query Supabase ---
  async function ambilRingkasan() {
    pastikanDb();
    const { data, error } = await db.rpc('ringkasan_hutang');
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      total_orang: Number(row?.total_orang) || 0,
      total_hutang: bulat2(row?.total_hutang)
    };
  }

  async function ambilKartuPage(cursor) {
    pastikanDb();
    const { data, error } = await db.rpc('daftar_hutang_orang', {
      p_limit: PAGE_CARDS + 1,
      p_cursor_tgl: cursor ? cursor.tgl : null,
      p_cursor_jam: cursor ? cursor.jam : null,
      p_cursor_key: cursor ? cursor.key : null
    });
    if (error) throw error;
    const arr = Array.isArray(data) ? data : [];
    const adaLagi = arr.length > PAGE_CARDS;
    const rows = adaLagi ? arr.slice(0, PAGE_CARDS) : arr;
    return { rows, hasMore: adaLagi };
  }

  async function ambilRincianPage(key, cursor) {
    pastikanDb();
    const { data, error } = await db.rpc('rincian_hutang_orang', {
      p_norm_key: key,
      p_limit: PAGE_DETAIL + 1,
      p_cursor_tgl: cursor ? cursor.tgl : null,
      p_cursor_jam: cursor ? cursor.jam : null,
      p_cursor_id: cursor ? cursor.id : null
    });
    if (error) throw error;
    const arr = Array.isArray(data) ? data : [];
    const adaLagi = arr.length > PAGE_DETAIL;
    const rows = adaLagi ? arr.slice(0, PAGE_DETAIL) : arr;
    return { rows, hasMore: adaLagi };
  }

  function appendKartu(rows) {
    if (!rows.length) return;
    const hariIniWib = wibSekarang().tanggal;
    const frag = document.createDocumentFragment();
    for (const card of rows) {
      const key = String(card.norm_key);
      if (cardRefs.has(key)) continue;
      frag.appendChild(buatElemenKartu(card, hariIniWib));
    }
    const anchor = elSentinel.parentNode === elList ? elSentinel : null;
    if (anchor) elList.insertBefore(frag, anchor);
    else elList.appendChild(frag);
  }

  async function muatData() {
    if (!boleh) return;
    const ticket = ++loadVersion;
    loadingMoreCards = false;
    hasMoreCards = false;
    cardCursor = null;
    cardRefs.clear();
    rincianState.clear();
    remoteNames.clear();
    setSentinel('hidden');
    tampilkanPesanList('Memuat catatan...');

    try {
      const [ringkasan, page] = await Promise.all([
        ambilRingkasan(),
        ambilKartuPage(null)
      ]);
      if (!boleh || ticket !== loadVersion) return;

      totalOrang = ringkasan.total_orang;
      totalHutang = ringkasan.total_hutang;
      updateRingkasanDOM();

      elList.replaceChildren();
      if (!page.rows.length) {
        openRiwayat.clear();
        perbaruiSaranNama('add');
        tampilkanPesanList('Belum ada catatan');
        return;
      }

      hasMoreCards = page.hasMore;
      const last = page.rows[page.rows.length - 1];
      cardCursor = { tgl: fmtTgl(last.last_tgl), jam: String(last.last_jam || '00:00:00'), key: String(last.norm_key) };
      appendKartu(page.rows);

      setSentinel(hasMoreCards ? 'more' : 'hidden');
      if (hasMoreCards) resetObserver();
      perbaruiSaranNama('add');
      if (elModalEdit && elModalEdit.classList.contains('show')) perbaruiSaranNama('edit');

      // Buka ulang hanya rincian yang sedang terbuka & tampil di halaman aktif
      let reopened = 0;
      for (const key of Array.from(openRiwayat)) {
        if (cardRefs.has(key) && reopened < 5) {
          reopened++;
          muatRincianOrang(key, true);
        } else if (!cardRefs.has(key)) {
          openRiwayat.delete(key);
        }
      }
    } catch (err) {
      if (!boleh || ticket !== loadVersion) return;
      totalOrang = 0;
      totalHutang = 0;
      updateRingkasanDOM();
      tampilkanPesanList('Gagal memuat: ' + (err && err.message ? err.message : 'Cek koneksi internet.'), true);
    }
  }

  async function muatHalamanKartuBerikutnya() {
    if (!boleh || !hasMoreCards || loadingMoreCards || busy) return;
    const ticket = loadVersion;
    loadingMoreCards = true;
    setSentinel('loading');

    try {
      const page = await ambilKartuPage(cardCursor);
      if (!boleh || ticket !== loadVersion) return;

      hasMoreCards = page.hasMore;
      if (page.rows.length) {
        const last = page.rows[page.rows.length - 1];
        cardCursor = { tgl: fmtTgl(last.last_tgl), jam: String(last.last_jam || '00:00:00'), key: String(last.norm_key) };
        appendKartu(page.rows);
      }
      setSentinel(hasMoreCards ? 'more' : 'hidden');
    } catch (_) {
      if (!boleh || ticket !== loadVersion) return;
      setSentinel('error');
    } finally {
      if (ticket === loadVersion) loadingMoreCards = false;
    }
  }

  async function muatRincianOrang(key, reset = false) {
    const ref = cardRefs.get(key);
    if (!boleh || !ref) return;

    let st = rincianState.get(key);
    if (!st) {
      st = { loaded: false, loading: false, hasMore: false, cursor: null, items: new Map(), version: 0 };
      rincianState.set(key, st);
    }
    if (st.loading) return;
    if (!reset && !st.hasMore) return;

    const listTicket = loadVersion;
    const detTicket = ++st.version;
    st.loading = true;

    if (reset) {
      st.items.clear();
      st.cursor = null;
      st.hasMore = false;
      ref.rowsEl.replaceChildren();
    }
    setFooterRincian(ref, key, 'loading');

    try {
      const page = await ambilRincianPage(key, reset ? null : st.cursor);
      if (!boleh || listTicket !== loadVersion || detTicket !== st.version) return;
      if (!cardRefs.has(key)) return;

      st.loaded = true;
      st.hasMore = page.hasMore;

      const frag = document.createDocumentFragment();
      for (const r of page.rows) {
        const id = String(r.id);
        if (st.items.has(id)) continue;
        const item = {
          id,
          nama: String(r.nama || ''),
          jumlah: Number(r.jumlah) || 0,
          tanggal: fmtTgl(r.tanggal),
          jam: fmtJam(r.jam),
          jam_sort: String(r.jam_sort || '00:00:00'),
          ket: String(r.ket || ''),
          status: String(r.status || 'Belum Lunas')
        };
        st.items.set(id, item);
        frag.appendChild(buatElemenRowRincian(item, key));
      }
      ref.rowsEl.appendChild(frag);

      if (page.rows.length) {
        const last = page.rows[page.rows.length - 1];
        st.cursor = {
          tgl: fmtTgl(last.tanggal),
          jam: String(last.jam_sort || '00:00:00'),
          id: Number(last.id)
        };
      }

      if (st.items.size === 0) setFooterRincian(ref, key, 'empty');
      else setFooterRincian(ref, key, st.hasMore ? 'more' : 'hidden');
    } catch (_) {
      if (!boleh || listTicket !== loadVersion || detTicket !== st.version) return;
      setFooterRincian(ref, key, 'error');
    } finally {
      if (detTicket === st.version) st.loading = false;
    }
  }

  function toggleRiwayat(key) {
    const ref = cardRefs.get(key);
    if (!ref) return;
    if (openRiwayat.has(key)) {
      openRiwayat.delete(key);
      ref.riwayatEl.classList.remove('open');
      ref.btnDetail.textContent = `Rincian (${ref.totalCatatan})`;
    } else {
      openRiwayat.add(key);
      ref.riwayatEl.classList.add('open');
      ref.btnDetail.textContent = 'Tutup Rincian';
      const st = rincianState.get(key);
      if (!st || !st.loaded) muatRincianOrang(key, true);
    }
  }

  // --- Operasi Tulis (Supabase) ---
  async function simpanPerubahan(fnQuery, done) {
    if (busy || !boleh) return;
    setBusy(true);
    try {
      pastikanDb();
      const res = await fnQuery();
      if (res && res.error) throw res.error;
      if (done) done(res);
      await muatData();
    } catch (err) {
      alert(err && err.message ? err.message : 'Gagal menyimpan.');
    } finally {
      setBusy(false);
    }
  }

  function eksekusiSimpan(namaFinal, rows) {
    const finalRows = rows.map((r) => ({ ...r, nama: namaFinal }));
    simpanPerubahan(
      () => db.from(TABLE_NAME).insert(finalRows).select('id'),
      () => {
        openRiwayat.add(normKey(namaFinal));
        elNama.value = '';
        prefilledFromCard = false;
        resetFormBarang();
        perbaruiSaranNama('add');
        closeModal(true);
      }
    );
  }

  async function simpan() {
    if (!boleh || busy || checkingMirip) return;
    const namaInput = titleCase(elNama.value);
    const now = wibSekarang();

    if (!namaInput) {
      alert('Nama pelanggan wajib diisi');
      elNama.focus();
      return;
    }
    if (namaInput.length > MAX_NAMA_LEN) {
      alert(`Nama pelanggan maksimal ${MAX_NAMA_LEN} karakter`);
      elNama.focus();
      return;
    }
    if (!U.isValidTanggalIso(now.tanggal) || !isValidJam(now.jam)) {
      return alert('Tanggal dan jam wajib diisi');
    }

    const boxes = Array.from(elDaftarBarang.querySelectorAll('.item-box'));
    const rows = [];
    for (let i = 0; i < boxes.length; i++) {
      const inpBarang = boxes[i].querySelector('.inp-barang');
      const inpHarga = boxes[i].querySelector('.inp-harga');
      const barang = String(inpBarang?.value || '').trim();
      const rawHarga = String(inpHarga?.value ?? '').trim();
      const harga = Number(rawHarga);

      if (!barang) {
        alert(`Nama barang pada Barang #${i + 1} wajib diisi`);
        inpBarang?.focus();
        return;
      }
      if (barang.length > MAX_KET_LEN) {
        alert(`Nama barang pada Barang #${i + 1} maksimal ${MAX_KET_LEN} karakter`);
        inpBarang?.focus();
        return;
      }
      if (rawHarga === '' || !Number.isFinite(harga) || harga <= 0 || harga > MAX_NUMERIC) {
        alert(`Harga pada Barang #${i + 1} harus lebih dari 0`);
        inpHarga?.focus();
        return;
      }

      rows.push({
        nama: namaInput,
        jumlah: bulat2(harga),
        tanggal: now.tanggal,
        jam: now.jam,
        ket: barang,
        status: 'Belum Lunas'
      });
    }

    if (hasMoreCards) {
      checkingMirip = true;
      if (elBtnSimpan) elBtnSimpan.disabled = true;
      try {
        await cariRemoteMirip(namaInput);
      } finally {
        checkingMirip = false;
        if (elBtnSimpan && !busy) elBtnSimpan.disabled = false;
      }
    }

    const hasilCari = cariKandidatNama(namaInput, null);
    if (hasilCari.exact) {
      eksekusiSimpan(hasilCari.exact.nama, rows);
      return;
    }
    if (hasilCari.mirip.length > 0) {
      bukaKonfirmasiDobel(namaInput, hasilCari.mirip, (pilihanNama) => {
        if (!pilihanNama) return;
        eksekusiSimpan(pilihanNama, rows);
      });
      return;
    }
    eksekusiSimpan(namaInput, rows);
  }

  function lunasSemua(key) {
    if (!boleh || busy) return;
    const ref = cardRefs.get(key);
    const labelNama = ref ? ref.namaDisplay : titleCase(key);
    const infoJml = ref ? `${ref.totalCatatan} catatan ` : '';
    const infoSisa = ref ? ` sebesar ${U.formatRp(ref.sisa)}` : '';
    if (!confirm(`Lunasi dan hapus permanen ${infoJml}hutang ${labelNama}${infoSisa}?`)) return;

    simpanPerubahan(
      () => db.rpc('lunas_semua_hutang_orang', { p_norm_key: key }),
      () => openRiwayat.delete(key)
    );
  }

  function hapusSatu(key, id) {
    if (!boleh || busy) return;
    if (!/^\d+$/.test(String(id))) return;
    if (!confirm('Hapus catatan transaksi ini?')) return;

    simpanPerubahan(
      async () => {
        const res = await db.from(TABLE_NAME).delete().eq('id', Number(id)).select('id');
        if (res.error) return res;
        if (!Array.isArray(res.data) || res.data.length === 0) {
          throw new Error('Catatan sudah tidak ada, data akan dimuat ulang.');
        }
        return res;
      },
      null
    );
  }

  function bukaEdit(key, id) {
    if (busy || !elModalEdit) return;
    const st = rincianState.get(key);
    const item = st ? st.items.get(String(id)) : null;
    if (!item) return;
    const ref = cardRefs.get(key);
    editOrigNama = titleCase(item.nama);
    editOrigKey = normKey(item.nama);
    editOrigCount = ref ? ref.totalCatatan : 1;
    elEditId.value = item.id;
    elEditNama.value = editOrigNama;
    elEditJumlah.value = item.jumlah;
    elEditTgl.value = fmtTgl(item.tanggal);
    elEditJam.value = fmtJam(item.jam);
    elEditKet.value = item.ket || '';
    elEditStatus.value = VALID_STATUS.has(item.status) ? item.status : 'Belum Lunas';
    perbaruiSaranNama('edit');
    elModalEdit.classList.add('show');
    if (hasMoreCards) jadwalkanCekRemote('edit', editOrigNama);
  }

  function tutupEdit() {
    if (elModalEdit) elModalEdit.classList.remove('show');
    if (saranTimer) { clearTimeout(saranTimer); saranTimer = null; }
    saranVersion++;
    editOrigKey = null;
    editOrigNama = '';
    editOrigCount = 0;
    if (elEditSaran) elEditSaran.replaceChildren();
  }

  function eksekusiSimpanEdit(id, namaFinal, jumlah, tanggal, jam, ket, status) {
    const oldKey = editOrigKey;
    const oldCount = editOrigCount;
    simpanPerubahan(
      async () => {
        const res = await db
          .from(TABLE_NAME)
          .update({ nama: namaFinal, jumlah: bulat2(jumlah), tanggal, jam, ket, status })
          .eq('id', Number(id))
          .select('id');
        if (res.error) return res;
        if (!Array.isArray(res.data) || res.data.length === 0) {
          throw new Error('Catatan sudah berubah atau terhapus.');
        }
        return res;
      },
      () => {
        const newKey = normKey(namaFinal);
        if (oldKey && newKey !== oldKey && oldCount <= 1) openRiwayat.delete(oldKey);
        if (status === 'Belum Lunas' && newKey) openRiwayat.add(newKey);
        tutupEdit();
      }
    );
  }

  async function simpanEdit() {
    if (!boleh || busy || checkingMirip) return;
    const id = String(elEditId.value || '').trim();
    const namaInput = titleCase(elEditNama.value);
    const rawJumlah = String(elEditJumlah.value ?? '').trim();
    const jumlah = Number(rawJumlah);
    const tanggal = String(elEditTgl.value || '').trim();
    const jam = String(elEditJam.value || '').trim();
    const ket = String(elEditKet.value || '').trim();
    const status = String(elEditStatus.value || '');

    if (!/^\d+$/.test(id)) return alert('ID catatan tidak valid');
    if (!namaInput || namaInput.length > MAX_NAMA_LEN) return alert('Nama pelanggan wajib diisi');
    if (rawJumlah === '' || !Number.isFinite(jumlah) || jumlah <= 0 || jumlah > MAX_NUMERIC) {
      return alert('Jumlah harus lebih dari 0');
    }
    if (!U.isValidTanggalIso(tanggal) || !isValidJam(jam)) {
      return alert('Tanggal dan jam wajib diisi dengan format yang benar');
    }
    if (ket.length > MAX_KET_LEN) return alert(`Keterangan maksimal ${MAX_KET_LEN} karakter`);
    if (!VALID_STATUS.has(status)) return alert('Status tidak valid');

    const inputKey = normKey(namaInput);
    if (editOrigKey && inputKey === editOrigKey) {
      eksekusiSimpanEdit(id, editOrigNama || namaInput, jumlah, tanggal, jam, ket, status);
      return;
    }

    if (hasMoreCards) {
      checkingMirip = true;
      if (elBtnEditSave) elBtnEditSave.disabled = true;
      try {
        await cariRemoteMirip(namaInput);
      } finally {
        checkingMirip = false;
        if (elBtnEditSave && !busy) elBtnEditSave.disabled = false;
      }
    }

    const excludeKey = (editOrigKey && editOrigCount <= 1) ? editOrigKey : null;
    const hasilCari = cariKandidatNama(namaInput, excludeKey);
    if (hasilCari.exact) {
      eksekusiSimpanEdit(id, hasilCari.exact.nama, jumlah, tanggal, jam, ket, status);
      return;
    }
    if (hasilCari.mirip.length > 0) {
      bukaKonfirmasiDobel(namaInput, hasilCari.mirip, (pilihanNama) => {
        if (!pilihanNama) return;
        eksekusiSimpanEdit(id, pilihanNama, jumlah, tanggal, jam, ket, status);
      });
      return;
    }
    eksekusiSimpanEdit(id, namaInput, jumlah, tanggal, jam, ket, status);
  }

  // --- Modal FAB HP ---
  function formBarangKosong() {
    const boxes = elDaftarBarang.querySelectorAll('.item-box');
    if (boxes.length > 1) return false;
    for (const box of boxes) {
      if (String(box.querySelector('.inp-barang')?.value || '').trim()) return false;
      if (String(box.querySelector('.inp-harga')?.value ?? '').trim()) return false;
    }
    return true;
  }

  function tambahUntukOrang(key) {
    if (!boleh || busy) return;
    const ref = cardRefs.get(key);
    if (!ref) return;
    prefilledFromCard = true;
    elNama.value = ref.namaDisplay;
    perbaruiSaranNama('add');
    if (mqMobile.matches && elPanel) {
      elPanel.classList.add('ub-modal-open');
      syncBodyLock();
      if (elPanelCard) elPanelCard.scrollTop = 0;
    } else if (elPanel) {
      try { elPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
    }
    setTimeout(() => {
      if (mqMobile.matches && (!elPanel || !elPanel.classList.contains('ub-modal-open'))) return;
      const firstBarang = elDaftarBarang.querySelector('.inp-barang');
      if (firstBarang) {
        try { firstBarang.focus({ preventScroll: true }); } catch (_) {}
      }
    }, 90);
  }

  function openModal() {
    if (!elPanel || !mqMobile.matches || !boleh) return;
    if (prefilledFromCard && formBarangKosong()) {
      elNama.value = '';
      prefilledFromCard = false;
    }
    perbaruiSaranNama('add');
    elPanel.classList.add('ub-modal-open');
    syncBodyLock();
    if (elPanelCard) elPanelCard.scrollTop = 0;
    if (elNama && !elNama.value) {
      setTimeout(() => {
        if (elPanel.classList.contains('ub-modal-open')) {
          try { elNama.focus({ preventScroll: true }); } catch (_) {}
        }
      }, 80);
    }
  }

  function closeModal(force) {
    if (!elPanel) return;
    if (!force && busy) return;
    if (document.activeElement && elPanel.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    elPanel.classList.remove('ub-modal-open');
    syncBodyLock();
  }

  window.ubOpenHutangModal = openModal;
  window.ubCloseHutangModal = closeModal;

  // --- Gate Login ---
  function setAksesNote(allowed) {
    document.querySelector('.wrap')?.classList.toggle('butuh-login', !allowed);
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

  // --- Event Listeners (Delegation, Tanpa Inline HTML Handler) ---
  if (elBtnTambahBarang) elBtnTambahBarang.addEventListener('click', () => tambahBarisBarang(true));
  if (elBtnSimpan) {
    elBtnSimpan.addEventListener('click', (e) => {
      e.preventDefault();
      simpan();
    });
  }

  elDaftarBarang.addEventListener('input', (e) => {
    if (e.target.matches('.inp-harga')) hitungTotalFormHutang();
  });
  elDaftarBarang.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-del-row');
    if (!btn || busy) return;
    const boxes = elDaftarBarang.querySelectorAll('.item-box');
    if (boxes.length <= 1) return;
    btn.closest('.item-box')?.remove();
    perbaruiNomorBarang();
    hitungTotalFormHutang();
  });

  elNama.addEventListener('input', () => {
    prefilledFromCard = false;
    perbaruiSaranNama('add');
    jadwalkanCekRemote('add', elNama.value);
  });
  elNama.addEventListener('focus', () => perbaruiSaranNama('add'));

  if (elEditNama) {
    elEditNama.addEventListener('input', () => {
      perbaruiSaranNama('edit');
      jadwalkanCekRemote('edit', elEditNama.value);
    });
    elEditNama.addEventListener('focus', () => perbaruiSaranNama('edit'));
  }

  elList.addEventListener('click', (e) => {
    const btnMoreCards = e.target.closest('.ub-more-cards-btn');
    if (btnMoreCards) {
      muatHalamanKartuBerikutnya();
      return;
    }
    const btnMoreDet = e.target.closest('.ub-more-detail-btn');
    if (btnMoreDet) {
      const key = btnMoreDet.dataset.key;
      if (key) muatRincianOrang(key, false);
      return;
    }
    const btnAddPerson = e.target.closest('.btn-add-person');
    if (btnAddPerson && !btnAddPerson.disabled) {
      const key = btnAddPerson.dataset.key;
      if (key) tambahUntukOrang(key);
      return;
    }
    const btnLunas = e.target.closest('.btn-lunas');
    if (btnLunas && !btnLunas.disabled) {
      const key = btnLunas.dataset.key;
      if (key) lunasSemua(key);
      return;
    }
    const btnDetail = e.target.closest('.btn-detail');
    if (btnDetail && !btnDetail.disabled) {
      const key = btnDetail.dataset.key;
      if (key) toggleRiwayat(key);
      return;
    }
    const btnEdit = e.target.closest('.btn-edit');
    if (btnEdit && !btnEdit.disabled) {
      bukaEdit(btnEdit.dataset.key, btnEdit.dataset.id);
      return;
    }
    const btnDel = e.target.closest('.btn-del');
    if (btnDel && !btnDel.disabled) {
      hapusSatu(btnDel.dataset.key, btnDel.dataset.id);
    }
  });

  if (elModalEdit) {
    elModalEdit.addEventListener('click', (e) => {
      if (e.target === elModalEdit) tutupEdit();
    });
  }
  if (elBtnEditCancel) elBtnEditCancel.addEventListener('click', tutupEdit);
  if (elBtnEditSave) {
    elBtnEditSave.addEventListener('click', (e) => {
      e.preventDefault();
      simpanEdit();
    });
  }

  if (elBtnGateLogin) elBtnGateLogin.addEventListener('click', gateMasuk);
  if (elGatePass) {
    elGatePass.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') gateMasuk();
    });
  }

  if (elFab) elFab.addEventListener('click', openModal);
  if (elCloseModal) elCloseModal.addEventListener('click', () => closeModal(false));
  if (elPanel) {
    elPanel.addEventListener('click', (e) => {
      if (e.target === elPanel) closeModal(false);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (elKonfModal.classList.contains('show')) {
      const cb = konfCallback;
      tutupKonfirmasiDobel();
      if (cb) cb(null);
    } else if (elModalEdit && elModalEdit.classList.contains('show')) {
      tutupEdit();
    } else if (elPanel && elPanel.classList.contains('ub-modal-open')) {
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

  // --- Inisialisasi ---
  resetFormBarang();

  if (typeof pantauAdmin === 'function') {
    pantauAdmin(async (allowed) => {
      boleh = allowed;
      loadVersion++;
      saranVersion++;
      if (saranTimer) { clearTimeout(saranTimer); saranTimer = null; }
      openRiwayat.clear();
      cardRefs.clear();
      rincianState.clear();
      remoteNames.clear();
      prefilledFromCard = false;
      editOrigKey = null;
      editOrigNama = '';
      editOrigCount = 0;
      tutupKonfirmasiDobel();
      setAksesNote(allowed);
      if (elGateChecking) elGateChecking.style.display = 'none';
      if (elGateForm) elGateForm.style.display = 'block';
      if (allowed) {
        await muatData();
      } else {
        tutupEdit();
        closeModal(true);
        totalOrang = 0;
        totalHutang = 0;
        updateRingkasanDOM();
        setSentinel('hidden');
        perbaruiSaranNama('add');
        perbaruiSaranNama('edit');
        tampilkanPesanList('Silakan login sebagai admin.');
      }
    }, (err) => alert(err && err.message ? err.message : 'Gagal memeriksa sesi admin.'));
  }
})();
