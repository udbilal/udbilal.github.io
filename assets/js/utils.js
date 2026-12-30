'use strict';
(() => {
  const WIB_TZ = 'Asia/Jakarta';
  const BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  function getWibParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: WIB_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date);
    const out = {};
    for (const p of parts) {
      if (p.type !== 'literal') out[p.type] = p.value;
    }
    if (out.hour === '24') out.hour = '00';
    return out;
  }

  function tanggalWib(date = new Date()) {
    const p = getWibParts(date);
    return `${p.year}-${p.month}-${p.day}`;
  }

  function formatTanggalPanjangWib(date = new Date()) {
    const p = getWibParts(date);
    const d = Number(p.day);
    const m = Number(p.month);
    return `${d} ${BULAN_ID[m - 1] || p.month} ${p.year}`;
  }

  function isValidTanggalIso(iso) {
    const s = String(iso || '');
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function namaHariIndonesia(iso) {
    if (!isValidTanggalIso(iso)) return '-';
    const [y, mo, d] = String(iso).split('-').map(Number);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return HARI_ID[dt.getUTCDay()] || '-';
  }

  function formatTanggalIndo(iso) {
    if (!isValidTanggalIso(iso)) return String(iso || 'Belum dipilih');
    const [y, mo, d] = String(iso).split('-');
    return `${d}/${mo}/${y}`;
  }

  function formatAngka(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString('id-ID');
  }

  function formatRp(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return 'Rp 0';
    const bulat = Math.round(n);
    if (bulat === 0) return 'Rp 0';
    return (bulat < 0 ? '-Rp ' : 'Rp ') + Math.abs(bulat).toLocaleString('id-ID');
  }

  function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function buatIdUnik() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
    return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  function amanSelCsv(val) {
    const satuBaris = String(val ?? '').replace(/[\r\n]+/g, ' ');
    const aman = /^(?:[\s\u0000-\u001F]*[=+\-@]|\t)/.test(satuBaris)
      ? "'" + satuBaris
      : satuBaris;
    return `"${aman.replace(/"/g, '""')}"`;
  }

  function unduhCsv(filename, rows, sep = ';') {
    const lines = rows.map((row) => row.join(sep));
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.UBUtils = Object.freeze({
    WIB_TZ,
    BULAN_ID,
    HARI_ID,
    getWibParts,
    tanggalWib,
    formatTanggalPanjangWib,
    isValidTanggalIso,
    namaHariIndonesia,
    formatTanggalIndo,
    formatAngka,
    formatRp,
    escapeHtml,
    buatIdUnik,
    amanSelCsv,
    unduhCsv
  });
})();
