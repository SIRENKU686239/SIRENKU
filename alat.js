// Menu "Alat Bantu" (akun pengaju): template dokumen siap cetak.
// Nomor checklist & kuitansi diambil otomatis dari nomor.js saat dicetak.
// Isi formulir -> tombol Cetak membuka jendela A4 berisi dokumen yang sudah terisi (blank bila dikosongkan).
import { KODE } from './nomor.js';
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const idr = n => new Intl.NumberFormat('id-ID').format(Math.round(n || 0));
const tgl = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? (+m[3]) + ' ' + BLN[+m[2] - 1] + ' ' + m[1] : ''; };
const rentang = (a, b) => a && b && a !== b ? tgl(a) + ' s.d. ' + tgl(b) : tgl(a || b);
const $ = id => document.getElementById(id);

function terbilang(n) {
  n = Math.floor(Math.abs(n));
  const sa = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const t = x => {
    if (x < 12) return sa[x];
    if (x < 20) return t(x - 10) + ' belas';
    if (x < 100) return t(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + t(x % 10) : '');
    if (x < 200) return 'seratus' + (x > 100 ? ' ' + t(x - 100) : '');
    if (x < 1000) return t(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + t(x % 100) : '');
    if (x < 2000) return 'seribu' + (x > 1000 ? ' ' + t(x - 1000) : '');
    if (x < 1e6) return t(Math.floor(x / 1e3)) + ' ribu' + (x % 1e3 ? ' ' + t(x % 1e3) : '');
    if (x < 1e9) return t(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + t(x % 1e6) : '');
    if (x < 1e12) return t(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + t(x % 1e9) : '');
    return t(Math.floor(x / 1e12)) + ' triliun' + (x % 1e12 ? ' ' + t(x % 1e12) : '');
  };
  return n === 0 ? 'nol' : t(n);
}
const rupiahKata = n => { const s = terbilang(n) + ' rupiah'; return s.charAt(0).toUpperCase() + s.slice(1); };

// Ceklist kelengkapan SPJ: 3 peruntukan (tambahan bisa diketik di formulir).
const JNM = { perj: 'Perjalanan Dinas', rpt: 'Kegiatan Rapat', brg: 'Pembelian Barang dan Pembayaran Jasa' };
const JIC = { perj: '✈️', rpt: '👥', brg: '🛒' };
const CHK = {
  perj: ['SURAT TUGAS', 'SPD YANG SUDAH DIOTORISASI', 'UNDANGAN/MEMO/ND', 'KUITANSI RAMPUNG', 'DAFTAR PENGELUARAN RIIL', 'TIKET (PESAWAT, KAPAL, DARAT)', 'BOARDING PASS', 'BILL HOTEL/PERNYATAAN TIDAK MENGINAP', 'LAPORAN', 'DOKUMENTASI'],
  rpt: ['UNDANGAN/MEMO/ND', 'KAK/TOR KEGIATAN', 'SURAT TUGAS/SK PANITIA DAN NARASUMBER', 'DAFTAR HADIR', 'NOTULEN', 'KUITANSI RAMPUNG', 'NOTA/FAKTUR (KONSUMSI, SEWA, DLL.)', 'DAFTAR TERIMA HONOR NARASUMBER (BILA ADA)', 'BUKTI POTONG/SETOR PAJAK', 'LAPORAN', 'DOKUMENTASI'],
  brg: ['NOTA DINAS PERMINTAAN', 'SURAT PESANAN/SPK/KONTRAK', 'KUITANSI', 'NOTA/FAKTUR/INVOICE', 'BERITA ACARA SERAH TERIMA/PEMERIKSAAN', 'FAKTUR PAJAK DAN NPWP PENYEDIA', 'BUKTI POTONG/SETOR PAJAK', 'NOMOR REKENING PENYEDIA', 'DOKUMENTASI']
};
const CARA = [['ls0', 'LS SEBELUM'], ['ls1', 'LS SETELAH'], ['up', 'UP/TU/TUP'], ['gu', 'GU/GUP'], ['kkp', 'KKP']];
const daftarChk = () => [...CHK[ST.chk.jenis], ...ST.chk.tambahan.split('\n').map(x => x.trim()).filter(Boolean)];

const ST = {
  doc: '',
  chk: { jenis: 'perj', kegiatan: '', satker: '', tgl: '', nilai: '', pengaju: '', tambahan: '', akun: '', cara: '', ada: [] },
  perj: {
    no: '', ta: String(new Date().getFullYear()), akun: '', dari: '', nama: '', nip: '', jab: '', maksud: '', asal: '', tujuan: '', brkt: '', kmb: '', kota: '', tglk: '',
    ppk: '', ppkNip: '', bend: '', bendNip: '',
    rows: [{ u: 'Uang harian', q: '', s: 'hari', h: '' }, { u: 'Penginapan', q: '', s: 'malam', h: '' }, { u: 'Transportasi (tiket pergi-pulang)', q: '1', s: 'paket', h: '' }]
  },
  hon: { no: '', ta: String(new Date().getFullYear()), akun: '', dari: '', nama: '', id: '', jab: '', st: 'pri', cum: '', kegiatan: '', materi: '', tglg: '', tempat: '', jp: '1', tarif: '', kota: '', tglk: '', ppk: '', ppkNip: '', bend: '', bendNip: '' },
  rpt: { jenis: 'hadir', kegiatan: '', tgl: '', waktu: '', tempat: '', hotel: '', n: '25', pj: '', pjNip: '', pjJab: '' }
};

