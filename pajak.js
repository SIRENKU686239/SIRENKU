// Kalkulator pajak SIRENKU.
// Sumber aturan: materi DJP "Kewajiban Perpajakan Bagi Instansi Pemerintah" (PMK 59/PMK.03/2022, PP 58/2023, PMK 168/2023,
// PMK 131/2024, PER-11/PJ/2025). Modul ini murni (tanpa DOM/Firebase) sehingga bisa diuji dengan Node.

const r0 = Math.round;

export const BATAS = 2000000; // batas pemungutan PPh 22 & PPN (nilai tidak termasuk PPN)

// Tarif Pasal 17 ayat (1) huruf a UU PPh (slide 12)
export const PASAL17 = [[60e6, .05], [250e6, .15], [500e6, .25], [5e9, .30], [Infinity, .35]];
export function pasal17(x) {
  let t = 0, lo = 0;
  for (const [hi, rt] of PASAL17) { if (x > lo) t += (Math.min(x, hi) - lo) * rt; lo = hi; }
  return t;
}

// PTKP (slide 11): 54 jt + 4,5 jt (kawin) + 4,5 jt per tanggungan (maks 3)
export const PTKP_LIST = ['TK0', 'TK1', 'TK2', 'TK3', 'K0', 'K1', 'K2', 'K3'];
export const ptkp = st => 54e6 + (st[0] === 'K' ? 4.5e6 : 0) + (+st.slice(-1)) * 4.5e6;
// Kategori TER (slide 13)
export const terKat = st => st === 'K3' ? 'C' : ['TK0', 'TK1', 'K0'].includes(st) ? 'A' : 'B';

// Tabel TER bulanan (slide 14-16): [batas atas penghasilan bruto, tarif %]
export const TER = {
  A: [[5400000, 0], [5650000, .25], [5950000, .5], [6300000, .75], [6750000, 1], [7500000, 1.25], [8550000, 1.5], [9650000, 1.75], [10050000, 2], [10350000, 2.25], [10700000, 2.5], [11050000, 3], [11600000, 3.5], [12500000, 4], [13750000, 5], [15100000, 6], [16950000, 7], [19750000, 8], [24150000, 9], [26450000, 10], [28000000, 11], [30050000, 12], [32400000, 13], [35400000, 14], [39100000, 15], [43850000, 16], [47800000, 17], [51400000, 18], [56300000, 19], [62200000, 20], [68600000, 21], [77500000, 22], [89000000, 23], [103000000, 24], [125000000, 25], [157000000, 26], [206000000, 27], [337000000, 28], [454000000, 29], [550000000, 30], [695000000, 31], [910000000, 32], [1400000000, 33], [Infinity, 34]],
  B: [[6200000, 0], [6500000, .25], [6850000, .5], [7300000, .75], [9200000, 1], [10750000, 1.5], [11250000, 2], [11600000, 2.5], [12600000, 3], [13600000, 4], [14950000, 5], [16400000, 6], [18450000, 7], [21850000, 8], [26000000, 9], [27700000, 10], [29350000, 11], [31450000, 12], [33950000, 13], [37100000, 14], [41100000, 15], [45800000, 16], [49500000, 17], [53800000, 18], [58500000, 19], [64000000, 20], [71000000, 21], [80000000, 22], [93000000, 23], [109000000, 24], [129000000, 25], [163000000, 26], [211000000, 27], [374000000, 28], [459000000, 29], [555000000, 30], [704000000, 31], [957000000, 32], [1405000000, 33], [Infinity, 34]],
  C: [[6600000, 0], [6950000, .25], [7350000, .5], [7800000, .75], [8850000, 1], [9800000, 1.25], [10950000, 1.5], [11200000, 1.75], [12050000, 2], [12950000, 3], [14150000, 4], [15550000, 5], [17050000, 6], [19500000, 7], [22700000, 8], [26600000, 9], [28100000, 10], [30100000, 11], [32600000, 12], [35400000, 13], [38900000, 14], [43000000, 15], [47400000, 16], [51200000, 17], [55800000, 18], [60400000, 19], [66700000, 20], [74500000, 21], [83200000, 22], [95600000, 23], [110000000, 24], [134000000, 25], [169000000, 26], [221000000, 27], [390000000, 28], [463000000, 29], [561000000, 30], [709000000, 31], [965000000, 32], [1419000000, 33], [Infinity, 34]]
};
export const terRate = (kat, bruto) => TER[kat].find(([hi]) => bruto <= hi)[1];

