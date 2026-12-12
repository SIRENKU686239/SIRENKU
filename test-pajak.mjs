import {hitung,TER,terKat,terRate,ptkp,pasal17} from './pajak.js';
let ok=0,bad=0;
const eq=(name,got,exp)=>{const p=JSON.stringify(got)===JSON.stringify(exp);p?ok++:bad++;console.log((p?'PASS':'FAIL')+'  '+name+'  hasil='+JSON.stringify(got)+(p?'':'  seharusnya='+JSON.stringify(exp)))};
const B={ppn:false,inc:false,rek:'pkp',sk:'biasa',exPph:false,exPpn:false,via:false};

// Tabel TER: jumlah lapisan sesuai slide (44 / 40 / 41)
eq('TER A 44 lapisan',TER.A.length,44);eq('TER B 40 lapisan',TER.B.length,40);eq('TER C 41 lapisan',TER.C.length,41);
// PTKP & kategori (slide 11, 13)
eq('PTKP TK0',ptkp('TK0'),54e6);eq('PTKP TK1',ptkp('TK1'),58.5e6);eq('PTKP K1',ptkp('K1'),63e6);eq('PTKP K2',ptkp('K2'),67.5e6);eq('PTKP K3',ptkp('K3'),72e6);
eq('Kategori TK0/TK1/K0 = A',['TK0','TK1','K0'].map(terKat),['A','A','A']);
eq('Kategori TK2/TK3/K1/K2 = B',['TK2','TK3','K1','K2'].map(terKat),['B','B','B','B']);eq('Kategori K3 = C',terKat('K3'),'C');
// Pasal 17 (slide 12)
eq('Pasal17 60jt',pasal17(60e6),3e6);eq('Pasal17 28,2jt',pasal17(28.2e6),1.41e6);eq('Pasal17 250jt',pasal17(250e6),3e6+28.5e6);

// Slide 21-23: Raka, bruto 8jt, TER A -> 1,5% = 120.000
eq('S21 TER A 8jt (override A)',hitung('gaji',{bruto:8e6,st:'K1',ter:'A',masa:'bln'}).pph,120000);
// Slide 23: Desember: setahun 96jt, K/1, sudah dipotong 1.320.000 -> 90.000
const d=hitung('gaji',{bruto:8e6,st:'K1',masa:'des',setahun:96e6,sdh:'1320000'});
eq('S23 PKP 28,2jt',d.rows.find(r=>r.k.startsWith('Penghasilan Kena Pajak')).v,28.2e6);
eq('S23 PPh setahun 1.410.000',d.rows.find(r=>r.k.startsWith('PPh Pasal 21 setahun')).v,1410000);
eq('S23 PPh Desember 90.000',d.pph,90000);
// Status K/1 sebenarnya TER B (slide 13): 8jt -> 1,00% = 80.000
eq('K1 otomatis TER B',hitung('gaji',{bruto:8e6,st:'K1',masa:'bln'}).pph,80000);
// Batas lapisan TER
eq('TER A 5.400.000 = 0%',terRate('A',5400000),0);eq('TER A 5.400.001 = 0,25%',terRate('A',5400001),.25);eq('TER A 1,4M+ = 34%',terRate('A',1400000001),34);

// Slide 25: ASN Gol III honor 1.850.000 -> 92.500, diterima 1.757.500
let r=hitung('honor',{gol:'3',v:1850000});eq('S25 honor Gol III pph',r.pph,92500);eq('S25 diterima',r.bayar,1757500);
eq('Honor Gol II 0%',hitung('honor',{gol:'12',v:1850000}).pph,0);eq('Honor Gol IV 15%',hitung('honor',{gol:'4',v:1000000}).pph,150000);
// Slide 27: upah 200.000 x 5 hari -> 0
eq('S27 upah harian nihil',hitung('upah',{w:200000,n:5}).pph,0);
eq('Upah harian 500rb x 2 = 0,5%',hitung('upah',{w:500000,n:2}).pph,5000);
eq('Upah harian 3jt x 1 = 5% x 50%',hitung('upah',{w:3e6,n:1}).pph,75000);
eq('Upah <=450rb tapi >2,5jt/bln = tidak dihitung',hitung('upah',{w:400000,n:7}).pph,null);
// Slide 29: OP bukan pegawai 4jt -> 100.000, diterima 3.900.000
r=hitung('pri',{v:4e6});eq('S29 PPh21 bukan pegawai',r.pph,100000);eq('S29 diterima',r.bayar,3900000);
// Slide 31: hadiah lomba 2jt -> 100.000, diterima 1.900.000
r=hitung('pes',{v:2e6});eq('S31 hadiah pph',r.pph,100000);eq('S31 diterima',r.bayar,1900000);