const CSS = `@page{size:A4 ORI;margin:14mm}*{box-sizing:border-box}body{font:11pt/1.4 "Times New Roman",Times,serif;color:#000;margin:0}h1,h2,h3{margin:0}.c{text-align:center}.r{text-align:right}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:4px 6px;vertical-align:top}.nb td,.nb th{border:0;padding:2px 4px}.nb td:first-child{white-space:nowrap}
.bl{display:inline-block;min-width:140px;border-bottom:1px dotted #000}.ttd{display:flex;justify-content:space-between;gap:10px;margin-top:18px;text-align:center;page-break-inside:avoid}.ttd>div{flex:1}
.sp{height:62px;display:flex;align-items:center;justify-content:center}.mt{display:inline-block;border:1px dashed #000;padding:6px 10px;font-size:9pt}.bx{display:inline-block;width:11px;height:11px;border:1px solid #000;vertical-align:-1px}
.pb{page-break-before:always}.kop{border-bottom:3px double #000;padding-bottom:6px;margin-bottom:10px}small{font-size:9pt}`;

// Satker: dibaca dari data anggaran. Kab. Lingga/Karimun/Natuna/Anambas berada di bawah satker provinsi, jadi ditulis
// "<kode satker> Provinsi Kepulauan Riau - <kode sub komponen> Kabupaten <nama>".
const KAB = ['Lingga', 'Karimun', 'Natuna', 'Anambas'];
const KODE_KAB = { Lingga: 'AA', Karimun: '', Natuna: '', Anambas: '' }; // cadangan bila kode tidak ditemukan di data
const PROV_KODE = '686239';
let dataItem = () => [], namaSat = () => '';
export function daftarSatker(items, satOf) {
  const sat = new Map(), sub = {};
  let prov = { kode: PROV_KODE, nama: 'Provinsi Kepulauan Riau' };
  items.forEach(i => {
    const kode = (/^\s*(\d{6})/.exec(i.L?.sk || '') || /^(\d{6})\./.exec(i.k) || [])[1], nama = satOf(i);
    if (kode && i.L?.sk) {
      sat.set(kode, nama);
      if (/provinsi/i.test(nama)) prov = { kode, nama };
    }
    const kab = KAB.find(n => new RegExp('\\b' + n + '\\b', 'i').test(i.L?.sb || ''));
    const sb = (/\.\d{3}\.([A-Z]{1,2})\.\d{6}$/.exec(i.k) || [])[1];
    if (kab && sb) { (sub[kab] ||= {})[sb] = (sub[kab][sb] || 0) + 1; }
  });
  sat.delete(prov.kode);
  const induk = `${prov.kode} ${prov.nama}`;
  return [induk,
    ...KAB.map(n => {
      const kode = Object.entries(sub[n] || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || KODE_KAB[n];
      return `${induk} - ${kode ? kode + ' ' : ''}Kabupaten ${n}`;
    }),
    ...[...sat].sort((a, b) => a[0].localeCompare(b[0])).map(([k, n]) => `${k} ${n}`)];
}
function pilihSatker() {
  const v = ST.chk.satker, L = daftarSatker(dataItem(), namaSat);
  if (v && !L.includes(v)) L.push(v);
  return sel('chk', 'satker', 'Satuan kerja', [['', '— Pilih satuan kerja —'], ...L.map(x => [esc(x), esc(x)])]);
}

let jendela = null, nomor = null, sibuk = false, konfirmasi = '', REG = {};
const bukaJendela = () => {
  const w = window.open('', '_blank');
  if (!w) alert('Jendela cetak diblokir peramban. Izinkan pop-up untuk situs ini, lalu coba lagi.');
  return w;
};
function cetak(judul, isi, land) {
  const w = jendela;
  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS.replace('ORI', land ? 'landscape' : 'portrait')}</style></head><body>${isi}<script>onload=function(){setTimeout(function(){print()},400)}<\/script></body></html>`);
  w.document.close();
}

const bl = (x, w) => x ? esc(x) : `<span class="bl" style="min-width:${w || 140}px">&nbsp;</span>`;
const ttdBlok = (list, kota, tglk) => `<div style="text-align:right;margin-top:14px">${bl(kota, 90)}, ${tglk ? esc(tgl(tglk)) : '<span class="bl" style="min-width:110px">&nbsp;</span>'}</div><div class="ttd">${list.map(([peran, nama, nip, extra]) => `<div>${peran}<div class="sp">${extra || ''}</div><b><u>${nama ? esc(nama) : '&nbsp;'.repeat(26)}</u></b><br>NIP. ${nip ? esc(nip) : '..............................'}</div>`).join('')}</div>`;
const infoRow = (k, v) => `<tr><td>${k}</td><td>:</td><td>${v}</td></tr>`;

// ---------- 1. Check list verifikasi ----------
function cetakChk() {
  const c = ST.chk, L = daftarChk(), n = L.length + 2;
  const kotak = k => `<span class="kt">${c.cara === k ? '√' : ''}</span>`;
  const info = [c.no && 'Nomor: ' + esc(c.no), c.satker && esc(c.satker), c.nilai && 'Nilai: Rp ' + idr(+c.nilai)].filter(Boolean).join(' &nbsp;|&nbsp; ');
  const lab = t => `<span style="display:flex;justify-content:space-between;white-space:nowrap"><b>${t}</b><b>:</b></span>`;
  const baris = (t, v, h) => `<tr style="height:${h}px"><td style="width:22%;border-right:0">${lab(t)}</td><td style="border-left:0">${v}</td></tr>`;
  const rows = L.map((x, i) => `<tr>${i ? '' : `<td class="x" rowspan="${L.length}">${lab('Kelengkapan Syarat')}</td>`}<td class="x">${esc(x)}</td><td class="c">${c.ada.includes(x) ? '√' : ''}</td><td></td></tr>`).join('');
  const isi = (k, v, h) => `<tr${h ? ` style="height:${h}px"` : ''}><td style="width:52px">${k}</td><td style="width:6px">:</td><td style="white-space:nowrap">${v}</td></tr>`;
  const ttd = (judul, nama, tg) => `<td style="width:${judul.startsWith('Dibayar') ? 34 : 33}%"><div class="c"><b>${judul}</b></div><table class="nb">${isi('Nama', esc(nama))}${isi('Tanggal', esc(tg))}${isi('Paraf', '', 70)}</table></td>`;
  cetak('Ceklist ' + JNM[c.jenis], `<style>.ck{border:2.5px solid #000;font-family:Calibri,Carlito,Arial,sans-serif;font-size:10.5pt}.ck>table{table-layout:fixed;margin:-1px 0 0}.ck .x{border:0;padding:2px 4px}.kt{display:inline-block;width:36px;height:20px;border:2px solid #000;vertical-align:middle;text-align:center;margin-right:4px}</style>
  <div style="font-size:9pt;text-align:right;margin-bottom:4px">${info}</div><div class="ck">
  <table><tr><th>CEKLIST<br>VERIFIKASI DOKUMEN SPJ<br>BAWASLU PROVINSI KEPULAUAN RIAU TA. ${esc(tahun('chk'))}</th></tr></table>
  <table>${baris('URAIAN', esc(c.kegiatan), 56)}${baris('KODE COA', esc(c.akun), 24)}</table>
  <table><tr><td class="x" style="width:22%;padding:8px 6px 4px">${lab('JENIS PEMBAYARAN')}</td><td class="x" style="padding:8px 6px 4px"><div style="display:grid;gap:5px">${CARA.map(([k, t]) => `<div>${kotak(k)} <b>${t}</b></div>`).join('')}</div></td></tr></table>
  <table><colgroup><col style="width:22%"><col style="width:44%"><col style="width:18%"><col style="width:16%"></colgroup>
  <tr><td class="x" colspan="2" rowspan="4"></td><th>VERIFIKASI DIVISI</th><th>TANGGAL</th></tr>
  <tr><td style="height:36px"></td><td></td></tr><tr><th colspan="2">KETERANGAN</th></tr><tr><th>ADA</th><th>TIDAK</th></tr>${rows}</table>
  <table><colgroup><col style="width:66%"><col style="width:34%"></colgroup><tr><td style="height:52px"><div style="width:31.7%">${lab('Catatan Khusus')}</div></td><td><b>Paraf Verifikator :</b></td></tr></table>
  <table><tr>${ttd('Diserahkan Oleh', c.pengaju, tgl(c.tgl))}${ttd('Diterima Oleh', '', '')}${ttd('Dibayarkan oleh', '', '')}</tr></table></div>`);
}

// ---------- 2. Kuitansi perjalanan dinas ----------
const perjRows = () => ST.perj.rows.filter(r => r.u || +r.q || +r.h);
const perjTot = () => ST.perj.rows.reduce((s, r) => s + (+r.q || 0) * (+r.h || 0), 0);
function cetakPerj() {
  const p = ST.perj, rows = perjRows(), tot = perjTot(), per = rentang(p.brkt, p.kmb);
  const untuk = `Biaya perjalanan dinas a.n. ${p.nama || '.....................'}${p.jab ? ' (' + p.jab + ')' : ''}${p.asal || p.tujuan ? ' dari ' + (p.asal || '...........') + ' ke ' + (p.tujuan || '...........') : ''}${per ? ' pada ' + per : ''}${p.maksud ? ' dalam rangka ' + p.maksud : ''}.`;
  const meterai = tot > 5000000 ? '<span class="mt">Meterai<br>Rp10.000</span>' : '';
  const rinci = rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.u)}</td><td class="r">${r.q ? esc(r.q) + ' ' + esc(r.s || '') : ''}</td><td class="r">${r.h ? idr(+r.h) : ''}</td><td class="r">${(+r.q || 0) * (+r.h || 0) ? idr((+r.q || 0) * (+r.h || 0)) : ''}</td></tr>`).join('') ||
    Array.from({ length: 5 }, (_, i) => `<tr style="height:8mm"><td class="c">${i + 1}</td><td></td><td></td><td></td><td></td></tr>`).join('');
  cetak('Kuitansi perjalanan dinas', `<h2 class="c">KUITANSI / BUKTI PEMBAYARAN</h2><div class="c" style="margin-bottom:12px">Tahun Anggaran ${esc(p.ta)}${p.no ? ' &nbsp;·&nbsp; Nomor: ' + esc(p.no) : ''}</div>
  <table class="nb">${infoRow('Sudah terima dari', bl(p.dari || 'Bendahara Pengeluaran', 300))}${infoRow('Uang sejumlah', '<b>Rp ' + idr(tot) + '</b>')}${infoRow('Terbilang', '<i>' + (tot ? rupiahKata(tot) : bl('', 300)) + '</i>')}${infoRow('Untuk pembayaran', esc(untuk))}${infoRow('Mata anggaran', bl(p.akun, 300))}</table>
  ${ttdBlok([['Setuju dibayar,<br>Pejabat Pembuat Komitmen', p.ppk, p.ppkNip], ['Lunas dibayar,<br>Bendahara Pengeluaran', p.bend, p.bendNip], ['Penerima,', p.nama, p.nip, meterai]], p.kota, p.tglk)}
  <div class="pb"><h3 class="c">RINCIAN BIAYA PERJALANAN DINAS</h3><div style="margin:10px 0"><table class="nb">${infoRow('Nama / NIP', esc(p.nama) + (p.nip ? ' / ' + esc(p.nip) : ''))}${infoRow('Maksud perjalanan', bl(p.maksud, 300))}${infoRow('Tujuan', bl((p.asal ? p.asal + ' → ' : '') + p.tujuan, 300))}${infoRow('Tanggal', per ? esc(per) : bl('', 200))}</table></div>
  <table><tr><th style="width:30px">No</th><th>Uraian</th><th>Volume</th><th>Tarif (Rp)</th><th>Jumlah (Rp)</th></tr>${rinci}<tr><th colspan="4" class="r">TOTAL</th><th class="r">${idr(tot)}</th></tr></table>
  <p><i>Terbilang: ${tot ? rupiahKata(tot) : '..............................................'}</i></p>
  ${ttdBlok([['Mengetahui,<br>Pejabat Pembuat Komitmen', p.ppk, p.ppkNip], ['Penerima,', p.nama, p.nip]], p.kota, p.tglk)}</div>`);
}