export const JENIS = [
  ['brg', 'Belanja barang (PPh 22 + PPN)'],
  ['jasa', 'Jasa / sewa selain tanah-bangunan (PPh 23 + PPN)'],
  ['pri', 'Jasa dari orang pribadi bukan pegawai (PPh 21)'],
  ['tanah', 'Sewa tanah / bangunan (PPh 4 ayat 2)'],
  ['honor', 'Honorarium ASN/PNS (PPh 21)'],
  ['pes', 'Hadiah / peserta kegiatan (PPh 21)'],
  ['upah', 'Upah harian tenaga kerja lepas (PPh 21)'],
  ['gaji', 'Gaji / penghasilan tetap bulanan (PPh 21 TER)']
];

const NOTE_SETOR = 'Setor paling lambat tanggal 15 bulan berikutnya setelah masa pajak berakhir (PMK 81/2024).';

function barangJasa(p, tipe) {
  const V = +p.v || 0;
  if (V <= 0) return { kosong: true };
  const kenaPPN = !!p.ppn;
  const DPP = kenaPPN && p.inc ? r0(V * 100 / 111) : V;               // DPP = 100/111 x harga (slide 38)
  const dppLain = kenaPPN ? DPP * 11 / 12 : 0;                         // DPP nilai lain 11/12 (slide 57, 59)
  const ppnAda = kenaPPN ? r0(dppLain * 0.12) : 0;                     // PPN 12% x DPP nilai lain
  const pungutPPN = kenaPPN && !p.via && !p.exPpn && DPP > BATAS;      // bendahara memungut jika > Rp2 jt (slide 61)

  let pph = 0, dasar = 'Tidak ada PPh yang dipotong';
  if (p.via) dasar = 'Dibayar lewat UP/Pihak Lain (pajak sudah dipungut pihak lain)';
  else if (p.exPph) dasar = 'Dikecualikan dari pemotongan/pemungutan PPh';
  else if (p.sk === 'skb') dasar = 'Rekanan memiliki SKB: tidak dipotong PPh';
  else if (tipe === 'brg' && DPP <= BATAS) dasar = 'Pembelian ≤ Rp2.000.000 (tidak dipecah-pecah): tidak dipungut PPh 22';
  else if (p.sk === 'pp55') { pph = r0(DPP * 0.005); dasar = 'PPh Pasal 4 ayat (2) final 0,5% (rekanan ber-Surat Keterangan PP 55/2022)'; }
  else if (tipe === 'brg') { pph = r0(DPP * 0.015); dasar = 'PPh Pasal 22 = 1,5% x DPP'; }
  else { pph = r0(DPP * 0.02); dasar = 'PPh Pasal 23 = 2% x DPP (tidak ada batas minimum)'; }

  const tagihan = DPP + ppnAda;
  const ppnSetor = pungutPPN ? ppnAda : 0;
  const bayar = tagihan - ppnSetor - pph;
  const rows = [{ k: 'Nilai transaksi tanpa pajak (DPP)', v: DPP, b: 1 }];
  if (kenaPPN) {
    rows.push({ k: 'DPP nilai lain (11/12 x DPP)', v: r0(dppLain) });
    rows.push({ k: 'PPN (12% x DPP nilai lain)', v: ppnAda });
  }
  rows.push({ k: dasar, v: pph, c: pph ? 'er' : 'mu' });
  rows.push({ k: 'Total tagihan rekanan (DPP + PPN)', v: tagihan });
  if (pungutPPN) rows.push({ k: 'PPN dipungut bendahara', v: ppnSetor });
  rows.push({ k: 'Dibayar ke rekanan', v: bayar, b: 1, c: 'ok' });
  rows.push({ k: 'Disetor bendahara ke kas negara (PPN + PPh)', v: ppnSetor + pph, b: 1 });
  const notes = [];
  if (pungutPPN) notes.push(p.rek === 'pkp'
    ? 'PPN dipungut bendahara: Faktur Pajak kode 020 (rekanan PKP).'
    : 'Rekanan bukan PKP: instansi menyetor PPN dengan billing kode akun pajak 411211, kode jenis setoran 108 (PER-11/PJ/2025 Pasal 126).');
  else if (kenaPPN && !p.via && !p.exPpn) notes.push(p.rek === 'pkp'
    ? 'Nilai ≤ Rp2.000.000: PPN dipungut penjual (Faktur Pajak kode 040), bukan bendahara.'
    : 'Nilai ≤ Rp2.000.000 dari rekanan bukan PKP: bendahara tidak memungut PPN. Rekanan non-PKP tidak dapat menerbitkan Faktur Pajak, dan materi tidak menjelaskan perlakuan PPN untuk kasus ini. Pastikan ke KPP/Kring Pajak 1500200 sebelum membayar PPN di atas harga.');
  else if (kenaPPN) notes.push('PPN tidak dipungut bendahara pada transaksi ini (dikecualikan / dipungut pihak lain).');
  if (pph) notes.push(NOTE_SETOR);
  return { rows, a: DPP, ppn: ppnAda, pph, bayar, notes, ket: (tipe === 'brg' ? 'Belanja barang' : 'Jasa/sewa') };
}