// Slide 37: konsumsi 1.500.000 (<2jt) -> PPh 0, PPN tidak dipungut
r=hitung('brg',{...B,v:1500000});eq('S37 PPh22 0',r.pph,0);eq('S37 bayar penuh',r.bayar,1500000);
// Slide 38: ATK 2.442.000 incl PPN -> DPP 2.200.000, PPh22 33.000, bayar 2.167.000
r=hitung('brg',{...B,v:2442000,ppn:true,inc:true});eq('S38 DPP',r.a,2200000);eq('S38 PPh22',r.pph,33000);eq('S38 bayar rekanan',r.bayar,2167000);eq('S38 PPN',r.ppn,242000);
// Slide 39: sama + surat keterangan PP55 -> PPh 4(2) 0,5% = 11.000, bayar 2.189.000
r=hitung('brg',{...B,v:2442000,ppn:true,inc:true,sk:'pp55'});eq('S39 PPh 4(2)',r.pph,11000);eq('S39 bayar rekanan',r.bayar,2189000);
// Slide 45: catering 5jt -> PPh 23 100.000, bayar 4.900.000
r=hitung('jasa',{...B,v:5e6});eq('S45 PPh23',r.pph,100000);eq('S45 bayar',r.bayar,4900000);
// Slide 46: CV 10jt -> 200.000 / 9.800.000
r=hitung('jasa',{...B,v:1e7});eq('S46 PPh23',r.pph,200000);eq('S46 bayar',r.bayar,9800000);
// Slide 47: PP55 -> 0,5% = 50.000 / 9.950.000
r=hitung('jasa',{...B,v:1e7,sk:'pp55'});eq('S47 PPh 4(2)',r.pph,50000);eq('S47 bayar',r.bayar,9950000);
// Slide 52: sewa gedung 4jt -> 400.000 / 3.600.000
r=hitung('tanah',{v:4e6});eq('S52 PPh 4(2) 10%',r.pph,400000);eq('S52 bayar',r.bayar,3600000);
// Slide 59: scanner 2.331.000 incl PPN -> DPP 2,1jt, DPP nilai lain 1.925.000, PPN 231.000 (dipungut bendahara)
r=hitung('brg',{...B,v:2331000,ppn:true,inc:true});
eq('S59 DPP',r.a,2100000);eq('S59 DPP nilai lain',r.rows.find(x=>x.k.startsWith('DPP nilai lain')).v,1925000);eq('S59 PPN',r.ppn,231000);
eq('S59 PPN dipungut bendahara',r.rows.some(x=>x.k==='PPN dipungut bendahara'),true);
// Slide 60: scanner 1.100.000 (<2jt) -> PPN terutang 121.000 tapi tidak dipungut bendahara
r=hitung('brg',{...B,v:1100000,ppn:true,inc:false});eq('S60 PPN terutang',r.ppn,121000);eq('S60 tidak dipungut bendahara',r.rows.some(x=>x.k==='PPN dipungut bendahara'),false);eq('S60 PPh22 0',r.pph,0);
// Batas tepat Rp2.000.000 ("paling banyak") tidak dipungut; Rp2.000.001 dipungut
eq('Batas 2.000.000 tidak dipungut',hitung('brg',{...B,v:2000000}).pph,0);eq('Batas 2.000.001 dipungut',hitung('brg',{...B,v:2000001}).pph,Math.round(2000001*.015));
// Pengecualian (slide 36/44/58)
eq('SKB tidak dipotong',hitung('jasa',{...B,v:1e7,sk:'skb'}).pph,0);
eq('Pengecualian PPh (BBM dll)',hitung('brg',{...B,v:5e6,exPph:true}).pph,0);
eq('UP via Pihak Lain: tidak dipungut',hitung('brg',{...B,v:5e6,ppn:true,via:true}).pph,0);
eq('Pengecualian PPN tidak dipungut',hitung('brg',{...B,v:5e6,ppn:true,exPpn:true}).rows.some(x=>x.k==='PPN dipungut bendahara'),false);
// Progresif: bruto kumulatif sebelumnya 100jt, hadiah 20jt -> (60jt x5% batas) 
eq('Progresif kumulatif',hitung('pes',{v:20e6,cum:50e6}).pph,Math.round(10e6*.05+10e6*.15));

// ===== Hitung mundur (rekanan menerima bersih) =====
const N={ppn:true,inc:false,rek:'non',sk:'biasa',exPph:false,exPpn:false,via:false,net:true};
r=hitung('brg',{...N,v:5e6});eq('Net brg 5jt: DPP',r.a,5076142);eq('Net brg: PPh22',r.pph,76142);eq('Net brg: PPN',r.ppn,558376);eq('Net brg: bayar rekanan',r.bayar,5e6);
r=hitung('jasa',{...N,v:5e6});eq('Net jasa 5jt: DPP',r.a,5102041);eq('Net jasa: PPh23',r.pph,102041);eq('Net jasa: bayar rekanan',r.bayar,5e6);
r=hitung('brg',{...N,ppn:false,v:2e6});eq('Net brg 2jt tanpa PPN: DPP=2jt, tanpa pajak',[r.a,r.pph],[2e6,0]);
r=hitung('brg',{...N,ppn:false,v:2010000});eq('Net brg 2,01jt: melewati batas, PPh22 dipotong',r.bayar,2010000);
r=hitung('brg',{...N,v:5e6,sk:'pp55'});eq('Net PP55: bayar rekanan',r.bayar,5e6);
r=hitung('brg',{...N,v:5e6,sk:'skb'});eq('Net SKB: tanpa PPh, DPP=bersih',[r.a,r.pph,r.bayar],[5e6,0,5e6]);
// Sapuan: untuk banyak nilai, bayar rekanan harus = nilai diminta (selisih maks Rp1 karena pembulatan) dan DPP minimal
let maxSel=0,n=0;
for(const j of ['brg','jasa'])for(const sk of ['biasa','pp55','skb'])for(const ppn of [true,false])for(let v=100000;v<=3e7;v=Math.round(v*1.037)+13){
  const q=hitung(j,{...N,ppn,sk,v});maxSel=Math.max(maxSel,Math.abs(q.bayar-v));n++;}
eq(`Sapuan ${n} kasus: selisih maksimum dari nilai diminta <= Rp1`,maxSel<=1,true);
console.log(`\n${ok} lulus, ${bad} gagal`);process.exit(bad?1:0);