// ---------- 3. Kuitansi honor narasumber ----------
let hitungFn = null;
function honCalc() {
  const h = ST.hon, bruto = Math.round((+h.jp || 0) * (+h.tarif || 0));
  let pph = 0, ket = 'PPh Pasal 21';
  if (bruto > 0 && hitungFn) {
    if (h.st === 'pri') { pph = hitungFn('pri', { v: bruto, cum: +h.cum || 0 }).pph || 0; ket = 'PPh Pasal 21 (tarif Pasal 17 x 50% bruto)'; }
    else { pph = hitungFn('honor', { v: bruto, gol: h.st }).pph || 0; ket = 'PPh Pasal 21 (' + ({ '12': 0, '3': 5, '4': 15 }[h.st]) + '% x bruto)'; }
  }
  return { bruto, pph, net: bruto - pph, ket };
}
function cetakHon() {
  const h = ST.hon, c = honCalc();
  const untuk = `Honorarium narasumber${h.materi ? ' materi “' + h.materi + '”' : ''}${h.kegiatan ? ' pada kegiatan ' + h.kegiatan : ''}${h.tglg || h.tempat ? ' (' + [tgl(h.tglg), h.tempat].filter(Boolean).join(', ') + ')' : ''}.`;
  const meterai = c.bruto > 5000000 ? '<span class="mt">Meterai<br>Rp10.000</span>' : '';
  cetak('Kuitansi honor narasumber', `<h2 class="c">KUITANSI HONORARIUM NARASUMBER</h2><div class="c" style="margin-bottom:12px">Tahun Anggaran ${esc(h.ta)}${h.no ? ' &nbsp;·&nbsp; Nomor: ' + esc(h.no) : ''}</div>
  <table class="nb">${infoRow('Sudah terima dari', bl(h.dari || 'Bendahara Pengeluaran', 300))}${infoRow('Nama narasumber', bl(h.nama, 300))}${infoRow('NIP / NIK / NPWP', bl(h.id, 300))}${infoRow('Jabatan / Instansi', bl(h.jab, 300))}${infoRow('Untuk pembayaran', esc(untuk))}${infoRow('Mata anggaran', bl(h.akun, 300))}</table>
  <table style="margin-top:12px"><tr><th>Uraian</th><th style="width:34%">Jumlah (Rp)</th></tr>
  <tr><td>Honorarium bruto${h.jp && h.tarif ? ' (' + esc(h.jp) + ' JP x Rp ' + idr(+h.tarif) + ')' : ''}</td><td class="r">${c.bruto ? idr(c.bruto) : ''}</td></tr>
  <tr><td>Dipotong ${esc(c.ket)}</td><td class="r">${c.bruto ? idr(c.pph) : ''}</td></tr>
  <tr><th class="r">Diterima bersih</th><th class="r">${c.bruto ? idr(c.net) : ''}</th></tr></table>
  <p><b>Terbilang (bruto):</b> <i>${c.bruto ? rupiahKata(c.bruto) : '..............................................'}</i><br><b>Terbilang (diterima):</b> <i>${c.bruto ? rupiahKata(c.net) : '..............................................'}</i></p>
  ${ttdBlok([['Setuju dibayar,<br>Pejabat Pembuat Komitmen', h.ppk, h.ppkNip], ['Lunas dibayar,<br>Bendahara Pengeluaran', h.bend, h.bendNip], ['Penerima,', h.nama, '', meterai]], h.kota, h.tglk)}`);
}