// Hitung mundur (gross-up): nilai p.v = uang BERSIH yang harus diterima rekanan; DPP dicari agar pembayaran ke rekanan = nilai itu.
// Harga dianggap BELUM termasuk PPN. Dicoba dua rezim (DPP <= Rp2 jt dan > Rp2 jt) lalu diverifikasi dengan perhitungan maju.
function bersihKeDpp(p, tipe) {
  const V = +p.v || 0;
  if (V <= 0) return { kosong: true };
  const fwd = d => barangJasa({ ...p, v: d, inc: false, net: false }, tipe);
  const kOf = d => fwd(d).bayar / d;
  const kKecil = kOf(1e6), kBesar = kOf(1e9);
  let d = V / kKecil;
  if (!(d <= BATAS)) d = V / kBesar;
  d = r0(d);
  let best = null;
  for (let x = d - 5; x <= d + 5; x++) {
    if (x <= 0) continue;
    const r = fwd(x);
    if (r.bayar >= V) { best = { x, r }; break; }           // DPP terkecil yang cukup
  }
  if (!best) best = { x: d, r: fwd(d) };
  const R = best.r, selisih = R.bayar - V;
  R.rows = [{ k: 'Uang bersih yang harus diterima rekanan (diminta)', v: V, b: 1 },
    { k: 'Harga kontrak / DPP hasil hitung mundur', v: best.x, b: 1 }, ...R.rows];
  R.notes = [`Hitung mundur: cantumkan harga ${'Rp ' + new Intl.NumberFormat('id-ID').format(best.x)} (belum termasuk PPN) di SPK/kontrak sejak awal agar rekanan menerima bersih sesuai permintaan. Pastikan kewajaran harga (HPS) dan kecukupan anggaran sebesar total beban.`,
    ...(selisih ? [`Karena pembulatan rupiah, rekanan menerima selisih Rp ${selisih} dari yang diminta.`] : []), ...R.notes];
  R.ket = R.ket + ' (hitung mundur)';
  return R;
}