// ---------- 4. Daftar rapat / kegiatan ----------
let absenCfg = [];
function cetakRpt() {
  const r = ST.rpt, n = Math.min(100, Math.max(1, Math.round(+r.n) || 25)), jud = { hadir: 'DAFTAR HADIR', reg: 'DAFTAR REGISTRASI PESERTA', kmr: 'DAFTAR PEMBAGIAN KAMAR HOTEL' }[r.jenis];
  const absen = (absenCfg.find(x => /^https?:\/\//i.test(x.url)) || {}).url;
  const kols = { hadir: [['Nama', 28], ['NIP / NIK', 16], ['Jabatan / Instansi', 22], ['Tanda Tangan', 22]], reg: [['Nama Lengkap', 22], ['Instansi / Asal', 18], ['Jabatan', 12], ['No. HP / WA', 12], ['Email', 14], ['Tanda Tangan', 14]], kmr: [['Nama Peserta', 22], ['L/P', 5], ['Instansi', 16], ['Tipe Kamar', 10], ['No. Kamar', 8], ['Check-in', 9], ['Check-out', 9], ['Tanda Tangan', 16]] }[r.jenis];
  const tr = Array.from({ length: n }, (_, i) => `<tr style="height:9.5mm"><td class="c">${i + 1}</td>${kols.map(() => '<td></td>').join('')}</tr>`).join('');
  cetak(jud, `<h3 class="c">${jud}</h3><div class="c" style="margin-bottom:8px;font-weight:bold">${bl(r.kegiatan, 320)}</div>
  <table class="nb" style="margin-bottom:8px">${infoRow('Hari / Tanggal', r.tgl ? esc(tgl(r.tgl)) : bl('', 200))}${r.waktu || r.jenis !== 'kmr' ? infoRow('Waktu', bl(r.waktu, 200)) : ''}${infoRow('Tempat', bl(r.tempat, 300))}${r.jenis === 'kmr' ? infoRow('Hotel', bl(r.hotel, 300)) : ''}${absen && r.jenis !== 'kmr' ? infoRow('Absen online', `<small>${esc(absen)}</small>`) : ''}</table>
  <table><tr><th style="width:28px">No</th>${kols.map(([k, w]) => `<th style="width:${w}%">${k}</th>`).join('')}</tr>${tr}</table>
  <div class="ttd" style="justify-content:flex-end"><div style="max-width:260px">${esc(r.pjJab || 'Penanggung Jawab Kegiatan')},<div class="sp"></div><b><u>${r.pj ? esc(r.pj) : '&nbsp;'.repeat(26)}</u></b><br>NIP. ${r.pjNip ? esc(r.pjNip) : '..............................'}</div></div>`, r.jenis === 'kmr');
}

// ---------- tampilan ----------
const DOCS = [['chk', '✅', 'Lembar Check list Verifikasi', 'Kelengkapan dokumen SPJ'], ['perj', '✈️', 'Kuitansi Perjalanan Dinas', 'Kuitansi + rincian biaya'], ['hon', '🎤', 'Kuitansi Honor Narasumber', 'PPh 21 dihitung otomatis'], ['rpt', '📋', 'Daftar Rapat / Kegiatan', 'Daftar hadir, registrasi, kamar hotel'], ['absen', '🔗', 'Link Absen Online', 'Tautan absensi kegiatan']];
const inp = (g, k, l, o = {}) => `<label style="${o.full ? 'grid-column:1/-1' : ''}">${l}<input type="${o.t || 'text'}" ${o.t === 'number' ? 'min="0" inputmode="numeric"' : ''} value="${esc(ST[g][k])}" placeholder="${esc(o.ph || '')}" oninput="A.abs('${g}','${k}',this.value)"></label>`;
const sel = (g, k, l, opts) => `<label>${l}<select onchange="A.abss('${g}','${k}',this.value)">${opts.map(([v, t]) => `<option value="${v}" ${esc(ST[g][k]) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const noBox = g => `<label>Nomor (otomatis)<input readonly value="${esc(ST[g].no || '')}" placeholder="Diberikan saat dicetak"></label>`;
const btnCetak = '<div style="margin-top:12px"><button class="btn p" onclick="A.abprint()">🖨️ Cetak / simpan PDF</button> <button class="btn" onclick="A.abbaru()">📄 Dokumen baru</button> <span class="mu" style="font-size:12.5px">Kolom yang dikosongkan akan dicetak sebagai garis isian.</span></div>';

const chkList = () => daftarChk().map((x, i) => `<label style="display:flex;gap:8px;align-items:center;padding:3px 0"><input type="checkbox" style="width:auto" ${ST.chk.ada.includes(x) ? 'checked' : ''} onchange="A.abck(${i},this.checked)">${esc(x)}</label>`).join('');
function pgChk() {
  return `<div class="jtg">${Object.entries(JNM).map(([k, t]) => `<button type="button" class="jtb ${ST.chk.jenis === k ? 'on' : ''}" aria-pressed="${ST.chk.jenis === k}" onclick="A.abss('chk','jenis','${k}')"><b>${JIC[k]} ${t}</b></button>`).join('')}</div>
  <div class="abf">${noBox('chk')}${inp('chk', 'kegiatan', 'Uraian', { full: true })}${inp('chk', 'akun', 'Kode COA')}${sel('chk', 'cara', 'Jenis pembayaran', [['', '— Belum ditentukan —'], ...CARA])}${pilihSatker()}${inp('chk', 'tgl', 'Tanggal diserahkan', { t: 'date' })}${inp('chk', 'nilai', 'Nilai tanpa pajak (Rp)', { t: 'number' })}${inp('chk', 'pengaju', 'Diserahkan oleh (nama)')}</div>
  <h3 style="margin:10px 0 4px;font-size:14px">Centang dokumen yang sudah ada</h3><div id="abchk">${chkList()}</div>
  <div class="abf"><label style="grid-column:1/-1">Dokumen tambahan (satu per baris, opsional)<textarea rows="3" oninput="A.abs('chk','tambahan',this.value)">${esc(ST.chk.tambahan)}</textarea></label></div>${btnCetak}`;
}
function pgPerj() {
  const p = ST.perj;
  return `<div class="abf"><h3>Kuitansi</h3>${noBox('perj')}${inp('perj', 'ta', 'Tahun anggaran')}${inp('perj', 'akun', 'Mata anggaran / kode akun')}${inp('perj', 'dari', 'Sudah terima dari', { ph: 'Bendahara Pengeluaran' })}
  <h3>Pelaksana &amp; perjalanan</h3>${inp('perj', 'nama', 'Nama pelaksana')}${inp('perj', 'nip', 'NIP')}${inp('perj', 'jab', 'Jabatan / golongan')}${inp('perj', 'maksud', 'Maksud perjalanan', { full: true })}${inp('perj', 'asal', 'Kota asal')}${inp('perj', 'tujuan', 'Kota tujuan')}${inp('perj', 'brkt', 'Tanggal berangkat', { t: 'date' })}${inp('perj', 'kmb', 'Tanggal kembali', { t: 'date' })}</div>
  <h3 style="margin:10px 0 6px;font-size:14px">Rincian biaya</h3><div class="sc"><table class="tt"><tr><th>Uraian</th><th>Volume</th><th>Satuan</th><th>Tarif (Rp)</th><th class="r">Jumlah</th><th></th></tr>
  ${p.rows.map((r, i) => `<tr><td><input value="${esc(r.u)}" oninput="A.abr(${i},'u',this.value)"></td><td><input type="number" min="0" style="width:80px" value="${esc(r.q)}" oninput="A.abr(${i},'q',this.value)"></td><td><input style="width:90px" value="${esc(r.s)}" oninput="A.abr(${i},'s',this.value)"></td><td><input type="number" min="0" style="width:130px" value="${esc(r.h)}" oninput="A.abr(${i},'h',this.value)"></td><td class="r" id="abj${i}">${idr((+r.q || 0) * (+r.h || 0))}</td><td><button class="btn" onclick="A.abrd(${i})" aria-label="Hapus baris">✖</button></td></tr>`).join('')}</table></div>
  <button class="btn" style="margin-top:6px" onclick="A.abra()">➕ Tambah baris</button>
  <div class="pks" style="margin-top:8px"><span>Total: <b id="abtot">${rpStr(perjTot())}</b></span><span class="mu" id="abtb">${perjTot() ? esc(rupiahKata(perjTot())) : ''}</span></div>
  <div class="abf"><h3>Penandatangan</h3>${inp('perj', 'ppk', 'Pejabat Pembuat Komitmen')}${inp('perj', 'ppkNip', 'NIP PPK')}${inp('perj', 'bend', 'Bendahara Pengeluaran')}${inp('perj', 'bendNip', 'NIP Bendahara')}${inp('perj', 'kota', 'Kota')}${inp('perj', 'tglk', 'Tanggal kuitansi', { t: 'date' })}</div>${btnCetak}`;
}
const rpStr = n => 'Rp ' + idr(n);
function pgHon() {
  const c = honCalc();
  return `<div class="abf"><h3>Kuitansi</h3>${noBox('hon')}${inp('hon', 'ta', 'Tahun anggaran')}${inp('hon', 'akun', 'Mata anggaran / kode akun')}${inp('hon', 'dari', 'Sudah terima dari', { ph: 'Bendahara Pengeluaran' })}
  <h3>Narasumber &amp; kegiatan</h3>${inp('hon', 'nama', 'Nama narasumber')}${inp('hon', 'id', 'NIP / NIK / NPWP')}${inp('hon', 'jab', 'Jabatan / instansi')}${inp('hon', 'kegiatan', 'Nama kegiatan', { full: true })}${inp('hon', 'materi', 'Materi / topik')}${inp('hon', 'tglg', 'Tanggal kegiatan', { t: 'date' })}${inp('hon', 'tempat', 'Tempat')}
  <h3>Honorarium &amp; PPh 21</h3>${sel('hon', 'st', 'Status penerima', [['pri', 'Orang pribadi bukan ASN (tarif Pasal 17 x 50%)'], ['12', 'ASN Golongan I / II (0%)'], ['3', 'ASN Golongan III (5%)'], ['4', 'ASN Golongan IV / Pejabat Negara (15%)']])}${inp('hon', 'jp', 'Jumlah JP / jam (isi 1 bila sekali bayar)', { t: 'number' })}${inp('hon', 'tarif', 'Tarif per JP (Rp)', { t: 'number' })}${ST.hon.st === 'pri' ? inp('hon', 'cum', 'Akumulasi bruto tahun ini sebelumnya (Rp)', { t: 'number' }) : ''}</div>
  <div class="pks" style="margin-top:8px;flex-direction:column;align-items:flex-start" id="abhon">${honSum(c)}</div>
  <div class="abf"><h3>Penandatangan</h3>${inp('hon', 'ppk', 'Pejabat Pembuat Komitmen')}${inp('hon', 'ppkNip', 'NIP PPK')}${inp('hon', 'bend', 'Bendahara Pengeluaran')}${inp('hon', 'bendNip', 'NIP Bendahara')}${inp('hon', 'kota', 'Kota')}${inp('hon', 'tglk', 'Tanggal kuitansi', { t: 'date' })}</div>${btnCetak}`;
}
const honSum = c => `<span>Bruto: <b>${rpStr(c.bruto)}</b> · PPh 21: <b class="er">${rpStr(c.pph)}</b> · Diterima: <b class="ok">${rpStr(c.net)}</b></span><span class="mu" style="font-size:12.5px">${esc(c.ket)}. Bendahara tetap yang memverifikasi dan menyetor pajaknya.</span>`;
function pgRpt() {
  const r = ST.rpt;
  return `<div class="abf">${sel('rpt', 'jenis', 'Jenis daftar', [['hadir', 'Daftar hadir'], ['reg', 'Daftar registrasi peserta'], ['kmr', 'Daftar pembagian kamar hotel']])}${inp('rpt', 'kegiatan', 'Nama kegiatan', { full: true })}${inp('rpt', 'tgl', 'Hari / tanggal', { t: 'date' })}${inp('rpt', 'waktu', 'Waktu', { ph: '08.00 WIB s.d. selesai' })}${inp('rpt', 'tempat', 'Tempat')}${r.jenis === 'kmr' ? inp('rpt', 'hotel', 'Nama hotel') : ''}${inp('rpt', 'n', 'Jumlah baris (maks. 100)', { t: 'number' })}
  <h3>Penanggung jawab (tanda tangan)</h3>${inp('rpt', 'pjJab', 'Jabatan', { ph: 'Penanggung Jawab Kegiatan' })}${inp('rpt', 'pj', 'Nama')}${inp('rpt', 'pjNip', 'NIP')}</div>${btnCetak.replace(/ <button class="btn" onclick="A.abbaru\(\)">.*?<\/button>/, '')}`;
}
function pgAbsen() {
  const L = absenCfg.filter(x => /^https?:\/\//i.test(x.url || ''));
  if (!L.length) return `<p class="mu">Belum ada tautan absen online. Minta admin mengisi daftar <code>absen</code> di <code>firebase-config.js</code>, contoh:<br><code>export const absen = [{ nama: "Absen Online", url: "https://..." }];</code></p>`;
  return L.map((x, i) => `<div class="spc"><div class="sph"><div><b>${esc(x.nama || 'Absen online')}</b><br><span class="code">${esc(x.url)}</span></div><div class="f"><a class="btn p" href="${esc(x.url)}" target="_blank" rel="noopener" style="text-decoration:none">🔗 Buka</a><button class="btn" onclick="A.abcp(${i})">📋 Salin tautan</button></div></div></div>`).join('') + '<p class="mu" style="font-size:12.5px">Tautan pertama otomatis dicantumkan di Daftar Hadir yang dicetak.</p>';
}
// ---------- nomor & register ----------
const tahun = d => d === 'chk' ? (ST.chk.tgl || '').slice(0, 4) || String(new Date().getFullYear()) : String(ST[d].ta).trim();
const ringkas = d => d === 'chk' ? [JNM[ST.chk.jenis], ST.chk.kegiatan].filter(Boolean).join(' - ')
  : d === 'perj' ? [ST.perj.nama, ST.perj.tujuan, tgl(ST.perj.brkt)].filter(Boolean).join(' - ')
    : [ST.hon.nama, ST.hon.kegiatan, tgl(ST.hon.tglg)].filter(Boolean).join(' - ');
const kunci = d => (d === 'chk' ? ST.chk.jenis + '|' + ST.chk.kegiatan : ST[d].nama).trim().toLowerCase();
const isian = d => { const { no, nid, tok, kunci, ...x } = ST[d]; return JSON.parse(JSON.stringify(x)); };
const KOSONG = JSON.parse(JSON.stringify(ST));

function regHtml(d) {
  const L = REG[d];
  if (!L) return '<p class="mu">Memuat register nomor…</p>';
  if (typeof L === 'string') return `<p class="er">Register gagal dimuat: ${esc(L)}</p>`;
  if (!L.length) return '<p class="mu">Belum ada nomor yang dipakai.</p>';
  return `<div class="sc"><table><tr><th>Nomor</th><th>Keterangan</th><th>Status</th><th></th></tr>${L.map(x => `<tr><td><b>${esc(x.no)}</b></td><td>${esc(x.ket || '-')}</td><td>${x.st === 'pakai' ? '<span class="ok">Dipakai</span>' : '<span class="er">Batal (nomor tersedia)</span>'}</td><td>${x.st === 'pakai' ? `<button class="btn" onclick="A.abbuka('${x.nid}')">📂 Buka</button> <button class="btn d" onclick="A.abbatal('${x.nid}')">Batalkan</button>` : ''}</td></tr>`).join('')}</table></div>`;
}
async function muatReg(d) {
  if (!nomor || !KODE[d]) return;
  try { REG[d] = await nomor.daftar(d); } catch (e) { REG[d] = e.message; }
  const el = $('abreg'); if (el && ST.doc === d) el.innerHTML = regHtml(d);
}

async function cetakBernomor(d, fn) {
  if (sibuk) return;
  const f = ST[d], th = tahun(d);
  if (!/^\d{4}$/.test(th)) return alert('Isi tahun anggaran dengan 4 angka, mis. 2026.');
  const sama = f.nid && f.nid.startsWith(`${d}-${th}-`);
  if (f.nid && !sama) Object.assign(f, { no: '', nid: '', tok: '' });
  // Nama/kegiatan berubah padahal form masih memegang nomor: minta tekan Cetak sekali lagi.
  if (sama && f.kunci !== kunci(d) && konfirmasi !== f.nid + kunci(d)) {
    konfirmasi = f.nid + kunci(d);
    return alert(`Nomor ${f.no} sudah dipakai untuk dokumen lain/sebelum diubah.\n\n• Jika ini hanya perbaikan, tekan Cetak sekali lagi.\n• Jika ini dokumen baru, tekan "Dokumen baru" lalu isi kembali.`);
  }
  const w = bukaJendela();
  if (!w) return;
  sibuk = true;
  try {
    const r = await nomor.simpan(d, th, { ket: ringkas(d), data: isian(d) }, f);
    Object.assign(f, r, { kunci: kunci(d) });
    jendela = w; fn(); rd(); muatReg(d);
  } catch (e) {
    w.close();
    alert('Nomor gagal diambil, dokumen belum dicetak: ' + e.message);
  } finally { sibuk = false; }
}

const PAGES = { chk: pgChk, perj: pgPerj, hon: pgHon, rpt: pgRpt, absen: pgAbsen };

function inner() {
  return `<div class="card"><h2>🧰 Alat bantu</h2><p class="mu" style="margin-top:0">Template dokumen siap cetak. Pilih dokumen, isi data seperlunya, lalu cetak atau simpan sebagai PDF.</p>
  <div class="jtg">${DOCS.map(([k, ic, t, d]) => `<button type="button" class="jtb ${ST.doc === k ? 'on' : ''}" onclick="A.abd('${k}')"><b>${ic} ${t}</b><span>${d}</span></button>`).join('')}</div></div>
  ${ST.doc ? `<div class="card"><h2>${DOCS.find(x => x[0] === ST.doc)[1]} ${DOCS.find(x => x[0] === ST.doc)[2]}</h2>${PAGES[ST.doc]()}</div>${KODE[ST.doc] ? `<div class="card"><h2>🗂️ Register nomor</h2><div id="abreg">${regHtml(ST.doc)}</div></div>` : ''}` : ''}`;
}
const rd = () => { const e = $('abwrap'); if (e) e.innerHTML = inner(); };

export function alatInit({ A, hitung, absen, penomor, items, satOf }) {
  if (items) dataItem = items;
  if (satOf) namaSat = satOf;
  nomor = penomor;
  hitungFn = hitung; absenCfg = absen || [];
  A.abd = d => { ST.doc = ST.doc === d ? '' : d; rd(); muatReg(ST.doc); };
  A.abbaru = () => {
    const d = ST.doc, f = ST[d];
    // Penandatangan, tahun, dan kota dipertahankan.
    const tetap = Object.fromEntries(['ta', 'dari', 'ppk', 'ppkNip', 'bend', 'bendNip', 'kota', 'satker', 'pengaju'].filter(k => k in f).map(k => [k, f[k]]));
    ST[d] = { ...JSON.parse(JSON.stringify(KOSONG[d])), ...tetap };
    rd();
  };
  A.abbuka = nid => {
    const d = ST.doc, x = (REG[d] || []).find(r => r.nid === nid);
    if (!x) return;
    ST[d] = { ...JSON.parse(JSON.stringify(KOSONG[d])), ...JSON.parse(JSON.stringify(x.data || {})), no: x.no, nid: x.nid, tok: x.tok };
    if (d === 'chk' && !CHK[ST.chk.jenis]) ST.chk.jenis = 'rpt'; // arsip lama: honorarium masuk kegiatan rapat
    if (d === 'chk' && ST.chk.cara === 'gu2') ST.chk.cara = 'gu';
    ST[d].kunci = kunci(d);
    rd();
  };
  A.abbatal = async nid => {
    const d = ST.doc, x = (REG[d] || []).find(r => r.nid === nid);
    if (!x || !confirm(`Batalkan nomor ${x.no}? Nomor ini akan dipakai oleh dokumen berikutnya. Lembar yang sudah tercetak harus dimusnahkan/dicoret.`)) return;
    try {
      await nomor.batal(nid);
      if (ST[d].nid === nid) Object.assign(ST[d], { no: '', nid: '', tok: '' });
      rd(); await muatReg(d);
    } catch (e) { alert('Gagal membatalkan: ' + e.message); }
  };
  A.abs = (g, k, v) => {
    ST[g][k] = v;
    if (k === 'tambahan') { const e = $('abchk'); if (e) e.innerHTML = chkList(); }
    if (g === 'perj') updPerj();
    if (g === 'hon') { const e = $('abhon'); if (e) e.innerHTML = honSum(honCalc()); }
  };
  A.abss = (g, k, v) => { ST[g][k] = v; rd(); };
  A.abck = (i, on) => { const x = daftarChk()[i]; ST.chk.ada = ST.chk.ada.filter(y => y !== x).concat(on ? [x] : []); };
  A.abr = (i, f, v) => { ST.perj.rows[i][f] = v; updPerj(); };
  A.abra = () => { ST.perj.rows.push({ u: '', q: '', s: '', h: '' }); rd(); };
  A.abrd = i => { ST.perj.rows.splice(i, 1); rd(); };
  A.abcp = async i => {
    const L = absenCfg.filter(x => /^https?:\/\//i.test(x.url || ''));
    try { await navigator.clipboard.writeText(L[i].url); alert('Tautan disalin.'); } catch (e) { prompt('Salin tautan ini:', L[i].url); }
  };
  A.abprint = () => {
    const d = ST.doc, fn = { chk: cetakChk, perj: cetakPerj, hon: cetakHon, rpt: cetakRpt }[d];
    if (!fn) return;
    if (KODE[d]) return cetakBernomor(d, fn);
    jendela = bukaJendela(); if (jendela) fn();
  };
  return () => `<div id="abwrap">${inner()}</div>`;
}
function updPerj() {
  ST.perj.rows.forEach((r, i) => { const e = $('abj' + i); if (e) e.textContent = idr((+r.q || 0) * (+r.h || 0)); });
  const t = $('abtot'), b = $('abtb'), v = perjTot();
  if (t) t.textContent = rpStr(v);
  if (b) b.textContent = v ? rupiahKata(v) : '';
}