function pribadi(p) {
  const V = +p.v || 0;
  if (V <= 0) return { kosong: true };
  const cum = (+p.cum || 0) * 0.5;
  const dasar = V * 0.5;
  const pph = r0(pasal17(cum + dasar) - pasal17(cum));                 // Bruto x 50% x Pasal 17 (slide 19, 29)
  return {
    rows: [
      { k: 'Penghasilan bruto', v: V, b: 1 },
      { k: 'Dasar pengenaan (50% x bruto)', v: r0(dasar) },
      { k: 'PPh Pasal 21 (tarif Pasal 17)', v: pph, c: 'er' },
      { k: 'Diterima penerima penghasilan', v: V - pph, b: 1, c: 'ok' }],
    a: V, ppn: 0, pph, bayar: V - pph,
    notes: ['Berlaku untuk penerima orang pribadi yang bukan ASN dan bukan pegawai. Isi akumulasi bruto tahun berjalan agar lapisan tarif progresif terhitung benar.', NOTE_SETOR],
    ket: 'Jasa orang pribadi'
  };
}

function tanah(p) {
  const V = +p.v || 0;
  if (V <= 0) return { kosong: true };
  const pph = r0(V * 0.10);                                            // slide 51-52
  return {
    rows: [{ k: 'Harga sewa', v: V, b: 1 }, { k: 'PPh Pasal 4 ayat (2) final 10%', v: pph, c: 'er' }, { k: 'Dibayar ke pemilik', v: V - pph, b: 1, c: 'ok' }],
    a: V, ppn: 0, pph, bayar: V - pph, notes: [NOTE_SETOR], ket: 'Sewa tanah/bangunan'
  };
}

function honor(p) {
  const V = +p.v || 0;
  if (V <= 0) return { kosong: true };
  const rt = { '12': 0, '3': .05, '4': .15 }[p.gol] ?? 0;             // slide 17
  const pph = r0(V * rt);
  return {
    rows: [{ k: 'Honorarium bruto', v: V, b: 1 }, { k: `PPh Pasal 21 (${rt * 100}% x bruto)`, v: pph, c: pph ? 'er' : 'mu' }, { k: 'Honorarium diterima', v: V - pph, b: 1, c: 'ok' }],
    a: V, ppn: 0, pph, bayar: V - pph, notes: pph ? [NOTE_SETOR] : [], ket: 'Honorarium'
  };
}

function peserta(p) {
  const V = +p.v || 0;
  if (V <= 0) return { kosong: true };
  const cum = +p.cum || 0;
  const pph = r0(pasal17(cum + V) - pasal17(cum));                     // Bruto x tarif Pasal 17 (slide 19, 31)
  return {
    rows: [{ k: 'Hadiah / penghasilan bruto', v: V, b: 1 }, { k: 'PPh Pasal 21 (tarif Pasal 17)', v: pph, c: 'er' }, { k: 'Diterima peserta', v: V - pph, b: 1, c: 'ok' }],
    a: V, ppn: 0, pph, bayar: V - pph, notes: [NOTE_SETOR], ket: 'Hadiah/peserta kegiatan'
  };
}

function upah(p) {
  const w = +p.w || 0, n = +p.n || 0;
  if (w <= 0 || n <= 0) return { kosong: true };
  const total = w * n;
  let pph = 0, dasar = '', warn = null;
  if (w <= 450000) {
    if (total <= 2500000) dasar = 'Upah harian ≤ Rp450.000 dan akumulasi sebulan ≤ Rp2.500.000: PPh 21 nihil';
    else warn = 'Upah harian ≤ Rp450.000 tetapi akumulasi sebulan melebihi Rp2.500.000. Kasus ini tidak dijelaskan di materi, jadi tidak dihitung otomatis. Konsultasikan ke KPP.';
  } else if (w <= 2500000) { pph = r0(total * 0.005); dasar = 'Upah harian > Rp450.000 s.d. Rp2.500.000: 0,5% x bruto'; }
  else { pph = r0(pasal17(w * 0.5)) * n; dasar = 'Upah harian > Rp2.500.000: tarif Pasal 17 x 50% x bruto'; }
  if (warn) return { rows: [{ k: 'Total upah bruto', v: total, b: 1 }], a: total, ppn: 0, pph: null, notes: [], warn, ket: 'Upah harian' };
  return {
    rows: [{ k: 'Total upah bruto', v: total, b: 1 }, { k: dasar, v: pph, c: pph ? 'er' : 'mu' }, { k: 'Upah diterima', v: total - pph, b: 1, c: 'ok' }],
    a: total, ppn: 0, pph, bayar: total - pph, notes: pph ? [NOTE_SETOR] : [], ket: 'Upah harian'
  };
}

function gaji(p) {
  const B = +p.bruto || 0;
  if (B <= 0) return { kosong: true };
  const st = p.st || 'TK0', kat = p.ter || terKat(st);
  const rate = terRate(kat, B);
  const ter = r0(B * rate / 100);
  const iur = +p.iuran || 0;
  if (p.masa !== 'des') {
    return {
      rows: [{ k: `Penghasilan bruto bulan ini`, v: B, b: 1 }, { k: `Status ${st} → TER ${kat}, tarif ${String(rate).replace('.', ',')}%`, v: String(rate).replace('.', ',') + '%' },
        { k: 'PPh Pasal 21 masa ini (TER x bruto)', v: ter, c: ter ? 'er' : 'mu', b: 1 }, { k: 'Diterima (sebelum potongan lain)', v: B - ter, c: 'ok' }],
      a: B, ppn: 0, pph: ter, bayar: B - ter, notes: ['Masa Januari s.d. November memakai TER. Desember dihitung ulang setahun (pilih masa Desember).', NOTE_SETOR], ket: 'Gaji bulanan'
    };
  }
  const G = +p.setahun || B * 12;
  const bj = Math.min(G * 0.05, 6000000);                              // biaya jabatan 5% (maks Rp500 rb/bln = Rp6 jt/thn)
  const neto = G - bj - iur * 12;
  const pt = ptkp(st);
  const pkp = Math.max(0, Math.floor((neto - pt) / 1000) * 1000);
  const setahun = r0(pasal17(pkp));
  const sdh = p.sdh !== '' && p.sdh != null ? +p.sdh : ter * 11;
  const des = setahun - sdh;
  return {
    rows: [{ k: 'Penghasilan bruto setahun', v: G }, { k: 'Biaya jabatan (5%, maks Rp6.000.000)', v: r0(bj) }, { k: 'Iuran pensiun setahun', v: iur * 12 },
      { k: 'Penghasilan neto', v: r0(neto), b: 1 }, { k: `PTKP ${st}`, v: pt }, { k: 'Penghasilan Kena Pajak (dibulatkan ke bawah ribuan)', v: pkp },
      { k: 'PPh Pasal 21 setahun (tarif Pasal 17)', v: setahun }, { k: 'PPh yang sudah dipotong Jan–Nov', v: sdh },
      { k: 'PPh Pasal 21 masa Desember', v: des, c: des > 0 ? 'er' : 'ok', b: 1 }],
    a: B, ppn: 0, pph: Math.max(0, des), bayar: B - Math.max(0, des),
    notes: [des < 0 ? 'Hasil negatif: PPh Jan–Nov lebih besar dari PPh setahun (lebih potong). Nilai yang dipakai di form dianggap 0.' : NOTE_SETOR,
      'Bila gaji berubah selama setahun, isi "bruto setahun" dan "PPh sudah dipotong" sesuai kenyataan.'], ket: 'Gaji Desember'
  };
}

export function hitung(jenis, p) {
  switch (jenis) {
    case 'brg': return p.net ? bersihKeDpp(p, 'brg') : barangJasa(p, 'brg');
    case 'jasa': return p.net ? bersihKeDpp(p, 'jasa') : barangJasa(p, 'jasa');
    case 'pri': return pribadi(p);
    case 'tanah': return tanah(p);
    case 'honor': return honor(p);
    case 'pes': return peserta(p);
    case 'upah': return upah(p);
    case 'gaji': return gaji(p);
  }
  return { kosong: true };
}
