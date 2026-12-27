import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,runTransaction,collection,doc,onSnapshot,addDoc,updateDoc,deleteDoc,writeBatch,getDocs,serverTimestamp,query,orderBy,setDoc,where} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig,bendahara,superadmin,akun,DOMAIN,waAkun,pengaju,catatspby,monev} from "./firebase-config.js";
import {hitung,JENIS,PTKP_LIST} from "./pajak.js";
import {alatInit} from "./alat.js?v=10";
import {buatNomor} from "./nomor.js";
import * as CFG from "./firebase-config.js";

if(window.pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const fb=initializeApp(firebaseConfig),auth=getAuth(fb),db=getFirestore(fb);
const S={items:[],trx:[],rev:[],metode:[],output:[],timeline:[]};
let tab='ring',pre=null,q='',cut=new Date().toISOString().slice(0,10),user=null,unsub=[],cutInit=false;
const $=id=>document.getElementById(id);
const rp=n=>'Rp '+new Intl.NumberFormat('id-ID').format(Math.round(n||0));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pct=(a,b)=>b>0?a/b*100:0;
const kid=k=>k.replace(/\//g,'_');
// Masuk realisasi: sudah disahkan, atau sudah disetujui bendahara dan No. SPBY-nya terisi.
const inReal=t=>stOf(t)==='approved'||(stOf(t)==='spby'&&!!t.noSpby);
const real=()=>{const m={};S.trx.forEach(t=>{if(t.d<=cut&&inReal(t))m[t.k]=(m[t.k]||0)+t.a});return m};
// Pajak (PPN + PPh) per transaksi. Field 'a' tetap = nilai transaksi TANPA pajak.
const pjk=t=>(+t.ppn||0)+(+t.pph||0);
const realPj=()=>{const m={};S.trx.forEach(t=>{if(t.d<=cut&&inReal(t))m[t.k]=(m[t.k]||0)+pjk(t)});return m};
const taxTxt=t=>pjk(t)?`<br><span class="mu" style="font-size:11.5px">PPN ${rp(t.ppn)} · PPh ${rp(t.pph)}</span>`:'';
window.A={};
const vAlat=alatInit({A,hitung,absen:CFG.absen||[],items:()=>S.items,satOf:i=>satOf(i),penomor:buatNomor({db,doc,collection,query,where,getDocs,runTransaction,serverTimestamp,sid:()=>SID})});
let dp=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e;if(user)draw()});
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
A.install=async()=>{dp.prompt();await dp.userChoice;dp=null;draw()};
function installBtn(){if(standalone)return'';
  if(dp)return '<button class="btn p" onclick="A.install()">📲 Pasang aplikasi</button>';
  if(/iphone|ipad|ipod/i.test(navigator.userAgent))return '<span class="mu">iPhone: Safari → Bagikan → Tambah ke Layar Utama</span>';
  return ''}

// ===== Kunci sesi akun pengaju (hanya 1 orang pada satu waktu) =====
const SID=Math.random().toString(36).slice(2)+Date.now().toString(36),STALE=120000;
const sref=()=>doc(db,'sesi','pengaju');
let hbT=null,sUn=null,pnm='',lmsg='';
const hhmm=ms=>new Date(ms).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
async function claimSession(){
  try{return await runTransaction(db,async tx=>{const s=await tx.get(sref()),d=s.exists()?s.data():null;
    if(d&&d.sid!==SID&&Date.now()-(d.hb||0)<STALE)return {ok:false,who:d.who||'',since:d.since||d.hb};
    tx.set(sref(),{sid:SID,hb:Date.now(),since:(d&&d.sid===SID&&d.since)||Date.now(),who:pnm});return {ok:true}})}
  catch(e){return {ok:false,err:e.message}}}
// hb = waktu AKTIVITAS terakhir pengguna (klik/ketik/gulir/sentuh), bukan sekadar tab terbuka.
// Tanpa aktivitas 2 menit (STALE), pengguna berikutnya boleh masuk dan sesi lama otomatis keluar.
let lastAct=Date.now(),lastSent=0;
const beat=()=>{if(lastAct<=lastSent)return;lastSent=lastAct;updateDoc(sref(),{hb:lastAct,who:pnm}).catch(()=>{})};
const act=()=>{lastAct=Date.now();if(sUn&&lastAct-lastSent>10000)beat()};
['pointerdown','keydown','touchstart','scroll','input'].forEach(ev=>addEventListener(ev,act,{passive:true,capture:true}));
function startSession(){stopSession();lastAct=lastSent=Date.now();hbT=setInterval(beat,10000);
  sUn=onSnapshot(sref(),s=>{const d=s.data();if(d&&d.sid!==SID){lmsg='Anda otomatis keluar karena tidak ada aktivitas 2 menit dan akun pengaju sudah dipakai orang lain.';stopSession();signOut(auth)}},()=>{})}
function stopSession(){if(hbT)clearInterval(hbT);hbT=null;if(sUn)sUn();sUn=null}
async function releaseSession(){stopSession();try{await runTransaction(db,async tx=>{const s=await tx.get(sref());if(s.exists()&&s.data().sid===SID)tx.delete(sref())})}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)act()});

onAuthStateChanged(auth,async u=>{
  stopSession();user=u;cutInit=false;unsub.forEach(f=>f());unsub=[];
  if(!u){const m=lmsg;lmsg='';return login(m)}
  if(isP()){tab='trx';
    const r=await claimSession();
    if(!r.ok){lmsg=r.err?'Gagal memeriksa sesi: '+r.err:`Akun pengaju sedang dipakai${r.who?' oleh '+r.who:''} sejak ${hhmm(r.since)}. Silakan coba lagi setelah pengguna tersebut keluar atau tidak aktif 2 menit.`;user=null;return signOut(auth)}
    startSession()}
  const watch=(name,ord)=>unsub.push(onSnapshot(query(collection(db,name),...(ord?[orderBy(ord,'desc')]:[])),
    s=>{S[name]=s.docs.map(d=>({id:d.id,...d.data()}));if(name==='trx'&&!cutInit){cutInit=true;const mx=S.trx.reduce((m,t)=>t.d>m?t.d:m,'');if(mx>cut)cut=mx}
      if(name==='items')S.items.sort((a,b)=>a.k.localeCompare(b.k,'id',{numeric:true}));draw()},
    e=>alert('Gagal membaca '+name+': '+e.message)));
  watch('items');watch('trx');watch('timeline');if(!isP()&&!isM())watch('metode');if(!isP()&&!isC()&&!isM())watch('rev','ts');if(isM()||isSA())watch('output');if(isM())tab='lap';if(isC())tab='spby';draw();
});

function login(msg=''){
  $('app').innerHTML=`<div class="card login"><img src="icon-192.png" alt=""><h1>SIRENKU</h1><p class="mu">Monitoring Anggaran 🏛️<br>Masuk dengan akun yang dibuat admin.</p>
  <input id="em" type="text" placeholder="Nama pengguna" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username"><input id="pw" type="password" placeholder="Kata sandi">
  <button class="btn p" onclick="A.login()">🔐 Masuk</button><p class="er">${esc(msg)}</p></div>`}
const toEmail=u=>{u=(u||'').trim().toLowerCase();return akun[u]||(u.includes('@')?u:u+'@'+DOMAIN)};
const nm=e=>{e=(e||'').toLowerCase();const r=Object.keys(akun).find(k=>akun[k].toLowerCase()===e);return r||(e.endsWith('@'+DOMAIN)?e.split('@')[0]:(e||'-'))};
A.login=async()=>{try{await signInWithEmailAndPassword(auth,toEmail($('em').value),$('pw').value)}catch(e){login('Nama pengguna atau kata sandi salah.')}};

// Menu: kelompok, label pendek (HP), dan ikon
const NAVG={ring:'Pantau',lap:'Pantau',keg:'Pantau',tl:'Pantau',out:'Pantau',trx:'Transaksi',apv:'Transaksi',spby:'Transaksi',mtd:'Transaksi',imp:'Data',rev:'Data',pjk:'Alat',alat:'Alat'};
const NAVS={ring:'Anggaran',lap:'Laporan',keg:'Kegiatan',tl:'Timeline',out:'Output',trx:'Transaksi',apv:'Setujui',spby:'SPBY',mtd:'Bayar',imp:'Impor',rev:'Riwayat',pjk:'Pajak',alat:'Alat'};
const NAVI={ring:'M3 21h18M6 17v-6M11 17V7M16 17v-4M21 17V4',lap:'M6 3h9l4 4v14H6zM9 12h7M9 16h7',keg:'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',tl:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',out:'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8',trx:'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',apv:'M4 12l5 5L20 6',spby:'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',mtd:'M3 6h18v12H3zM3 10h18M7 15h3',imp:'M12 3v11M8 10l4 4 4-4M4 17v4h16v-4',rev:'M4 12a8 8 0 1 0 3-6L4 9M4 4v5h5M12 8v5l3 2',pjk:'M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1',alat:'M4 8h16v12H4zM9 8V4h6v4M4 13h16'};
const NAVC={ring:'#3b82f6',lap:'#8b5cf6',keg:'#0d9488',tl:'#ea580c',out:'#e11d48',trx:'#d97706',apv:'#16a34a',spby:'#db2777',mtd:'#0891b2',imp:'#6366f1',rev:'#c026d3',pjk:'#059669',alat:'#ca8a04'};
const ico=k=>`<svg class="ni" style="--c:${NAVC[k]}" viewBox="0 0 24 24" aria-hidden="true"><path d="${NAVI[k]}"/></svg>`;

function draw(){
  if(!user)return;
  let T=isP()?[['trx','Ajukan Transaksi','📝'],['pjk','Kalkulator Pajak','🧮'],['alat','Alat Bantu','🧰']]:isC()?[['spby','Catat SPBY','🖊️'],['ring','Rekap Anggaran','🏛️']]:isM()?[['lap','Rekap Laporan','📑'],['keg','Rekap Pelaksanaan Kegiatan','📋'],['tl','Timeline Kegiatan','🗓️'],['out','Monitoring Output','🎯']]:[['ring','Rekap Anggaran','🏛️'],['trx','Transaksi','🧾'],['apv','Persetujuan','✅'],['mtd','Metode Bayar','💳'],['imp','Impor RAB / FA Detail','📥'],['rev','Riwayat Revisi','🕘']];if(isSA())T.splice(1,0,['lap','Rekap Laporan','📑']);if(isB())T=T.filter(t=>t[0]!=='imp'&&t[0]!=='rev');if(!T.some(t=>t[0]===tab))tab=T[0][0];
  $('app').innerHTML=`<header class="hero"><div class="brand"><img src="icon-192.png" alt=""><div><h1>SIRENKU</h1><p>Monitoring Anggaran</p></div></div><div class="hf">
  ${isP()?'':`<label>📅 Realisasi s.d. tanggal<input type="date" id="cut" value="${cut}"></label>`}
  ${installBtn()}<span class="usr">👤 ${esc(nm(user.email))}</span><button class="btn" onclick="A.out()">Keluar</button></div></header>
  <nav class="nav" aria-label="Menu utama">${T.map((t,i)=>{const g=NAVG[t[0]],n=(t[0]==='apv'||t[0]==='spby'||t[0]==='tl')?tabBadge():0;return `${i===0||g!==NAVG[T[i-1][0]]?`<span class="ng">${g}</span>`:''}<button class="tab ${tab===t[0]?'on':''}" title="${t[1]}" ${tab===t[0]?'aria-current="page"':''} onclick="A.go('${t[0]}')">${ico(t[0])}<span class="tl1">${t[1]}</span><span class="tl2">${NAVS[t[0]]}</span>${n?`<b class="nb">${n}</b>`:''}</button>`}).join('')}</nav>
  <div class="pg">
  ${banner()}${tlBanner()}<div id="main">${{ring:vRing,lap:vLap,keg:vKeg,tl:vTl,out:vOut,trx:vTrx,apv:vApv,spby:vSpby,mtd:vMtd,imp:vImp,rev:vRev,pjk:vPjk,alat:vAlat}[tab]()}</div></div>`;
  {const n=document.querySelector('.nav'),o=n&&n.querySelector('.on');if(o)n.scrollLeft=o.offsetLeft-(n.clientWidth-o.offsetWidth)/2}
  if($('cut'))$('cut').onchange=e=>{cut=e.target.value||cut;draw()};
  if(tab==='ring'){drawFlt();drawTbl()}
  else if(isP()&&tab==='trx'&&PF.jt&&$('flt')){drawFlt()}
}
A.go=t=>{tab=t;ed=null;draw()};A.out=async()=>{if(isP())await releaseSession();signOut(auth)};

function vRing(){
  const R=real(),P=S.items.reduce((s,i)=>s+i.p,0),T=S.items.reduce((s,i)=>s+(R[i.k]||0),0);
  if(!S.items.length)return `<div class="card empty"><div class="big">🐷</div><h2 style="justify-content:center">Celengan masih kosong</h2><p class="mu">Belum ada data pagu.${isB()||isC()?' Minta superadmin mengimpor file RAB atau FA Detail SAKTI.':' Impor file RAB Excel atau FA Detail SAKTI di menu “Impor RAB / FA Detail”.'}</p>${isB()||isC()?'':`<button class="btn p" onclick="A.go('imp')">📥 Buka menu impor</button>`}</div>`;
  const sisa=P-T,sp=pct(T,P);
  return `<div class="stats">
  <div class="st s1"><span class="ic">💰</span><div class="k">Pagu anggaran</div><div class="v">${rp(P)}</div></div>
  <div class="st s2"><span class="ic">🧾</span><div class="k">Realisasi s.d. ${cut}</div><div class="v">${rp(T)}</div></div>
  <div class="st s3 ${sisa<0?'neg':''}"><span class="ic">${sisa<0?'🚨':'🐷'}</span><div class="k">Sisa anggaran</div><div class="v ${sisa<0?'er':'ok'}">${rp(sisa)}</div></div>
  <div class="st s4"><span class="ic">📈</span><div class="k">Serapan</div><div class="v">${sp.toFixed(2)}%</div><div class="bar ${sp>100?'over':''}"><i style="width:${Math.min(100,sp)}%"></i></div></div></div>
  <div class="card"><h2>🔎 Filter anggaran</h2><div id="flt"></div></div>
  <div class="card" id="rinc" hidden><div class="top"><h2>📋 Rincian per item</h2><div class="f"><button class="btn" onclick="A.exAll(true)">⊞ Buka semua rincian</button><button class="btn" onclick="A.exAll(false)">⊟ Tutup semua</button><input id="q" placeholder="🔍 Cari kode / uraian / rincian…" value="${esc(q)}"></div></div><div class="sc" id="tbl"></div></div>`}
const dl=n=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(n);
let ex=new Map();
const hasD=i=>(i.d||[]).length>0;
const dtext=x=>(x.u+' '+(x.r||'')+' '+(x.g||'')).toLowerCase();

// Satker dibaca dari uraian. Nama kabupaten diperiksa lebih dulu, karena uraiannya bisa juga memuat kata "Provinsi".
const SATKER=['Provinsi','Lingga','Karimun','Natuna','Anambas'];
const satTxt=s=>[...SATKER.slice(1),'Provinsi'].find(n=>new RegExp('\\b'+n+'\\b','i').test(s||''))||'';
// Label satker dari "Unit Kerja" di PDF DIPA (mis. "686115 · Sekretariat Bawaslu Kota Batam" -> "Kota Batam"). Data lama tanpa unit kerja memakai pembacaan uraian.
const satLabel=s=>{const t=String(s).replace(/^\d+\s*·\s*/,'').replace(/^sekretariat\s+bawaslu\s+/i,'').trim();return t===t.toUpperCase()?t.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase()):t};
const satOf=i=>(i.L&&i.L.sk)?satLabel(i.L.sk):(satTxt(i.L&&i.L.sb)||satTxt(i.u));
const satList=()=>[...new Set(S.items.map(satOf).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id'));
const itemSat=o=>o.L&&o.L.sk?String(o.L.sk).split(' ')[0]:(/^\d{6}\./.test(o.k)?o.k.slice(0,6):'');

// ---- Filter bertingkat: satker > program > kegiatan > KRO > RO > komponen > sub komponen > akun (+ rincian belanja) ----
const LV=[['sk','Satker'],['pg','Program'],['kg','Kegiatan'],['kr','KRO / Output'],['ro','RO / Sub Output'],['kp','Komponen'],['sb','Sub komponen'],['ak','Akun']];
const F={sk:[],pg:[],kg:[],kr:[],ro:[],kp:[],sb:[],ak:[]};let fd='',openLv=null;
const KRE=/^(?:\d{6}\.)?(\d{3}\.\d{2}\.[A-Z]{2})\.(\d{4})\.([A-Z]{3})\.(\d{3})\.(\d{3})(?:\.([A-Z]{1,2}))?\.(\d{6})$/;
function H(i){
  const id={sk:satOf(i),pg:'',kg:'',kr:'',ro:'',kp:'',sb:'',ak:''},cd={...id},m=KRE.exec(i.k);
  if(m){const[,pg,kg,kr,ro,kp,sb,ak]=m;
    id.pg=pg;cd.pg=pg;
    id.kg=pg+'.'+kg;cd.kg=kg;
    id.kr=id.kg+'.'+kr;cd.kr=kg+'.'+kr;
    id.ro=id.kr+'.'+ro;cd.ro=kg+'.'+kr+'.'+ro;
    id.kp=id.ro+'.'+kp;cd.kp=kp;
    if(sb){id.sb=id.kp+'.'+sb;cd.sb=sb}
    id.ak=ak;cd.ak=ak}
  return {id,cd}}
const nmL=(i,lv)=>lv==='sk'?'':((i.L&&i.L[lv])||'');
const passSel=(i,skip)=>{const h=H(i).id;return LV.every(([lv])=>lv===skip||!F[lv].length||F[lv].includes(h[lv]))};
function opts(lv){const m=new Map();
  S.items.forEach(i=>{if(!passSel(i,lv))return;const h=H(i),id=h.id[lv];if(!id)return;
    const n=nmL(i,lv),e=m.get(id);if(!e)m.set(id,{id,c:h.cd[lv],n});else if(!e.n&&n)e.n=n});
  return [...m.values()].map(x=>({id:x.id,t:x.c+(x.n?' — '+x.n:'')})).sort((a,b)=>a.id.localeCompare(b.id,'id',{numeric:true}))}
const filterOn=()=>LV.some(([lv])=>F[lv].length)||!!fd.trim()||!!q.trim();
const md=i=>{const dq=fd.trim().toLowerCase();return dq?(i.d||[]).filter(x=>dtext(x).includes(dq)):(i.d||[])};
function sel(){const ql=q.toLowerCase(),dq=fd.trim().toLowerCase();
  return S.items.filter(i=>passSel(i)&&(!dq||(i.d||[]).some(x=>dtext(x).includes(dq)))&&((i.k+i.u).toLowerCase().includes(ql)||(!!ql&&(i.d||[]).some(x=>dtext(x).includes(ql)))))}
function drawFlt(){const el=$('flt');if(!el)return;
  const oldSc=el.querySelector('.ms[open] .mp'),sc=oldSc?oldSc.scrollTop:0;
  for(let k=0;k<2;k++)LV.forEach(([lv])=>{if(F[lv].length){const ids=new Set(opts(lv).map(o=>o.id));F[lv]=F[lv].filter(x=>ids.has(x))}});
  const dts=[...new Set(S.items.filter(i=>passSel(i)).flatMap(i=>(i.d||[]).map(x=>x.u)))].sort((a,b)=>a.localeCompare(b,'id')).slice(0,500);
  const hasL=S.items.some(i=>i.L);
  el.innerHTML=(hasL?'':'<p class="wr">Nama program/kegiatan/KRO/RO belum tersimpan, jadi daftar di bawah hanya menampilkan kode. Impor ulang PDF DIPA di menu “Impor RAB / FA Detail” untuk memunculkan namanya.</p>')+
  '<div class="fg">'+LV.map(([lv,lb])=>{const o=opts(lv),n=F[lv].length,one=n===1?o.find(x=>x.id===F[lv][0]):null;
    const cap=n===0?`Semua (${o.length})`:n===1?(one?one.t:'1 dipilih'):`${n} dipilih`;
    return `<div class="fl"><span class="fk">${lb}${n?` <span class="chip">${n}</span>`:''}</span>
    <details class="ms" data-lv="${lv}" ${openLv===lv?'open':''} ontoggle="A.fo(this)"><summary class="${n?'on':''}">${esc(cap)}</summary>
    <div class="mp"><div class="mh"><input type="search" placeholder="Cari…" oninput="A.fsq(this)"><button type="button" class="btn" data-lv="${lv}" onclick="A.fall(this.dataset.lv)">Pilih semua</button><button type="button" class="btn" data-lv="${lv}" onclick="A.fclr(this.dataset.lv)">Kosongkan</button></div>
    <div class="ml">${o.map(x=>`<label class="mo"><input type="checkbox" data-lv="${lv}" data-id="${esc(x.id)}" ${F[lv].includes(x.id)?'checked':''} onchange="A.fm(this.dataset.lv,this.dataset.id,this.checked)"><span>${esc(x.t)}</span></label>`).join('')||'<span class="mu">Tidak ada pilihan.</span>'}</div></div></details></div>`}).join('')+
  `<label class="fl"><span class="fk">Rincian belanja (detail)</span><input id="fd" list="fdl" placeholder="ketik / pilih uraian rincian…" value="${esc(fd)}" oninput="A.fdt(this.value)"></label></div>
  <datalist id="fdl">${dts.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
  <div class="top" style="margin:12px 0 0"><div id="fsum" class="sum"></div><button class="btn" onclick="A.fr()">↺ Reset filter</button></div>`;
  const nw=el.querySelector('.ms[open] .ml');if(nw)nw.scrollTop=sc;
  drawSum()}
function drawSum(){const el=$('fsum');if(!el)return;
  if(!filterOn()){el.innerHTML='<span class="mu">Pilih satu atau beberapa filter untuk menampilkan total dan rincian per item.</span>';return}
  const rows=sel(),R=real(),dq=fd.trim(),P0=S.items.reduce((s,i)=>s+i.p,0);
  const P=rows.reduce((s,i)=>s+(dq?md(i).reduce((x,y)=>x+y.a,0):i.p),0),nd=dq?rows.reduce((s,i)=>s+md(i).length,0):0;
  let h=`<div><span class="k">Hasil filter</span><b>${rows.length} akun${dq?` · ${nd} rincian`:''}</b></div><div class="big"><span class="k">Total pagu terfilter</span><b>${rp(P)}</b><span class="mu">${pct(P,P0).toFixed(2)}% dari total pagu</span></div>`;
  {const RPj=realPj(),T=rows.reduce((s,i)=>s+(dq?sumKeys(i,md(i),realD(i)):(R[i.k]||0)),0),TXp=rows.reduce((s,i)=>s+(dq?sumKeys(i,md(i),realD(i,pjk)):(RPj[i.k]||0)),0);
    h+=`<div><span class="k">Realisasi tanpa pajak s.d. ${cut}</span><b>${rp(T)}</b></div><div><span class="k">Pajak (PPN+PPh) s.d. ${cut}</span><b>${rp(TXp)}</b></div><div><span class="k">Sisa</span><b class="${P-T<0?'er':'ok'}">${rp(P-T)}</b></div><div><span class="k">Serapan</span><b>${pct(T,P).toFixed(2)}%</b></div>`}
  el.innerHTML=h}
A.fm=(lv,id,on)=>{const l=F[lv],i=l.indexOf(id);if(on&&i<0)l.push(id);if(!on&&i>=0)l.splice(i,1);openLv=lv;drawFlt();drawTbl()};
A.fall=lv=>{F[lv]=opts(lv).map(o=>o.id);openLv=lv;drawFlt();drawTbl()};
A.fclr=lv=>{F[lv]=[];openLv=lv;drawFlt();drawTbl()};
A.fo=d=>{const lv=d.dataset.lv;if(d.open)openLv=lv;else if(openLv===lv)openLv=null};
A.fsq=inp=>{const t=inp.value.toLowerCase();inp.closest('.mp').querySelectorAll('.mo').forEach(m=>{m.style.display=m.textContent.toLowerCase().includes(t)?'':'none'})};
document.addEventListener('click',e=>{if(!e.target.closest||e.target.closest('.ms'))return;document.querySelectorAll('.ms[open]').forEach(d=>{d.open=false})});
A.fdt=v=>{fd=v;drawSum();drawTbl()};
A.fr=()=>{LV.forEach(([lv])=>F[lv]=[]);fd='';q='';openLv=null;draw()};

const isOpen=(i,ql)=>hasD(i)&&(ex.has(i.k)?ex.get(i.k):!!fd.trim()||(!!ql&&!(i.k+i.u).toLowerCase().includes(ql)&&i.d.some(x=>dtext(x).includes(ql))));
A.tg=k=>{const i=S.items.find(x=>x.k===k);if(!i)return;ex.set(k,!isOpen(i,q.toLowerCase()));drawTbl()};
A.exAll=v=>{ex=new Map(S.items.filter(hasD).map(i=>[i.k,v]));drawTbl()};
function detHtml(i,dd){
  const d=dd||i.d,tot=d.reduce((s,x)=>s+x.a,0),m=realD(i),full=d.length===i.d.length;let g=null,
  h=`<div class="sc"><table class="dt"><tr><th>Rincian belanja</th><th class="r">Volume</th><th class="r">Harga satuan</th><th class="r">Pagu</th><th class="r">Realisasi</th><th class="r">Sisa</th></tr>`;
  const tail=(p,r)=>`<td class="r">${rp(p)}</td><td class="r">${rp(r)}</td><td class="r ${p-r<0?'er':''}">${rp(p-r)}</td>`;
  d.forEach(x=>{const xg=x.g||'';
    if(xg!==g){g=xg;if(g){const G=d.filter(y=>(y.g||'')===g);h+=`<tr class="gr"><td colspan="3">▸ ${esc(g)}</td>${tail(G.reduce((s,y)=>s+y.a,0),sumKeys(i,G,m))}</tr>`}}
    h+=`<tr><td class="${xg?'in':''}">${esc(x.u)}${x.r?` <span class="mu">[${esc(x.r)}]</span>`:''}</td><td class="r">${x.v!=null?dl(x.v)+' '+esc(x.s||''):''}</td><td class="r">${rp(x.h)}</td>${tail(x.a,sumKeys(i,[x],m))}</tr>`});
  if(full&&m[''])h+=`<tr><td colspan="4" class="wr">⚠ Realisasi yang belum dipilih rinciannya (perbaiki di menu Transaksi)</td><td class="r wr">${rp(m[''])}</td><td></td></tr>`;
  if(full&&tot!==i.p)h+=`<tr><td colspan="3" class="wr">⚠ Selisih rincian terhadap pagu akun</td><td class="r wr">${rp(i.p-tot)}</td><td></td><td></td></tr>`;
  return h+'</table></div>'}
function drawTbl(){
  if(isP()){const e=$('pkl_pf');if(e)e.innerHTML=pkList('pf');return}
  const R=real(),RP=realPj(),el=$('tbl');if(!el)return;$('q').oninput=e=>{q=e.target.value;drawSum();drawTbl()};
  $('rinc').hidden=!filterOn();if(!filterOn())return;
  const ql=q.toLowerCase(),dq=fd.trim(),rows=sel();let TP=0,TR=0,TX=0;
  el.innerHTML=`<table><tr><th>Kode</th><th>Uraian</th><th class="r">Pagu${dq?' (terfilter)':''}</th><th class="r">Realisasi (tanpa pajak)</th><th class="r">Pajak</th><th class="r">Sisa</th><th class="r">%</th></tr>`+
  rows.map(i=>{const dd=md(i),pg=dq?dd.reduce((x,y)=>x+y.a,0):i.p,r=dq?sumKeys(i,dd,realD(i)):(R[i.k]||0),px=dq?sumKeys(i,dd,realD(i,pjk)):(RP[i.k]||0),s=pg-r,op=isOpen(i,ql);TP+=pg;TR+=r;TX+=px;
    return `<tr class="${op?'op':''}"><td class="code">${hasD(i)?`<button class="tg" data-k="${esc(i.k)}" onclick="A.tg(this.dataset.k)" aria-expanded="${op}" title="Lihat rincian belanja (${i.d.length})">${op?'▾':'▸'}</button>`:'<span class="tg0"></span>'}${esc(i.k)}</td><td>${esc(i.u)}${hasD(i)?` <span class="mu">· ${i.d.length} rincian</span>`:''}</td><td class="r">${rp(pg)}</td>`+
    `<td class="r">${rp(r)}</td><td class="r">${rp(px)}</td><td class="r ${s<0?'er':''}">${rp(s)}</td><td class="r"><div class="pc"><span>${pct(r,pg).toFixed(1)}%</span><i class="mb ${r>pg?'o':''}"><b style="width:${Math.min(100,pct(r,pg))}%"></b></i></div></td></tr>`+
    (op?`<tr class="dr"><td></td><td colspan="6">${detHtml(i,dq?dd:null)}</td></tr>`:'')}).join('')+
  (rows.length?`<tr class="tot"><td></td><td>TOTAL ${rows.length} akun${filterOn()?' (terfilter)':''}</td><td class="r">${rp(TP)}</td><td class="r">${rp(TR)}</td><td class="r">${rp(TX)}</td><td class="r ${TP-TR<0?'er':''}">${rp(TP-TR)}</td><td class="r">${pct(TR,TP).toFixed(1)}%</td></tr>`:'<tr><td colspan="7" class="mu">Tidak ada data yang cocok dengan filter.</td></tr>')+'</table>'}

// ===== Rincian belanja: kunci, realisasi, pemilih =====
// Kunci = kelompok|uraian|rumus volume (tanpa harga, agar tetap cocok setelah revisi pagu).
const dkeys=i=>{const n={};return (i.d||[]).map(x=>{const k=[x.g||'',x.u,x.r||''].join('|');n[k]=(n[k]||0)+1;return n[k]>1?k+'#'+n[k]:k})};
const dlabel=x=>(x.g?x.g+' › ':'')+x.u+(x.r?' ['+x.r+']':'');
// Realisasi per rincian; transaksi tanpa rincian (atau rinciannya sudah tidak ada) masuk kunci ''.
function realD(i,val=t=>t.a){const K=new Set(dkeys(i)),m={};S.trx.forEach(t=>{if(t.k===i.k&&t.d<=cut&&inReal(t)){const x=K.has(t.rk)?t.rk:'';m[x]=(m[x]||0)+val(t)}});return m}
const sumKeys=(i,dd,m)=>{const K=dkeys(i);return dd.reduce((s,x)=>s+(m[K[i.d.indexOf(x)]]||0),0)};
const rinc=t=>{const i=S.items.find(x=>x.k===t.k);if(!i||!hasD(i))return t.ru||'';const n=dkeys(i).indexOf(t.rk);return n<0?'':dlabel(i.d[n])};
const rincHtml=t=>{const i=S.items.find(x=>x.k===t.k),r=rinc(t);return r?`<br><span style="font-size:12.5px">↳ ${esc(r)}</span>`:(i&&hasD(i)?'<br><span class="wr" style="font-size:12px">⚠ rincian belanja belum dipilih</span>':'')};
const needR=(k,rk)=>{const i=S.items.find(x=>x.k===k);return !!i&&hasD(i)&&!dkeys(i).includes(rk)};

// ---- Deteksi otomatis rincian belanja (untuk impor COA & perbaikan transaksi lama) ----
// Urutan: (1) akun hanya punya satu rincian; (2) uraian transaksi paling mirip dengan uraian rincian (unik & jelas unggul); (3) jumlah sama persis dengan satu rincian.
const nTok=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>1&&!['dan','yang','untuk','dari','pada','spp','dengan'].includes(w));
const tokEq=(a,b)=>a===b||(Math.min(a.length,b.length)>=4&&(a.startsWith(b)||b.startsWith(a)));
function dice(A,B){if(!A.length||!B.length)return 0;const u=new Set();let m=0;A.forEach(a=>{const j=B.findIndex((b,x)=>!u.has(x)&&tokEq(a,b));if(j>=0){u.add(j);m++}});return 2*m/(A.length+B.length)}
function autoRinc(k,n,a){
  const i=S.items.find(x=>x.k===k);if(!i||!hasD(i))return null;
  const K=dkeys(i),pick=j=>({rk:K[j],ru:dlabel(i.d[j])});
  if(K.length===1)return pick(0);
  const T=nTok(String(n||'').replace(/\s+[—–-]\s+SPP\b.*$/i,''));
  const sc=i.d.map((x,j)=>({j,s:dice(T,nTok(dlabel(x)))})).sort((p,q)=>q.s-p.s);
  if(sc[0].s>=.5&&sc[0].s-(sc[1]?sc[1].s:0)>=.15)return pick(sc[0].j);
  const am=i.d.map((x,j)=>j).filter(j=>i.d[j].a===a);
  if(am.length===1)return pick(am[0]);
  return null}

const PU={},AF={k:'',rk:'',ru:''},RS={k:'',rk:'',ru:''};
const pkObj=c=>({pf:PF,add:AF,ed:ed,rs:RS}[c]);
const pku=c=>PU[c]||(PU[c]={sk:'',q:''});
function pkRows(c){
  const u=pku(c),w=u.q.toLowerCase().split(/\s+/).filter(Boolean),out=[];
  S.items.forEach(i=>{const si=satOf(i);
    const base=[i.k,i.u,...Object.values(i.L||{})].join(' ').toLowerCase(),K=dkeys(i);
    (hasD(i)?i.d:[null]).forEach((x,n)=>{if(u.sk&&(si||satTxt(x&&dlabel(x)))!==u.sk)return;const h=x?base+' '+dtext(x):base;if(w.every(y=>h.includes(y)))out.push({i,x,rk:x?K[n]:''})})});
  return out}
function pkRowsP(){const dq=fd.trim().toLowerCase(),out=[];
  S.items.forEach(i=>{if(!passSel(i))return;const K=dkeys(i);
    (hasD(i)?i.d:[null]).forEach((x,n)=>{if(dq&&(!x||!dtext(x).includes(dq)))return;out.push({i,x,rk:x?K[n]:''})})});
  return out}
function pkList(c){
  const P=c==='pf'&&isP();
  if(P&&!filterOn())return '<p class="mu" style="padding:8px 11px;margin:0">Pilih satu atau beberapa filter di atas (mis. Satker) untuk menampilkan daftar akun dan rincian belanja.</p>';
  const R=P?pkRowsP():pkRows(c),M={};
  return (R.slice(0,40).map(({i,x,rk})=>{const m=M[i.k]||(M[i.k]=realD(i)),sisa=(x?x.a:i.p)-(m[rk]||0);
    return `<button type="button" class="pko" data-c="${c}" data-k="${esc(i.k)}" data-r="${esc(rk)}" onclick="A.pks(this.dataset.c,this.dataset.k,this.dataset.r)"><b>${esc(x?dlabel(x):i.u)}</b><span class="code">${esc(i.k)}</span><span class="mu">${satOf(i)?esc(satOf(i))+' · ':''}${x?esc(i.u)+' · ':''}sisa ${rp(sisa)}</span></button>`}).join('')||'<p class="mu" style="padding:6px">Tidak ada yang cocok. Coba kata kunci lain atau ubah satker.</p>')+
  (R.length>40?`<p class="mu" style="padding:6px">Menampilkan 40 dari ${R.length}. Ketik kata kunci agar lebih sempit.</p>`:'')}
function pkBodyP(){
  const i=PF.k&&S.items.find(x=>x.k===PF.k);
  if(i&&!needR(PF.k,PF.rk)){const r=rinc(PF);
    return `<div class="pks"><div><span class="code">${esc(i.k)}</span><br>${esc(satOf(i))?'<b>'+esc(satOf(i))+'</b> · ':''}${esc(i.u)}${r?`<br><b>↳ ${esc(r)}</b>`:''}</div><button type="button" class="btn" onclick="A.pkx('pf')">🔁 Ganti</button></div>`}
  return (i?`<p class="wr" style="margin:0 0 6px;font-size:12.5px">Akun ${esc(i.k)} dipilih, tetapi rincian belanjanya belum. Pilih di bawah.</p>`:'')+
  `<div id="flt"></div><div class="pkl" id="pkl_pf" style="margin-top:10px">${pkList('pf')}</div>`}
function pkBody(c){
  if(c==='pf'&&isP())return pkBodyP();
  const o=pkObj(c),i=o&&S.items.find(x=>x.k===o.k);
  if(i&&!needR(o.k,o.rk)){const r=rinc(o);
    return `<div class="pks"><div><span class="code">${esc(i.k)}</span><br>${esc(i.u)}${r?`<br><b>↳ ${esc(r)}</b>`:''}</div><button type="button" class="btn" onclick="A.pkx('${c}')">🔁 Ganti</button></div>`}
  const u=pku(c);
  return (i?`<p class="wr" style="margin:0 0 6px;font-size:12.5px">Akun ${esc(i.k)} dipilih, tetapi rincian belanjanya belum. Pilih di bawah.</p>`:'')+
  `<div class="pkf"><select onchange="A.pkf('${c}','sk',this.value)"><option value="">Semua satker</option>${satList().map(x=>`<option ${u.sk===x?'selected':''}>${x}</option>`).join('')}</select>
  <input type="search" value="${esc(u.q)}" placeholder="🔍 Ketik kata kunci, mis. kendaraan jabatan" oninput="A.pkf('${c}','q',this.value)"></div><div class="pkl" id="pkl_${c}">${pkList(c)}</div>`}
const picker=c=>`<div class="pk"><span class="mu pkt">Item &amp; rincian belanja *</span><div id="pk_${c}">${pkBody(c)}</div></div>`;
const pkDraw=c=>{const e=$('pk_'+c);if(e){e.innerHTML=pkBody(c);if(c==='pf'&&isP()&&$('flt'))drawFlt()}};
A.pkf=(c,f,v)=>{pku(c)[f]=v;const e=$('pkl_'+c);if(e)e.innerHTML=pkList(c)};
A.pks=(c,k,rk)=>{const o=pkObj(c);if(!o)return;o.k=k;o.rk=rk;o.ru='';o.ru=rinc(o);pkDraw(c)};
A.pkx=c=>{const o=pkObj(c);if(!o)return;const i=S.items.find(x=>x.k===o.k);o.k='';o.rk='';o.ru='';if(i&&!pku(c).q)pku(c).q=i.k;pkDraw(c)};

// ===== Status transaksi, sandi, modal =====
const stOf=t=>t.st||'approved';
const JT={reim:'Reimbursement',ifs:'Imprest Fund System (IFS)',ca:'Cash Advance'};
const lampTrx=t=>(t.jt?`<br><span class="chip">${esc(JT[t.jt]||t.jt)}</span>`:'')+((t.lamp||[]).length?'<br>'+t.lamp.filter(l=>/^https:\/\/(drive|docs)\.google\.com\//.test(l.u||'')).map(l=>`<a href="${esc(l.u)}" target="_blank" rel="noopener" style="font-size:12.5px">📎 ${esc(l.lb)}: ${esc(l.n)}</a>`).join('<br>'):'');
const npend=()=>S.trx.filter(t=>stOf(t)==='pending').length;
const isSA=()=>!!user&&(superadmin.emails||[]).some(e=>e.toLowerCase()===(user.email||'').toLowerCase());
const myRej=()=>user?S.trx.filter(t=>stOf(t)==='rejected'&&(t.by||'').toLowerCase()===(user.email||'').toLowerCase()):[];
const tabBadge=()=>isC()?nspp():isB()?npend():isM()?tlAlerts().length:myRej().length;
function banner(){if(isB()||isP()||isC()||isM()||tab==='apv')return '';const r=myRej();if(!r.length)return '';
  return `<div class="card rjb"><h2>❌ ${r.length} transaksi Anda ditolak bendahara</h2>${r.slice(0,3).map(t=>`<p style="margin:4px 0"><b>${rp(t.a)}</b> · ${esc(t.n||t.k)}<br><span class="er">Perbaikan yang diminta: ${esc(t.rn||'-')}</span></p>`).join('')}${r.length>3?`<p class="mu">…dan ${r.length-3} lainnya.</p>`:''}<button class="btn p" onclick="A.go('apv')">✏️ Lihat &amp; perbaiki</button></div>`}
const isP=()=>!!user&&(pengaju.emails||[]).some(e=>e.toLowerCase()===(user.email||'').toLowerCase());
const who=t=>nm(t.by)+(t.pn?' ('+t.pn+')':'');
const isB=()=>!!user&&(bendahara.emails||[]).some(e=>e.toLowerCase()===(user.email||'').toLowerCase());
const PWH='e93649403dcd57eff91c9f8bd9e13a0c5c2f0a7db3d28968dbd51b3855596245';
const sha=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const MN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const mlabel=ym=>MN[+ym.slice(5,7)-1]+' '+ym.slice(0,4);
let om=new Set(),gid=null;
const closeM=()=>{const o=$('mdl');if(o)o.remove()};A.cm=closeM;
function modal(h){closeM();const o=document.createElement('div');o.id='mdl';o.className='mdl';o.innerHTML='<div class="mbx">'+h+'</div>';o.onclick=e=>{if(e.target===o)closeM()};document.body.appendChild(o)}
const stChip=t=>stOf(t)==='spby'?`<br><span class="chip">${t.noSpby?'📌 masuk realisasi, menunggu No. SPP':'🖊️ disetujui, menunggu No. SPBY'}</span>${payInfo(t)}`:stOf(t)==='pending'?'<br><span class="chip">⏳ menunggu persetujuan bendahara</span>':stOf(t)==='rejected'?`<br><span class="chip er">❌ ditolak bendahara${t.rn?': '+esc(t.rn):''}</span>`:(t.ab?`<br><span class="mu" style="font-size:11.5px">✅ disetujui ${esc(nm(t.ab))}</span>`:'')+payInfo(t);
const itemName=k=>(S.items.find(i=>i.k===k)||{}).u||'';
const appUrl=()=>location.origin+location.pathname;
function waLink(t){
  const msg=`*SIRENKU - Permohonan Persetujuan Transaksi*\nTanggal: ${t.d}\nItem: ${t.k}${itemName(t.k)?' — '+itemName(t.k):''}${rinc(t)?'\nRincian: '+rinc(t):''}\nKeterangan: ${t.n||'-'}\nJumlah (tanpa pajak): ${rp(t.a)}\nPPN: ${rp(t.ppn)}\nPPh: ${rp(t.pph)}\nDiajukan oleh: ${who(t)}\n\nMohon diperiksa dan disetujui di aplikasi SIRENKU:\n${appUrl()}`;
  return 'https://wa.me/'+String(bendahara.wa||'').replace(/\D/g,'')+'?text='+encodeURIComponent(msg)}
function waModal(t){
  modal(`<h2>✅ Terkirim ke akun bendahara</h2><p>Transaksi <b>${rp(t.a)}</b> sudah masuk ke daftar persetujuan bendahara. Transaksi dihitung sebagai realisasi setelah disetujui bendahara dan No. SPBY dicatat.</p>
  <p class="mu">Kirim juga pemberitahuan ke WhatsApp bendahara:</p>
  <div class="f"><a class="btn wa" href="${esc(waLink(t))}" target="_blank" rel="noopener" onclick="setTimeout(A.cm,300)">📲 Kirim notifikasi WhatsApp</a><button class="btn" onclick="A.cm()">Tutup</button></div>`)}

// ===== Tombol roda gigi (koreksi / hapus) dengan sandi =====
A.gear=id=>{gid=id;modal(`<h2>⚙️ Koreksi / Hapus transaksi</h2><p class="mu">Masukkan sandi untuk melanjutkan.</p>
  <input id="gpw" type="password" placeholder="Sandi" autocomplete="off" onkeydown="if(event.key==='Enter')A.gok()"><p class="er" id="gerr"></p>
  <div class="f"><button class="btn p" onclick="A.gok()">🔓 Buka</button><button class="btn" onclick="A.cm()">Batal</button></div>`);setTimeout(()=>{const e=$('gpw');if(e)e.focus()},50)};
A.gok=async()=>{const e=$('gpw');if(!e)return;let h='';try{h=await sha(e.value)}catch(x){$('gerr').textContent='Peramban tidak mendukung verifikasi sandi (butuh HTTPS).';return}
  if(h!==PWH){$('gerr').textContent='Sandi salah.';e.select();return}
  modal(`<h2>⚙️ Pilih tindakan</h2><div class="f">${canEdit(S.trx.find(x=>x.id===gid)||{})?'<button class="btn" onclick="A.gedit()">✏️ Koreksi</button>':'<span class="mu" style="font-size:12.5px;flex-basis:100%">✏️ Koreksi transaksi ini dilakukan di akun bendahara.</span>'}${isSA()?'<button class="btn d" onclick="A.gdel()">🗑️ Hapus</button>':'<span class="mu" style="font-size:12.5px;flex-basis:100%">🗑️ Hapus hanya untuk superadmin.</span>'}<button class="btn" onclick="A.cm()">Batal</button></div>`)};
A.gedit=()=>{closeM();A.edit(gid)};
A.gdel=async()=>{closeM();if(!isSA())return alert('Hapus hanya dapat dilakukan oleh akun superadmin.');await A.del(gid)};

// ===== Menu Transaksi =====
function vTrx(){if(isP())return vTrxP();if(!isSA())return vTrx0();setTimeout(bindT);return vTrx0()+tpView()}
// Filter riwayat transaksi: satker (dari item anggarannya), pencarian uraian transaksi, tahun, bulan
let hfs='',hfq='',hfy='',hfm='';
const BLN_FLT=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const histRows=()=>{const sm=new Map(S.items.map(i=>[i.k,satOf(i)])),um=new Map(S.items.map(i=>[i.k,i.u])),qs=hfq.toLowerCase().split(/\s+/).filter(Boolean);return S.trx.filter(t=>(!hfs||sm.get(t.k)===hfs)&&(!qs.length||(h=>qs.every(w=>h.includes(w)))(((t.n||'')+' '+(um.get(t.k)||'')+' '+(t.k||'')).toLowerCase()))&&(!hfy||t.d.slice(0,4)===hfy)&&(!hfm||t.d.slice(5,7)===hfm))};
const histChip=()=>`total s.d. ${cut}: ${rp(histRows().filter(t=>t.d<=cut&&inReal(t)).reduce((s,t)=>s+t.a,0))}${hfs||hfq||hfy||hfm?' (terfilter)':''}`;
const histBar=()=>`<div class="f" style="margin:4px 0 12px"><label>Satker<select onchange="A.hf('s',this.value)"><option value="">Semua satker</option>${satList().map(x=>`<option ${hfs===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label>
  <label>Uraian transaksi<input type="search" id="hfq" value="${esc(hfq)}" placeholder="mis. tunj. fungsional, ATK, perjalanan dinas" autocomplete="off" oninput="A.hf('j',this.value)"></label>
  <label>Tahun<select onchange="A.hf('y',this.value)"><option value="">Semua tahun</option>${[...new Set([...S.trx.map(t=>t.d.slice(0,4)),...(hfy?[hfy]:[])])].sort().reverse().map(y=>`<option ${hfy===y?'selected':''}>${y}</option>`).join('')}</select></label>
  <label>Bulan<select onchange="A.hf('m',this.value)"><option value="">Semua bulan</option>${BLN_FLT.map((n,i)=>{const v=String(i+1).padStart(2,'0');return `<option value="${v}" ${hfm===v?'selected':''}>${n}</option>`}).join('')}</select></label>
  <button class="btn" id="hfReset" ${hfs||hfq||hfy||hfm?'':'hidden'} onclick="A.hf('r','')">✖ Reset filter</button>
  ${isSA()?'<button class="btn" onclick="A.autoR()" title="Isi rincian belanja otomatis untuk transaksi (sesuai filter) yang belum punya rincian">🔍 Deteksi rincian otomatis</button>':''}</div>`;
A.autoR=async()=>{
  const c=histRows().filter(t=>needR(t.k,t.rk)&&stOf(t)!=='spby').map(t=>({t,x:autoRinc(t.k,t.n,t.a)})).filter(o=>o.x);
  const tot=histRows().filter(t=>needR(t.k,t.rk)).length;
  if(!c.length)return alert(tot?'Tidak ada yang bisa dideteksi otomatis (uraian/jumlah belum cukup jelas). Pilih manual lewat ⚙️ Koreksi.':'Semua transaksi (sesuai filter) sudah punya rincian belanja.');
  if(!confirm('Isi rincian belanja otomatis untuk '+c.length+' dari '+tot+' transaksi yang belum punya rincian (sesuai filter yang aktif)?\nSisanya tetap harus dipilih manual.'))return;
  const r=await Promise.allSettled(c.map(o=>updateDoc(doc(db,'trx',o.t.id),{rk:o.x.rk,ru:o.x.ru})));
  const ok=r.filter(x=>x.status==='fulfilled').length;
  alert(ok+' transaksi terisi rinciannya.'+(ok<c.length?'\n'+(c.length-ok)+' gagal disimpan (mungkin tidak ada izin).':'')+(tot-ok?'\n'+(tot-ok)+' transaksi masih perlu dipilih manual.':''))};
A.hf=(f,v)=>{if(f==='s')hfs=v;else if(f==='j')hfq=v;else if(f==='y')hfy=v;else if(f==='m')hfm=v;else{hfs='';hfq='';hfy='';hfm=''}const c=$('histTot'),b=$('histBar'),h=$('hist');if(c)c.textContent=histChip();
  if(f==='j'){const r=$('hfReset');if(r)r.hidden=!(hfs||hfq||hfy||hfm)}else if(b)b.innerHTML=histBar(); // saat mengetik, bar tidak digambar ulang agar kursor tidak hilang
  if(h)h.innerHTML=histHtml()};
function vTrx0(){
  const tot=0;
  return `<div class="card"><h2>✍️ Tambah transaksi realisasi</h2>${picker('add')}<div class="f">
  <label>Tanggal<input type="date" id="td" value="${cut}"></label>
  <label>Keterangan<input id="tn" placeholder="Uraian transaksi"></label>
  <label>Jumlah (Rp)<input id="ta" type="number" min="0"></label>
  ${isSA()?'<label class="ck"><span><input type="checkbox" id="tb" checked> Kirim ke bendahara</span></label>':''}
  <button class="btn p" onclick="A.add()">💾 Simpan</button></div>
  <p class="mu" style="margin:8px 0 0;font-size:12.5px">${isSA()?'Jika “Kirim ke bendahara” tidak dicentang, transaksi langsung sah tanpa memotong saldo metode bayar (khusus superadmin, untuk data lama).':'Transaksi menunggu persetujuan bendahara.'} Alurnya: persetujuan bendahara → No. SPBY diisi Catat SPBY (masuk realisasi) → No. Kuitansi, DRPP, SPP → disahkan.</p></div>
  <div class="card"><h2>🧾 Riwayat transaksi <span class="chip" id="histTot">${histChip()}</span></h2><div id="histBar">${histBar()}</div><div id="hist">${histHtml()}</div></div>`}
// Jenis belanja = 2 angka depan akun (segmen terakhir kode item): 51, 52, 53.
const jenisBel=k=>String(k||'').split('.').pop().slice(0,2);
function belHtml(l){
  const m={'51':0,'52':0,'53':0};let lain=0;
  l.filter(inReal).forEach(t=>{const j=jenisBel(t.k);if(j in m)m[j]+=t.a;else lain+=t.a});
  return `<span class="mgb">${Object.keys(m).map(j=>`<span>Belanja ${j}<b>${rp(m[j])}</b></span>`).join('')}${lain?`<span>Lainnya<b>${rp(lain)}</b></span>`:''}</span>`}
function histHtml(){
  const m=Object.fromEntries(S.items.map(i=>[i.k,i.u])),G=new Map();
  [...histRows()].sort((a,b)=>b.d.localeCompare(a.d)).forEach(t=>{const ym=t.d.slice(0,7);if(!G.has(ym))G.set(ym,[]);G.get(ym).push(t)});
  if(!G.size)return hfs||hfq||hfy||hfm?'<p class="mu">Tidak ada transaksi untuk filter ini.</p>':'<p class="mu">🌱 Belum ada transaksi. Tambahkan transaksi pertama di atas.</p>';
  return [...G].map(([ym,l])=>{
    const open=om.has(ym)||(ed&&l.some(t=>t.id===ed.id)),ap=l.filter(inReal).reduce((s,t)=>s+t.a,0),pn=l.filter(t=>stOf(t)==='pending').length;
    return `<div class="mg ${open?'op':''}"><button class="mgh" onclick="A.tm('${ym}')" aria-expanded="${open}"><span class="mgt">${open?'▾':'▸'} 📅 ${mlabel(ym)}</span><span class="mgs"><span class="chip">${l.length} transaksi</span>${pn?` <span class="chip">⏳ ${pn} menunggu</span>`:''}<b>${rp(ap)}</b></span>${belHtml(l)}</button>`+
    (open?`<div class="sc"><table><tr><th>Tanggal</th><th>Item</th><th>Keterangan</th><th class="r">Jumlah (tanpa pajak)</th><th></th></tr>`+
    l.map(t=>ed&&ed.id===t.id?editRow(t,m):`<tr><td>${t.d}</td><td><span class="code">${esc(t.k)}</span><br>${esc(m[t.k]||'')}${rincHtml(t)}${m[t.k]==null?' <span class="wr">⚠ kode item tidak ditemukan — pilih item yang benar lewat ⚙️</span>':''}</td><td>${esc(t.n)}${lampTrx(t)}${t.eby?`<br><span class="mu" style="font-size:11.5px">✏️ diedit oleh ${esc(nm(t.eby))}</span>`:''}${stChip(t)}</td><td class="r">${rp(t.a)}${taxTxt(t)}</td><td>${canEdit(t)||isSA()?`<button class="btn gear" onclick="A.gear('${t.id}')" title="Koreksi / Hapus" aria-label="Koreksi atau hapus transaksi">⚙️</button>`:''}</td></tr>`).join('')+`</table></div>`:'')+`</div>`}).join('')}
A.tm=ym=>{om.has(ym)?om.delete(ym):om.add(ym);const h=$('hist');if(h)h.innerHTML=histHtml()};

// ===== Edit transaksi =====
let ed=null;
function editRow(t,m){
  return `<tr class="op"><td><input type="date" value="${esc(ed.d)}" oninput="A.es('d',this.value)"></td>
  <td style="min-width:300px">${picker('ed')}</td>
  <td><input value="${esc(ed.n)}" placeholder="Uraian transaksi" oninput="A.es('n',this.value)"></td>
  <td class="r"><input type="number" min="0" style="width:140px" value="${esc(ed.a)}" oninput="A.es('a',this.value)" title="Jumlah tanpa pajak">
  <br><span class="mu" style="font-size:11.5px">PPN</span> <input type="number" min="0" style="width:110px;margin-top:4px" value="${esc(ed.ppn)}" oninput="A.es('ppn',this.value)">
  <br><span class="mu" style="font-size:11.5px">PPh</span> <input type="number" min="0" style="width:110px;margin-top:4px" value="${esc(ed.pph)}" oninput="A.es('pph',this.value)"></td>
  <td><div class="f" style="flex-wrap:nowrap;gap:6px"><button class="btn p" onclick="A.esave()">${ed.resub?'📤 Simpan &amp; ajukan ulang':'💾 Simpan'}</button><button class="btn" onclick="A.ecancel()">Batal</button></div></td></tr>`}
A.edit=id=>{const t=S.trx.find(x=>x.id===id);if(!t)return;ed={id,d:t.d,k:t.k,rk:t.rk||'',ru:t.ru||'',n:t.n||'',a:t.a,ppn:t.ppn||0,pph:t.pph||0};PU.ed=null;om.add(t.d.slice(0,7));draw()};
A.es=(f,v)=>{if(ed)ed[f]=v};
A.ecancel=()=>{ed=null;draw()};
A.esave=async()=>{if(!ed)return;const a=+ed.a,k=ed.k,d=ed.d;
  if(!d||!(a>0))return alert('Lengkapi tanggal dan jumlah (harus lebih dari 0).');
  if(!S.items.some(i=>i.k===k))return alert('Pilih item anggaran dari hasil pencarian.');
  if(needR(k,ed.rk))return alert('Pilih rincian belanjanya.');
  const old=S.trx.find(x=>x.id===ed.id);if(old&&old.mid){const m=mById(old.mid);if(m&&a-old.a>saldo(m))return alert('Saldo '+mName(m.j,m.ke)+' tidak cukup. Sisa saldo: '+rp(saldo(m)));}
  const rs=!!ed.resub,u={d,k,rk:ed.rk,ru:ed.ru,n:ed.n,a,ppn:Math.max(0,+ed.ppn||0),pph:Math.max(0,+ed.pph||0),eby:user.email,ets:serverTimestamp()};if(rs){u.st='pending';u.rn='';u.ab=''}
  try{await updateDoc(doc(db,'trx',ed.id),u);om.add(d.slice(0,7));const t0=S.trx.find(x=>x.id===ed.id)||{};ed=null;if(d>cut)cut=d;draw();if(rs)waModal({d,k,rk:u.rk,ru:u.ru,n:u.n,a,ppn:u.ppn,pph:u.pph,by:t0.by||user.email})}catch(e){alert('Gagal menyimpan: '+e.message)}};
A.resub=id=>{const t=S.trx.find(x=>x.id===id);if(!t||stOf(t)!=='rejected')return;
  if(isP()){gid2=id;Object.assign(RS,{k:t.k,rk:t.rk||'',ru:t.ru||''});PU.rs=null;modal(`<h2>✏️ Perbaiki &amp; ajukan ulang</h2><p class="er" style="font-size:13px"><b>Permintaan bendahara:</b> ${esc(t.rn||'-')}</p>
    <label class="mu" style="font-size:12px;font-weight:700">Nama pengaju *</label><input id="rs_p" value="${esc(pnm||t.pn||'')}">
    <label class="mu" style="font-size:12px;font-weight:700">No. WhatsApp pengaju *</label><input id="rs_w" type="tel" inputmode="tel" value="${esc(t.pw||PF.pw||'')}" placeholder="08xxxxxxxxxx">
    <label class="mu" style="font-size:12px;font-weight:700">Tanggal</label><input id="rs_d" type="date" value="${esc(t.d)}">
    ${picker('rs')}
    <label class="mu" style="font-size:12px;font-weight:700">Keterangan</label><input id="rs_n" value="${esc(t.n||'')}">
    <label class="mu" style="font-size:12px;font-weight:700">Jumlah (Rp)</label><input id="rs_a" type="number" min="0" value="${esc(t.a)}">
    <label class="mu" style="font-size:12px;font-weight:700">PPN (Rp)</label><input id="rs_ppn" type="number" min="0" value="${esc(t.ppn||0)}">
    <label class="mu" style="font-size:12px;font-weight:700">PPh (Rp)</label><input id="rs_pph" type="number" min="0" value="${esc(t.pph||0)}">
    <div class="f"><button class="btn p" onclick="A.resubP()">📤 Ajukan ulang</button><button class="btn" onclick="A.cm()">Batal</button></div>`);return}
ed={id,d:t.d,k:t.k,rk:t.rk||'',ru:t.ru||'',n:t.n||'',a:t.a,ppn:t.ppn||0,pph:t.pph||0,resub:true};PU.ed=null;om.add(t.d.slice(0,7));tab='trx';draw()};
A.add=async()=>{const a=+$('ta').value,{k,rk,ru}=AF,d=$('td').value,kb=$('tb')?$('tb').checked:true;
  if(!k||!d||!(a>0))return alert('Lengkapi tanggal, item, dan jumlah.');
  if(needR(k,rk))return alert('Pilih rincian belanjanya.');
  if(kb&&!isB()&&!String(bendahara.wa||'').replace(/\D/g,''))return alert('Nomor WhatsApp bendahara belum diisi di firebase-config.js.');
  const t={d,k,rk,ru,n:$('tn').value,a,by:user.email};if(kb)t.st='pending';
  try{await addDoc(collection(db,'trx'),{...t,ts:serverTimestamp()});om.add(d.slice(0,7));AF.k=AF.rk=AF.ru='';
    if(kb){draw();if(!isB())waModal(t)}else if(d>cut){cut=d;draw()}}catch(e){alert(e.message)}};
A.del=async id=>{if(!isSA())return alert('Hapus hanya dapat dilakukan oleh akun superadmin.');if(confirm('Hapus transaksi ini?'))try{await deleteDoc(doc(db,'trx',id))}catch(e){alert('Gagal menghapus: '+e.message)}};

// ===== Kalkulator pajak (akun pengaju) — aturan di pajak.js, mengacu ke materi DJP =====
const C={j:'brg',v:'',inc:true,ppn:true,rek:'pkp',sk:'biasa',exPph:false,exPpn:false,via:false,net:false,gol:'3',cum:'',w:'',n:'',st:'TK0',bruto:'',iuran:'',masa:'bln',sdh:'',setahun:''};
const cOpt=(l,sel)=>l.map(([k,t])=>`<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(t)}</option>`).join('');
const cIn=(f,lb,ph)=>`<label>${lb}<input type="number" min="0" inputmode="numeric" value="${esc(C[f])}" placeholder="${esc(ph||'')}" oninput="A.cs('${f}',this.value)"></label>`;
const cSel=(f,lb,l)=>`<label>${lb}<select onchange="A.cc('${f}',this.value)">${cOpt(l,C[f])}</select></label>`;
const cCk=(f,lb)=>`<label style="flex-direction:row;align-items:flex-start;gap:8px;font-size:13.5px;color:var(--tx)"><input type="checkbox" style="margin-top:3px;width:17px;height:17px;accent-color:var(--ac)" ${C[f]?'checked':''} onchange="A.cc('${f}',this.checked)"><span>${lb}</span></label>`;
A.cs=(f,v)=>{C[f]=v;const e=$('cres');if(e)e.innerHTML=cRes()};
A.cc=(f,v)=>{C[f]=v;if(f==='j'){C.v='';C.cum=''}draw()};
function cRes(){
  const R=hitung(C.j,C);
  if(R.kosong)return '<p class="mu">Isi nilai di atas untuk melihat hasil perhitungan.</p>';
  const f=v=>typeof v==='number'?rp(v):esc(v);
  let h=`<div class="sc"><table>${R.rows.map(r=>`<tr><td class="${r.c==='mu'?'mu':''}">${r.b?'<b>'+esc(r.k)+'</b>':esc(r.k)}</td><td class="r ${r.c&&r.c!=='mu'?r.c:''}">${r.b?'<b>'+f(r.v)+'</b>':f(r.v)}</td></tr>`).join('')}</table></div>`;
  if(R.warn)h+=`<p class="wr"><b>⚠ ${esc(R.warn)}</b></p>`;
  h+=(R.notes||[]).map(n=>`<p class="mu" style="margin:6px 0;font-size:13px">ℹ️ ${esc(n)}</p>`).join('');
  if(!R.warn)h+=`<div class="chip" style="margin:8px 0;display:block;border-radius:12px;padding:8px 12px">Akan diisikan ke form pengajuan → Jumlah tanpa pajak <b>${rp(R.a)}</b> · PPN <b>${rp(R.ppn||0)}</b> · PPh <b>${rp(R.pph||0)}</b></div><button class="btn p" onclick="A.cuse()">📝 Pakai angka ini di form pengajuan</button>`;
  return h}
A.cuse=()=>{const R=hitung(C.j,C);if(R.kosong||R.warn)return;PF.a=String(R.a);PF.ppn=String(R.ppn||0);PF.pph=String(R.pph||0);if(!PF.n)PF.n=R.ket||'';tab='trx';draw()};
function vPjk(){
  const j=C.j,bj=j==='brg'||j==='jasa';let f='';
  if(bj)f=cIn('v',C.net?'Uang bersih yang harus diterima rekanan (Rp)':(j==='brg'?'Nilai pembelian (Rp)':'Nilai jasa / sewa (Rp)'))+
    `<div style="flex:1 1 100%">${cCk('net','<b>Hitung mundur</b>: rekanan harus menerima bersih sejumlah nilai di atas (harga kontrak dihitung otomatis, belum termasuk PPN)')}</div>`+
    `<div style="flex:1 1 100%;display:flex;flex-direction:column;gap:8px">${cCk('ppn','Barang/jasa kena PPN')}${C.ppn&&!C.net?cCk('inc','Nilai di atas <b>sudah termasuk PPN</b> (jika tidak dicentang, PPN ditambahkan di atas nilai)'):''}</div>`+
    cSel('rek','Status rekanan',[['pkp','PKP (Pengusaha Kena Pajak)'],['non','Bukan PKP']])+
    cSel('sk','Status pajak rekanan',[['biasa','Biasa'],['pp55','Punya Surat Keterangan PP 55/2022 (atau PP 23/2018)'],['skb','Punya SKB Pemotongan/Pemungutan']])+
    `<div style="flex:1 1 100%;display:flex;flex-direction:column;gap:8px">${cCk('exPph',j==='brg'?'Dikecualikan dari PPh 22: BBM, listrik, gas, pelumas, air minum/PDAM, benda pos':'Dikecualikan dari PPh 23: jasa yang sudah dipotong PPh 21')}
    ${C.ppn?cCk('exPpn','PPN tidak dipungut bendahara: BBM/non-BBM Pertamina, telepon, tiket pesawat, pengadaan tanah, fasilitas PPN dibebaskan, Kartu Kredit Pemerintah'):''}
    ${cCk('via','Dibayar dengan UP lewat Pihak Lain pada Sistem Informasi Pengadaan (pajak sudah dipungut pihak lain)')}</div>`;
  else if(j==='pri')f=cIn('v','Penghasilan bruto (Rp)')+cIn('cum','Akumulasi bruto tahun ini sebelum transaksi (Rp)','0');
  else if(j==='tanah')f=cIn('v','Harga sewa (Rp)');
  else if(j==='honor')f=cSel('gol','Pangkat / golongan',[['12','Golongan I / II (0%)'],['3','Golongan III (5%)'],['4','Golongan IV / Pejabat Negara (15%)']])+cIn('v','Honorarium bruto (Rp)');
  else if(j==='pes')f=cIn('v','Hadiah / penghasilan bruto (Rp)')+cIn('cum','Akumulasi bruto tahun ini sebelum transaksi (Rp)','0');
  else if(j==='upah')f=cIn('w','Upah per hari (Rp)')+cIn('n','Jumlah hari kerja bulan ini');
  else if(j==='gaji')f=cSel('st','Status PTKP',PTKP_LIST.map(x=>[x,x.replace('TK','TK/').replace(/^K(\d)/,'K/$1')]))+cSel('masa','Masa pajak',[['bln','Januari – November (TER)'],['des','Desember (hitung setahun)']])+cIn('bruto','Penghasilan bruto per bulan (Rp)')+cIn('iuran','Iuran pensiun per bulan (Rp)','0')+
    (C.masa==='des'?cIn('setahun','Bruto setahun (kosongkan = 12 x bulanan)')+cIn('sdh','PPh Jan–Nov sudah dipotong (kosongkan = 11 x TER)'):'');
  return `<div class="card"><h2>🧮 Kalkulator pajak</h2>
  <p class="mu" style="margin-top:0">Perhitungan mengikuti materi DJP "Kewajiban Perpajakan Bagi Instansi Pemerintah". Hasilnya bisa langsung dipakai di form pengajuan transaksi. Bendahara tetap yang memverifikasi dan menyetor pajaknya.</p>
  <div class="f">${cSel('j','Jenis transaksi',JENIS)}</div><div class="f" style="margin-top:10px">${f}</div></div>
  <div class="card"><h2>📊 Hasil perhitungan</h2><div id="cres">${cRes()}</div></div>`}

// ===== Tampilan akun pengaju (hanya mengajukan transaksi) =====
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const PF={d:'',k:'',rk:'',ru:'',n:'',a:'',ppn:'',pph:'',pw:'',jt:''};
const normWa=x=>{let d=String(x||'').replace(/\D/g,'');if(d.startsWith('0'))d='62'+d.slice(1);else if(d.startsWith('8'))d='62'+d;return d};
const waOk=d=>/^62\d{8,13}$/.test(d);
A.fs=(f,v)=>{PF[f]=v;if(f==='pn'){pnm=v}if(f==='d')lampDraw()};
// ---- Lampiran / data dukung: jenis transaksi, kompres otomatis, simpan ke Google Drive (lewat Google Apps Script) ----
const JTD={reim:['🔁','Reimbursement','Dibayar dulu, lalu diganti. Wajib upload SPJ. Gunakan juga untuk klaim sisa kegiatan dan perdin.'],ifs:['💵','Imprest Fund System (IFS)','SPJ wajib untuk transaksi bulan Februari dan seterusnya.'],ca:['🧳','Cash Advance','Khusus permintaan DP kegiatan dan perdin. Wajib upload salah satu: undangan, surat tugas, memo, nodin, atau SPPD.']};
const CADOC=['Undangan','Surat Tugas','Memo','Nodin','SPPD'];
let PFL=[],PFLB='Undangan',lampBusy='';
const MAXRAW=30*1024*1024,MAXOUT=10*1024*1024;
const fmtB=n=>n>=1048576?(n/1048576).toFixed(2).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB';
const driveUrl=()=>((CFG.drive&&CFG.drive.url)||'').trim();
function lampNeed(){
  if(PF.jt==='reim')return {on:true,t:'Upload SPJ *',msg:'Upload SPJ terlebih dahulu (jenis Reimbursement).'};
  if(PF.jt==='ifs'){const m=+String(PF.d||'').slice(5,7);return m>=2?{on:true,t:'Upload SPJ *',msg:'Upload SPJ terlebih dahulu (IFS bulan Februari dan seterusnya).'}:{on:false}}
  if(PF.jt==='ca')return {on:true,ca:true,t:'Dokumen pendukung * (minimal salah satu: undangan, surat tugas, memo, nodin, SPPD)',msg:'Upload minimal satu dokumen: undangan, surat tugas, memo, nodin, atau SPPD.'};
  return {on:false}}
function lampBody(){
  if(!PF.jt)return '';
  const n=lampNeed();
  if(!n.on)return '<p class="mu" style="margin:0 0 10px">IFS untuk bulan Januari: SPJ belum diperlukan. Kolom upload SPJ muncul jika tanggal transaksi bulan Februari atau setelahnya.</p>';
  return `<span class="mu pkt">${esc(n.t)}</span>
  <div class="lmp"><div class="f">${n.ca?`<label>Jenis dokumen<select onchange="PFLB=this.value">${CADOC.map(x=>`<option ${PFLB===x?'selected':''}>${x}</option>`).join('')}</select></label>`:''}
  <label>${n.ca?'Pilih file (format bebas)':'Pilih file SPJ (foto, PDF, dll.)'}<input type="file" multiple ${n.ca?'':'accept="image/*,.pdf"'} onchange="A.pfile(this)"></label></div>
  <p class="mu" style="font-size:12px;margin:6px 0">Foto dan PDF dikompres otomatis sebelum diunggah. Tersimpan otomatis di Google Drive saat Anda menekan “Ajukan”. Maks. ${fmtB(MAXOUT)} per file.</p>
  <div id="lampst" class="wr" style="font-size:12.5px">${esc(lampBusy)}</div>
  ${PFL.length?PFL.map((x,i)=>`<div class="lmi"><span>📎 <b>${esc(x.lb)}</b> · ${esc(x.name)} <span class="mu">(${fmtB(x.so)}${x.sz<x.so?' → <b class="ok">'+fmtB(x.sz)+'</b>':''})</span></span><button type="button" class="btn d" onclick="A.pfdel(${i})">✖</button></div>`).join(''):'<p class="er" style="font-size:12.5px;margin:4px 0">Belum ada file yang diunggah.</p>'}</div>`}
const lampDraw=()=>{const e=$('lamp');if(e)e.innerHTML=lampBody()};
A.jt=v=>{PF.jt=v;PFL=[];lampBusy='';draw()};
A.pfdel=i=>{PFL.splice(i,1);lampDraw()};
const toBlob=(cv,t,q)=>new Promise(r=>cv.toBlob(r,t,q));
async function kompresGambar(f){
  const bm=await createImageBitmap(f,{imageOrientation:'from-image'});
  const sc=Math.min(1,1600/Math.max(bm.width,bm.height)),w=Math.round(bm.width*sc),h=Math.round(bm.height*sc);
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,w,h);cx.drawImage(bm,0,0,w,h);if(bm.close)bm.close();
  return toBlob(cv,'image/jpeg',.72)}
async function kompresPdf(f){
  if(!window.pdfjsLib||!window.jspdf)return null;
  const pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;
  if(pdf.numPages>40)return null;
  let doc=null;
  for(let n=1;n<=pdf.numPages;n++){
    const pg=await pdf.getPage(n),v1=pg.getViewport({scale:1}),sc=Math.min(2.5,1800/Math.max(v1.width,v1.height)),vp=pg.getViewport({scale:sc});
    const cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
    const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);
    await pg.render({canvasContext:cx,viewport:vp}).promise;
    const w=v1.width,h=v1.height,o=w>h?'l':'p',img=cv.toDataURL('image/jpeg',.6);
    if(!doc)doc=new jspdf.jsPDF({unit:'pt',format:[w,h],orientation:o,compress:true});else doc.addPage([w,h],o);
    doc.addImage(img,'JPEG',0,0,w,h,undefined,'FAST')}
  return doc.output('blob')}
// Mengembalikan {blob,name,type}; bila kompres gagal / tidak lebih kecil, file asli dipakai.
async function kompres(f){
  let blob=f,name=f.name,type=f.type||'application/octet-stream';
  try{
    if(/^image\//.test(type)&&!/svg|gif/.test(type)){const b=await kompresGambar(f);if(b&&b.size<f.size){blob=b;type='image/jpeg';name=name.replace(/\.[^.]+$/,'')+'.jpg'}}
    else if(type==='application/pdf'||/\.pdf$/i.test(name)){const b=await kompresPdf(f);if(b&&b.size<f.size*.9){blob=b;type='application/pdf'}}
  }catch(e){}
  return {blob,name,type}}
A.pfile=async inp=>{
  const fs=[...inp.files];inp.value='';if(!fs.length)return;const n=lampNeed();
  for(let k=0;k<fs.length;k++){const f=fs[k];
    lampBusy=`⏳ Mengompres ${k+1}/${fs.length}: ${f.name}…`;lampDraw();
    if(f.size>MAXRAW){alert(`${f.name} terlalu besar (${fmtB(f.size)}). Maks. ${fmtB(MAXRAW)} sebelum kompres.`);continue}
    const r=await kompres(f);
    if(r.blob.size>MAXOUT){alert(`${f.name} masih ${fmtB(r.blob.size)} setelah dikompres. Maks. ${fmtB(MAXOUT)} per file. Perkecil file lalu coba lagi.`);continue}
    PFL.push({blob:r.blob,name:r.name,type:r.type,so:f.size,sz:r.blob.size,lb:n.ca?PFLB:'SPJ'})}
  lampBusy='';lampDraw()};
const blobB64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>no(new Error('Gagal membaca file'));r.readAsDataURL(b)});
async function upDrive(x,meta){
  const idToken=await user.getIdToken(),data=await blobB64(x.blob);
  const r=await fetch(driveUrl(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({idToken,satker:meta.satker,ym:meta.ym,name:meta.prefix+x.name,mime:x.type,data})});
  const j=await r.json();if(!j.ok)throw new Error(j.e||'Gagal menyimpan ke Google Drive');
  return {n:x.name,lb:x.lb,u:j.url,id:j.id,sz:x.sz}}

function vTrxP(){
  if(!PF.d)PF.d=today();
  return `<div class="card"><h2>📝 Ajukan transaksi ke bendahara</h2>
  <p class="mu" style="margin-top:0">Akun ini dipakai bergantian. Hanya <b>satu orang</b> yang dapat masuk pada satu waktu, jadi klik <b>Keluar</b> setelah selesai.</p>
  <div class="pk"><span class="mu pkt">1. Jenis transaksi *</span><div class="jtg">${Object.entries(JTD).map(([k,[ic,nm2,ds]])=>`<button type="button" class="jtb ${PF.jt===k?'on':''}" onclick="A.jt('${k}')"><b>${ic} ${nm2}</b><span>${ds}</span></button>`).join('')}</div></div>
  ${PF.jt?`<span class="mu pkt">2. Filter anggaran &amp; pilih akun *</span>${picker('pf')}
  <div class="pk" id="lamp">${lampBody()}</div>
  <div class="f"><label>Nama pengaju *<input value="${esc(pnm)}" placeholder="Nama Anda" oninput="A.fs('pn',this.value)"></label>
  <label>No. WhatsApp pengaju *<input type="tel" inputmode="tel" value="${esc(PF.pw)}" placeholder="08xxxxxxxxxx" oninput="A.fs('pw',this.value)"></label>
  <label>Tanggal<input type="date" value="${esc(PF.d)}" oninput="A.fs('d',this.value)"></label>
  <label>Keterangan<input value="${esc(PF.n)}" placeholder="Uraian transaksi" oninput="A.fs('n',this.value)"></label>
  <label>Jumlah tanpa pajak (Rp)<input type="number" min="0" value="${esc(PF.a)}" oninput="A.fs('a',this.value)"></label>
  <label>PPN (Rp)<input type="number" min="0" value="${esc(PF.ppn)}" placeholder="0" oninput="A.fs('ppn',this.value)"></label>
  <label>PPh (Rp)<input type="number" min="0" value="${esc(PF.pph)}" placeholder="0" oninput="A.fs('pph',this.value)"></label>
  <button class="btn p" id="pfbtn" onclick="A.addP()">📤 Ajukan ke bendahara</button></div>`:'<p class="mu" style="margin:6px 0 0">🔒 Pilih jenis transaksi terlebih dahulu. Filter anggaran, upload data dukung, dan formulir pengajuan akan muncul setelah itu.</p>'}</div>`+vApv()}
A.addP=async()=>{if(!isP())return;const a=+PF.a,pn=(pnm||'').trim();
  if(!PF.jt)return alert('Pilih jenis transaksi terlebih dahulu.');
  const pw=normWa(PF.pw);
  if(!pn||!PF.k||!PF.d||!(a>0))return alert('Lengkapi nama pengaju, nomor WhatsApp, tanggal, item, dan jumlah.');
  if(!waOk(pw))return alert('Nomor WhatsApp tidak valid. Contoh: 081234567890');
  if(!String(bendahara.wa||'').replace(/\D/g,''))return alert('Nomor WhatsApp bendahara belum diisi di firebase-config.js.');
  const ppn=Math.max(0,+PF.ppn||0),pph=Math.max(0,+PF.pph||0);
  if(needR(PF.k,PF.rk))return alert('Pilih rincian belanjanya.');
  const nd=lampNeed();
  if(nd.on&&!PFL.length)return alert(nd.msg);
  if(PFL.length&&!driveUrl())return alert('Penyimpanan Google Drive belum dikonfigurasi (drive.url di firebase-config.js). Hubungi superadmin.');
  const btn=$('pfbtn');if(btn)btn.disabled=true;
  const it=S.items.find(x=>x.k===PF.k),meta={satker:(it&&satOf(it))||'Lainnya',ym:PF.d.slice(0,7)};
  const jtS={reim:'REIMB',ifs:'IFS',ca:'CA'}[PF.jt],lamp=[];
  try{
    for(let i=0;i<PFL.length;i++){
      if(btn)btn.textContent=`⏳ Menyimpan ke Drive ${i+1}/${PFL.length}…`;
      lamp.push(await upDrive(PFL[i],{...meta,prefix:`${PF.d}_${jtS}_${pn.replace(/[^\w]+/g,'-')}_${PFL[i].lb.replace(/\s+/g,'')}_${i+1}_`}))}
    if(btn)btn.textContent='⏳ Mengajukan…';
    const t={d:PF.d,k:PF.k,rk:PF.rk,ru:PF.ru,n:PF.n,a,ppn,pph,by:user.email,pn,pw,st:'pending',sid:SID,jt:PF.jt};
    if(lamp.length)t.lamp=lamp;
    await addDoc(collection(db,'trx'),{...t,ts:serverTimestamp()});
    PF.k='';PF.rk='';PF.ru='';PF.n='';PF.a='';PF.ppn='';PF.pph='';PF.jt='';PFL=[];lampBusy='';draw();waModal(t)
  }catch(e){alert('Gagal mengajukan: '+e.message);if(btn){btn.disabled=false;btn.textContent='📤 Ajukan ke bendahara'}}};
A.resubP=async()=>{const id=gid2,a=+$('rs_a').value,ppn=Math.max(0,+$('rs_ppn').value||0),pph=Math.max(0,+$('rs_pph').value||0),pn=$('rs_p').value.trim(),d=$('rs_d').value,{k,rk,ru}=RS,pw=normWa($('rs_w').value);
  if(!pn||!k||!d||!(a>0))return alert('Lengkapi nama pengaju, nomor WhatsApp, tanggal, item, dan jumlah.');
  if(!waOk(pw))return alert('Nomor WhatsApp tidak valid. Contoh: 081234567890');
  if(needR(k,rk))return alert('Pilih rincian belanjanya.');
  try{await updateDoc(doc(db,'trx',id),{d,k,rk,ru,n:$('rs_n').value,a,ppn,pph,pn,pw,st:'pending',rn:'',ab:'',sid:SID,eby:user.email,ets:serverTimestamp()});pnm=pn;
    PF.pw=pw;waModal({d,k,rk,ru,n:$('rs_n').value,a,ppn,pph,by:user.email,pn,pw})}catch(e){alert('Gagal mengajukan ulang: '+e.message)}};
let gid2=null;

// ===== Menu Persetujuan Bendahara =====
function vApv(){
  const m=Object.fromEntries(S.items.map(i=>[i.k,i.u])),B=isB();
  const P=S.trx.filter(t=>stOf(t)==='pending').sort((a,b)=>a.d.localeCompare(b.d)),Rj=S.trx.filter(t=>stOf(t)==='rejected').sort((a,b)=>b.d.localeCompare(a.d)).slice(0,20);
  const mine=t=>(t.by||'').toLowerCase()===(user.email||'').toLowerCase();
  const row=(t,act)=>`<tr><td>${t.d}</td><td><span class="code">${esc(t.k)}</span><br>${esc(m[t.k]||'')}${rincHtml(t)}</td><td>${esc(t.n)}${lampTrx(t)}<br><span class="mu" style="font-size:11.5px">diajukan oleh ${esc(who(t))}${isB()&&t.pw?` · 📱 ${esc(t.pw)}`:''}</span>${t.rn?`<br><span class="er" style="font-size:12.5px"><b>Alasan / perbaikan yang diminta:</b> ${esc(t.rn)}</span>`:''}${payInfo(t)}</td><td class="r">${rp(t.a)}${taxTxt(t)}</td><td>${act}</td></tr>`;
  const head='<tr><th>Tanggal</th><th>Item</th><th>Keterangan</th><th class="r">Jumlah (tanpa pajak)</th><th></th></tr>';
  const cP=`<div class="card"><div class="top"><h2>✅ Persetujuan transaksi ${P.length?`<span class="chip">${P.length} menunggu · ${rp(P.reduce((s,t)=>s+t.a,0))}</span>`:''}</h2>${B&&P.length?'<button class="btn p" onclick="A.apAll()">✅ Setujui semua</button>':''}</div>
  <p class="mu">${B?'Anda masuk sebagai bendahara. Saat menyetujui, pilih metode bayar; saldonya langsung berkurang. Transaksi masuk realisasi setelah No. SPBY diisi Catat SPBY, dan disahkan setelah No. SPP masuk. Jika ditolak, tulis alasan dan perbaikan yang diminta agar pengaju dapat memperbaikinya.':'Hanya akun bendahara yang dapat menyetujui atau menolak. Anda dapat memantau statusnya di sini.'}</p>
  <div class="sc"><table>${head}`+
  (P.map(t=>row(t,B?`<div class="f" style="flex-wrap:nowrap;gap:6px"><button class="btn p" onclick="A.ap('${t.id}')">✅ Setujui</button><button class="btn d" onclick="A.rj('${t.id}')">❌ Tolak</button></div>`:`<a class="btn wa" href="${esc(waLink(t))}" target="_blank" rel="noopener">📲 Ingatkan via WA</a>`)).join('')||'<tr><td colspan="5" class="mu">🎉 Tidak ada transaksi yang menunggu persetujuan.</td></tr>')+`</table></div></div>`;
  const cR=Rj.length?`<div class="card"><h2>❌ Ditolak (20 terakhir)</h2>${!B&&myRej().length?'<p class="er">Transaksi Anda di bawah ini ditolak. Baca alasannya, perbaiki, lalu ajukan ulang.</p>':''}<div class="sc"><table>${head}${Rj.map(t=>row(t,B?`<a class="btn wa" href="${esc(waRej(t))}" target="_blank" rel="noopener">📲 Kirim ulang info WA</a>`:(mine(t)?`<button class="btn p" onclick="A.resub('${t.id}')">✏️ Perbaiki &amp; ajukan ulang</button>`:''))).join('')}</table></div></div>`:'';
  const W=S.trx.filter(t=>stOf(t)==='spby').sort((a,b)=>a.d.localeCompare(b.d));
  const cW=W.length?`<div class="card"><h2>🖊️ Disetujui, belum disahkan <span class="chip">${W.length} · ${rp(sum(W))}</span></h2><div class="sc"><table>${head}${W.map(t=>row(t,(t.noSpby?'<span class="chip">📌 masuk realisasi</span><br>':'<span class="mu">menunggu No. SPBY</span><br>')+(B?`<button class="btn" onclick="A.unap('${t.id}')">↩️ Batalkan persetujuan</button>`:''))).join('')}</table></div></div>`:'';
  return B?cP+cW+cR:cR+cP+cW}
let apIds=[];
function apModal(ids){apIds=ids;const L=ids.map(id=>S.trx.find(x=>x.id===id)).filter(Boolean);if(!L.length)return;
  if(!S.metode.length){modal(`<h2>💳 Saldo metode bayar belum ada</h2><p>Isi dulu saldo UP / GU / TUP / LS / KKP di menu Metode Bayar.</p><div class="f"><button class="btn p" onclick="A.cm();A.go('mtd')">Buka Metode Bayar</button><button class="btn" onclick="A.cm()">Batal</button></div>`);return}
  modal(`<h2>✅ Setujui ${L.length>1?L.length+' transaksi':'transaksi'}</h2><p><b>${rp(sum(L))}</b>${L.length===1?' · '+esc(L[0].n||L[0].k):''}</p>
  <div class="f" style="flex-direction:column;align-items:stretch">
  <label>Metode bayar *<select id="apj" onchange="A.apj()"><option value="">— pilih —</option>${Object.entries(JN).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
  <label>Pembayaran ke *<select id="apm" onchange="A.apm()"><option value="">— pilih metode dulu —</option></select></label>
  <label>Keterangan pembayaran<input id="apk" placeholder="mis. dibayar tunai / transfer"></label></div>
  <p class="mu" id="apinfo"></p><p class="er" id="aperr"></p>
  <div class="f"><button class="btn p" id="apbtn" onclick="A.apok()">✅ Setujui</button><button class="btn" onclick="A.cm()">Batal</button></div>`)}
A.ap=id=>{if(isB())apModal([id])};
A.apAll=()=>{if(isB())apModal(S.trx.filter(t=>stOf(t)==='pending').map(t=>t.id))};
A.apj=()=>{const j=$('apj').value,l=mList(j);
  $('apm').innerHTML=l.length?'<option value="">— pilih —</option>'+l.map(m=>`<option value="${esc(m.id)}">${esc(mName(m.j,m.ke))} · saldo ${rp(saldo(m))}</option>`).join(''):`<option value="">${j?'belum ada saldo untuk metode ini':'— pilih metode dulu —'}</option>`;A.apm()};
A.apm=()=>{const m=mById($('apm').value),tot=sum(S.trx.filter(t=>apIds.includes(t.id)));
  $('aperr').textContent=m&&tot>saldo(m)?'Saldo tidak cukup. Sisa saldo: '+rp(saldo(m)):'';
  $('apinfo').textContent=m&&tot<=saldo(m)?`Saldo ${mName(m.j,m.ke)}: ${rp(saldo(m))} → ${rp(saldo(m)-tot)}`:''};
A.apok=async()=>{if(!isB())return;const m=mById($('apm').value);
  if(!m){$('aperr').textContent='Pilih metode bayar dan pembayaran ke berapa.';return}
  const L=S.trx.filter(t=>apIds.includes(t.id)&&stOf(t)==='pending'),tot=sum(L);
  if(!L.length)return closeM();
  if(tot>saldo(m)){$('aperr').textContent='Saldo tidak cukup. Sisa saldo: '+rp(saldo(m));return}
  const u={st:'spby',mid:m.id,mj:m.j,mke:m.ke,mket:$('apk').value.trim(),ab:user.email,ats:serverTimestamp()};$('apbtn').disabled=true;
  try{for(let i=0;i<L.length;i+=400){const b=writeBatch(db);L.slice(i,i+400).forEach(t=>b.update(doc(db,'trx',t.id),u));await b.commit()}closeM()}
  catch(e){alert('Gagal menyetujui: '+e.message);closeM()}};
A.unap=async id=>{if(!isB())return;const t=S.trx.find(x=>x.id===id);if(!t||stOf(t)!=='spby')return;
  if(!confirm('Batalkan persetujuan? Saldo '+mName(t.mj,t.mke)+' dikembalikan '+rp(t.a)+'.'+(NOS.some(([f])=>t[f])?' Nomor SPBY/kuitansi/DRPP/SPP yang sudah diisi akan dihapus dan transaksi keluar dari realisasi.':'')))return;
  try{await updateDoc(doc(db,'trx',id),{st:'pending',mid:'',mj:'',mke:0,mket:'',ab:'',noSpby:'',noKui:'',noDrpp:'',spp:''})}catch(e){alert('Gagal membatalkan: '+e.message)}};

// ===== Metode bayar (saldo diisi bendahara) =====
const JN={UP:'UP',GU:'GU (GUP)',TUP:'TUP (TU)',LS:'LS',KKP:'KKP'};
const sum=l=>l.reduce((s,t)=>s+t.a,0);
const isC=()=>!!user&&(catatspby.emails||[]).some(e=>e.toLowerCase()===(user.email||'').toLowerCase());
const nspp=()=>S.trx.filter(t=>stOf(t)==='spby').length;
const mName=(j,ke)=>j+' ke-'+ke;
const mById=id=>S.metode.find(m=>m.id===id);
const mList=j=>S.metode.filter(m=>m.j===j).sort((a,b)=>a.ke-b.ke);
// Saldo dihitung dari transaksi, jadi otomatis kembali bila persetujuan dibatalkan atau transaksi dihapus.
const usedBy=m=>S.trx.filter(t=>t.mid===m.id&&(stOf(t)==='spby'||stOf(t)==='approved'));
const saldo=m=>m.jml-sum(usedBy(m));
const payInfo=t=>t.mid?`<br><span class="mu" style="font-size:11.5px">💳 ${esc(mName(t.mj,t.mke))}${t.mket?' · '+esc(t.mket):''}</span>${noInfo(t)}`:noInfo(t);
// Urutan pengisian nomor oleh akun Catat SPBY.
const NOS=[['noSpby','No. SPBY'],['noKui','No. Kuitansi'],['noDrpp','No. DRPP'],['spp','No. SPP']];
const noInfo=t=>{const x=NOS.filter(([f])=>t[f]).map(([f,l])=>l.slice(4)+' '+esc(t[f]));return x.length?`<br><span class="mu" style="font-size:11.5px">🔢 ${x.join(' · ')}</span>`:''};
const canEdit=t=>stOf(t)==='spby'?isB():!t.mid||isB()||isSA();
let mf='';const MF={j:'UP',ke:'1',jml:''};
A.mfil=v=>{mf=v;draw()};A.mfs=(f,v)=>{MF[f]=v};
const filterSel=()=>`<label>Filter metode bayar<select onchange="A.mfil(this.value)"><option value="">Semua</option>${Object.entries(JN).map(([k,v])=>`<option value="${k}" ${mf===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
function vMtd(){
  const B=isB(),L=S.metode.filter(m=>!mf||m.j===mf).sort((a,b)=>Object.keys(JN).indexOf(a.j)-Object.keys(JN).indexOf(b.j)||a.ke-b.ke);
  const used=L.reduce((s,m)=>s+sum(usedBy(m)),0),tot=L.reduce((s,m)=>s+m.jml,0);
  const form=B?`<div class="card"><h2>➕ Isi saldo metode bayar</h2><div class="f">
    <label>Metode<select onchange="A.mfs('j',this.value)">${Object.entries(JN).map(([k,v])=>`<option value="${k}" ${MF.j===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Ke<input type="number" min="1" value="${esc(MF.ke)}" oninput="A.mfs('ke',this.value)"></label>
    <label>Jumlah saldo (Rp)<input type="number" min="0" value="${esc(MF.jml)}" oninput="A.mfs('jml',this.value)"></label>
    <button class="btn p" onclick="A.msave()">💾 Simpan saldo</button></div>
    <p class="mu" style="margin:8px 0 0;font-size:12.5px">Mengisi metode dan nomor yang sudah ada akan mengganti jumlah saldo awalnya.</p></div>`:'';
  const tr=S.trx.filter(t=>t.mid&&(!mf||t.mj===mf)&&(stOf(t)==='spby'||stOf(t)==='approved')).sort((a,b)=>b.d.localeCompare(a.d));
  return form+`<div class="card"><div class="top"><h2>💳 Saldo per metode bayar</h2><div class="f">${filterSel()}</div></div><div class="sc"><table><tr><th>Metode</th><th class="r">Saldo awal</th><th class="r">Terpakai</th><th class="r">Sisa saldo</th><th></th></tr>`+
  (L.map(m=>{const u=sum(usedBy(m)),s=m.jml-u;return `<tr><td><b>${esc(mName(m.j,m.ke))}</b></td><td class="r">${rp(m.jml)}</td><td class="r">${rp(u)}</td><td class="r ${s<0?'er':'ok'}"><b>${rp(s)}</b></td><td>${B&&!usedBy(m).length?`<button class="btn d" onclick="A.mdel('${m.id}')">Hapus</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="5" class="mu">Belum ada saldo metode bayar.</td></tr>')+
  (L.length?`<tr class="tot"><td>TOTAL</td><td class="r">${rp(tot)}</td><td class="r">${rp(used)}</td><td class="r">${rp(tot-used)}</td><td></td></tr>`:'')+`</table></div></div>
  <div class="card"><h2>🧾 Pemakaian saldo</h2><div class="sc"><table><tr><th>Tanggal</th><th>Metode</th><th>Keterangan</th><th class="r">Jumlah</th><th>Status</th></tr>`+
  (tr.map(t=>`<tr><td>${t.d}</td><td>${esc(mName(t.mj,t.mke))}</td><td>${esc(t.n||t.k)}${t.mket?`<br><span class="mu">${esc(t.mket)}</span>`:''}</td><td class="r">${rp(t.a)}</td><td>${t.spp&&stOf(t)==='approved'?'✅ disahkan':t.noSpby?'📌 masuk realisasi, menunggu SPP':'⏳ menunggu No. SPBY'}${noInfo(t)}</td></tr>`).join('')||'<tr><td colspan="5" class="mu">Belum ada pemakaian.</td></tr>')+'</table></div></div>'}
A.msave=async()=>{if(!isB())return;const j=MF.j,ke=+MF.ke,jml=+MF.jml;
  if(!Number.isInteger(ke)||ke<1||MF.jml===''||!(jml>=0))return alert('Isi nomor urut (mulai 1) dan jumlah saldo.');
  const id=j+'-'+ke,m=mById(id);
  if(m){if(jml<sum(usedBy(m)))return alert('Jumlah tidak boleh lebih kecil dari yang sudah terpakai ('+rp(sum(usedBy(m)))+').');
    if(!confirm('Ganti saldo awal '+mName(j,ke)+' dari '+rp(m.jml)+' menjadi '+rp(jml)+'?'))return}
  try{const b=writeBatch(db);b.set(doc(db,'metode',id),{j,ke,jml,by:user.email,ts:serverTimestamp()});await b.commit();MF.jml='';draw()}catch(e){alert('Gagal menyimpan saldo: '+e.message)}};
A.mdel=async id=>{if(!isB())return;const m=mById(id);if(!m||usedBy(m).length)return;
  if(confirm('Hapus saldo '+mName(m.j,m.ke)+'?'))try{await deleteDoc(doc(db,'metode',id))}catch(e){alert('Gagal menghapus: '+e.message)}};

// ===== Menu Catat SPBY (No. SPBY → Kuitansi → DRPP → SPP) =====
const DR={};let sq='',sall=false;
const noVal=(t,f)=>DR[t.id]&&f in DR[t.id]?DR[t.id][f]:(t[f]||'');
A.no=(id,f,v)=>{(DR[id]=DR[id]||{})[f]=v};
A.sq=v=>{sq=v;const e=$('spl');if(e)e.innerHTML=spList()};
A.sall=()=>{sall=!sall;A.sq(sq)};
function spCard(t){
  const done=stOf(t)==='approved';
  return `<div class="spc"><div class="sph"><div><span class="mu">${t.d}</span> · <span class="code">${esc(t.k)}</span><br>${esc(itemName(t.k))}${rincHtml(t)}<br><b>${esc(t.n||'-')}</b>${t.mid?`<br><span class="mu" style="font-size:11.5px">💳 ${esc(mName(t.mj,t.mke))}${t.mket?' · '+esc(t.mket):''}</span>`:''}</div>
  <div class="r"><b>${rp(t.a)}</b>${taxTxt(t)}<br><span class="chip">${done?'✅ disahkan':t.noSpby?'📌 masuk realisasi':'⏳ belum masuk realisasi'}</span></div></div>
  <div class="spf">${NOS.map(([f,l])=>`<label>${l}<input value="${esc(noVal(t,f))}" placeholder="${l}" oninput="A.no('${t.id}','${f}',this.value)"></label>`).join('')}
  <div class="spb"><button class="btn ${done?'p':''}" onclick="A.nosave('${t.id}')">💾 ${done?'Simpan perbaikan':'Simpan'}</button>${done?'':`<button class="btn p" onclick="A.sahkan('${t.id}')">✅ Sahkan</button>`}</div></div></div>`}
function spList(){
  const ql=sq.trim().toLowerCase(),f=t=>(!mf||t.mj===mf)&&(!ql||[t.d,t.k,itemName(t.k),t.n,...NOS.map(([x])=>t[x])].join(' ').toLowerCase().includes(ql));
  const W=S.trx.filter(t=>stOf(t)==='spby'&&f(t)).sort((a,b)=>a.d.localeCompare(b.d));
  const D=S.trx.filter(t=>stOf(t)==='approved'&&(t.mid||t.spp||t.ab)&&f(t)).sort((a,b)=>b.d.localeCompare(a.d));
  const V=sall||ql?D:D.slice(0,20);
  return `<div class="card"><h2>🖊️ Belum disahkan ${W.length?`<span class="chip">${W.length} · ${rp(sum(W))}</span>`:''}</h2>${W.map(spCard).join('')||`<p class="mu">${ql?'Tidak ada yang cocok.':'🎉 Semua transaksi sudah disahkan.'}</p>`}</div>`+
  (D.length?`<div class="card"><div class="top"><h2>✅ Sudah disahkan <span class="chip">${D.length}</span></h2>${!ql&&D.length>20?`<button class="btn" onclick="A.sall()">${sall?'Tampilkan 20 terbaru':'Tampilkan semua'}</button>`:''}</div>${V.map(spCard).join('')}</div>`:'')}
function vSpby(){
  return `<div class="card"><div class="top"><h2>🔢 Catat nomor SPBY</h2><div class="f">${filterSel()}<input type="search" placeholder="🔍 Cari uraian / kode / nomor…" value="${esc(sq)}" oninput="A.sq(this.value)"></div></div>
  <p class="mu" style="margin:0">Isi berurutan: No. SPBY → No. Kuitansi → No. DRPP → No. SPP. Transaksi <b>masuk realisasi</b> begitu No. SPBY disimpan, dan <b>disahkan</b> setelah No. SPP masuk. Nomor yang keliru bisa diperbaiki lalu disimpan lagi.</p></div><div id="spl">${spList()}</div>`}
// Hanya nomor yang diketik yang dikirim, agar tidak menimpa isian lain.
const noDiff=t=>{const u={};NOS.forEach(([f])=>{const v=String(noVal(t,f)).trim();if(v!==(t[f]||''))u[f]=v});return u};
const noNext=(t,u)=>({...t,...u});
const noDone=t=>{delete DR[t.id];if(t.d>cut)cut=t.d;draw()};
A.nosave=async id=>{if(!isC())return;const t=S.trx.find(x=>x.id===id);if(!t)return;const u=noDiff(t);
  if(!Object.keys(u).length)return alert('Belum ada nomor yang diubah.');
  if(stOf(t)==='approved'){const n=noNext(t,u);
    if((t.spp&&!n.spp)||(t.noSpby&&!n.noSpby))return alert('Transaksi yang sudah disahkan tidak boleh dikosongkan nomor SPBY / SPP-nya. Ganti dengan nomor yang benar.')}
  else if(t.noSpby&&'noSpby' in u&&!u.noSpby&&!confirm('No. SPBY dikosongkan, transaksi ini akan keluar dari realisasi. Lanjutkan?'))return;
  try{await updateDoc(doc(db,'trx',id),u);noDone(t)}catch(e){alert('Gagal menyimpan: '+e.message)}};
A.sahkan=async id=>{if(!isC())return;const t=S.trx.find(x=>x.id===id);if(!t||stOf(t)!=='spby')return;const u=noDiff(t),n=noNext(t,u);
  if(!n.noSpby&&t.mj!=='LS')return alert('Isi No. SPBY terlebih dahulu.');
  if(!n.spp)return alert('Isi No. SPP terlebih dahulu.');
  if(!confirm('Sahkan '+rp(t.a)+' dengan No. SPP '+n.spp+'?'))return;
  try{await updateDoc(doc(db,'trx',id),{...u,st:'approved',spp:n.spp,spb:user.email,spt:serverTimestamp()});noDone(t)}catch(e){alert('Gagal mengesahkan: '+e.message)}};

// ===== Penolakan =====
let rjid=null;
function waRej(t){const w=normWa(t.pw||(waAkun||{})[nm(t.by)]||'');
  const msg=`*SIRENKU - Transaksi DITOLAK Bendahara*\nTanggal: ${t.d}\nItem: ${t.k}${itemName(t.k)?' — '+itemName(t.k):''}${rinc(t)?'\nRincian: '+rinc(t):''}\nKeterangan: ${t.n||'-'}\nJumlah: ${rp(t.a)}\n\n*Alasan / perbaikan yang diminta:*\n${t.rn||'-'}\n\nDitolak oleh: ${nm(user.email)}\nSilakan perbaiki dan ajukan ulang di aplikasi SIRENKU:\n${appUrl()}`;
  return 'https://wa.me/'+w+'?text='+encodeURIComponent(msg)}
A.rj=id=>{if(!isB())return;rjid=id;const t=S.trx.find(x=>x.id===id);if(!t)return;
  modal(`<h2>❌ Tolak transaksi</h2><p><b>${rp(t.a)}</b> · ${esc(t.n||t.k)}<br><span class="mu" style="font-size:12.5px">diajukan oleh ${esc(who(t))}</span></p>
  <label class="mu" style="font-size:12.5px;font-weight:700">Alasan penolakan dan perbaikan yang diminta *</label>
  <textarea id="rjt" rows="4" placeholder="Contoh: Nominal tidak sesuai SPP. Mohon perbaiki jumlah menjadi Rp ... dan lampirkan nomor SPP."></textarea><p class="er" id="rjerr"></p>
  <div class="f"><button class="btn d" onclick="A.rjok()">❌ Tolak &amp; simpan</button><button class="btn" onclick="A.cm()">Batal</button></div>`);setTimeout(()=>{const e=$('rjt');if(e)e.focus()},50)};
A.rjok=async()=>{const e=$('rjt');if(!e)return;const r=e.value.trim();if(r.length<5){$('rjerr').textContent='Tuliskan alasan penolakan dan perbaikan yang diminta (minimal 5 karakter).';return}
  const t=S.trx.find(x=>x.id===rjid);if(!t)return;
  try{await updateDoc(doc(db,'trx',rjid),{st:'rejected',rn:r,ab:user.email,ats:serverTimestamp()});
    const t2={...t,st:'rejected',rn:r};
    modal(`<h2>✅ Penolakan tersimpan</h2><p>Alasan sudah masuk ke akun <b>${esc(who(t))}</b> dan tampil sebagai pemberitahuan di aplikasinya. ${t.pw?`Klik tombol di bawah untuk mengirim info ke WhatsApp pengaju (<b>+${esc(normWa(t.pw))}</b>):`:'Kirim juga lewat WhatsApp agar segera diketahui:'}</p>
    <div class="f"><a class="btn wa" href="${esc(waRej(t2))}" target="_blank" rel="noopener" onclick="setTimeout(A.cm,300)">📲 Kirim info ke WhatsApp pengaju</a><button class="btn" onclick="A.cm()">Tutup</button></div>`)
  }catch(x){alert('Gagal menolak: '+x.message)}};
// ===== Impor transaksi dari PDF =====
let tp=null;
const BLN={jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,agt:8,ags:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
const isoD=(y,m,d)=>{y=+y;m=+m;d=+d;if(m<1||m>12||d<1||d>31)return null;return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')};
function findDate(t){let m,d;
  if((m=t.match(/\b(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})\b/))&&(d=isoD(m[1],m[2],m[3])))return {d,s:m[0]};
  if((m=t.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})\b/))&&(d=isoD(m[3],m[2],m[1])))return {d,s:m[0]};
  if((m=t.match(/\b(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s,.-]+(\d{4})\b/))&&BLN[m[2].slice(0,3).toLowerCase()]&&(d=isoD(m[3],BLN[m[2].slice(0,3).toLowerCase()],m[1])))return {d,s:m[0]};
  return null}
function amtFmt(t){const s=t.replace(/^Rp\.?\s*/i,'').trim();
  if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s))return parseFloat(s.replace(/\./g,'').replace(',','.'));
  if(/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s))return parseFloat(s.replace(/,/g,''));
  return null}
function amtPlain(t,acc){const s=t.replace(/^Rp\.?\s*/i,'').trim();
  return /^\d{5,}(,\d{1,2})?$/.test(s)&&!acc.has(s)?parseFloat(s.replace(',','.')):null}
const hasTok=(t,s)=>{let i=-1;while((i=t.indexOf(s,i+1))>=0){const b=t[i-1],a=t[i+s.length];
  if(!(b&&/[A-Za-z0-9]/.test(b))&&!(a&&/[A-Za-z0-9]/.test(a)))return true}return false};
function matchItem(text,IT){
  let best=0,c=[];
  for(const it of IT){if(!text.includes(it.last))continue;
    for(const t of it.tl){if(t.n<best)break;if(hasTok(text,t.s)){if(t.n>best){best=t.n;c=[{it,tok:t.s}]}else c.push({it,tok:t.s});break}}}
  if(best>=2&&c.length===1)return {k:c[0].it.k,tok:c[0].tok};
  if(best>=2)return null;
  const codes=text.match(/\b\d{6}\b/g)||[];
  for(const cd of codes){const m=IT.filter(i=>i.last===cd);if(m.length===1)return {k:m[0].k,tok:cd}}
  return null}
// Lampiran SPP (COA 16 segmen SAKTI): baris "akun.program.RO" lalu baris "No Ro.Komp.Subkomp.Item-Uraian Nilai"
function parseSpp(lines,fd){
  const L=S.items,IT=new Set(L.map(i=>i.k));
  let un='',ak='',pg='',ro='',dd=null,no='',mx=0;const out=[];
  const val=x=>parseFloat(x.replace(/\./g,'').replace(',','.'));
  for(const l of lines){
    const f=l.map(c=>c.t).join(' ').replace(/\s+/g,' ').trim();let m;
    if(!dd&&(m=f.match(/Tanggal\s*:\s*(.+)/i))){const x=findDate(m[1]);if(x)dd=x.d}
    if(!no&&(m=f.match(/Nomor\s*SPP\s*:\s*(\S+)/i)))no=m[1];
    if(m=f.match(/(\d{6})\.\d{3}\.(\d{6})\.(\d{3})(\d{2})([A-Z]{2})\.(\d{4})([A-Z]{3})\./)){un=m[1];ak=m[2];pg=m[3]+'.'+m[4]+'.'+m[5];ro=m[6]+'.'+m[7];continue}
    if(m=f.match(/^Jumlah\s+(\d{1,3}(?:\.\d{3})*,\d{2})$/i)){mx=Math.max(mx,val(m[1]));continue}
    if(!ak)continue;
    if(m=f.match(/^\d+\s+(\d{3})\.(\d{3})\.([0-9A-Z]{2})\.\d{6}\s*-\s*(.+?)\s+(\d{1,3}(?:\.\d{3})*,\d{2})$/)){
      const sub=m[3].replace(/^0+/,'')||m[3];
      const core=[pg,ro,m[1]+'.'+m[2],sub,ak].join('.');
      // Kode item di aplikasi bisa diawali kode unit (mis. 686239.115.01...), bisa tidak. Cocokkan dengan keduanya.
      const hit=c=>c.length===1?c[0].k:(c.length>1&&un?(c.filter(i=>i.k.startsWith(un+'.')).length===1?c.filter(i=>i.k.startsWith(un+'.'))[0].k:''):'');
      let k=IT.has(un+'.'+core)?un+'.'+core:IT.has(core)?core:hit(L.filter(i=>i.k.endsWith('.'+core)));
      if(!k){const c=L.filter(i=>(i.k.startsWith(pg+'.'+ro+'.')||i.k.includes('.'+pg+'.'+ro+'.'))&&i.k.endsWith('.'+ak)&&i.k.split('.').slice(-2)[0]===sub);k=hit(c)}
      if(!k)k=core;
      out.push({on:false,d:dd||fd,k,n:m[4].trim()+(no?' — SPP '+no:''),a:Math.round(val(m[5])),nd:!dd})}}
  if(!out.length)return null;
  const ds=new Set(S.trx.map(t=>t.d+'|'+t.k+'|'+t.a));
  out.forEach(r=>{r.on=IT.has(r.k)&&!ds.has(r.d+'|'+r.k+'|'+r.a)});
  return {rows:out,total:Math.round(mx)}}
function parseTrxLines(lines,fd){
  const IT=S.items.map(i=>{const g=i.k.split('.'),tl=[];for(let n=g.length;n>=2;n--)tl.push({n,s:g.slice(-n).join('.')});return {k:i.k,last:g[g.length-1],tl}});
  const acc=new Set(IT.map(x=>x.last)),out=[];let hx=null;
  for(let l of lines){
    if(!l.some(c=>amtFmt(c.t)!=null))l=l.flatMap(c=>{const m=c.t.match(/^(.*\S)\s+((?:Rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)$/);
      if(!m||amtFmt(m[2])==null)return [c];const w=c.x1-c.x0,k=m[1].length/c.t.length;
      return [{t:m[1],x0:c.x0,x1:c.x0+w*k},{t:m[2],x0:c.x0+w*k,x1:c.x1}]});
    const full=l.map(c=>c.t).join(' ');
    let ac=l.map((c,i)=>({c,i,v:amtFmt(c.t)})).filter(x=>x.v!=null);
    if(!ac.length)ac=l.map((c,i)=>({c,i,v:amtPlain(c.t,acc)})).filter(x=>x.v!=null);
    if(!ac.length&&!findDate(full)){
      const h=l.filter(c=>/nilai|jumlah|nominal|rupiah|realisasi|amount/i.test(c.t)&&!/\d/.test(c.t));
      if(h.length){const c=h[h.length-1];hx=(c.x0+c.x1)/2;continue}}
    let pick=null;
    if(ac.length)pick=hx!=null?ac.reduce((b,x)=>Math.abs((x.c.x0+x.c.x1)/2-hx)<Math.abs((b.c.x0+b.c.x1)/2-hx)?x:b):ac[ac.length-1];
    const rest=l.filter((c,i)=>(!pick||i!==pick.i)&&!(i===0&&l.length>2&&/^\d{1,3}\.?$/.test(c.t))).map(c=>c.t).join(' ').trim(),dt=findDate(rest);
    if(!pick){
      if(!dt&&out.length&&rest.length>2&&!/^(jumlah|total|sub\s*total|halaman|page)/i.test(rest)&&out[out.length-1].n.length<250)
        out[out.length-1].n=(out[out.length-1].n+' '+rest).trim();
      continue}
    if(/^(jumlah|total|sub\s*total|saldo)\b/i.test(rest))continue;
    const rm=rest.replace(/([0-9A-Za-z])\s*\.\s*(?=[0-9A-Za-z])/g,'$1.');
    const mi=matchItem(rm,IT);
    if(!dt&&!mi&&!/\b\d{6}\b/.test(rm))continue;
    if(!(pick.v>0))continue;
    let n=rm;if(dt)n=n.replace(dt.s,' ');if(mi)n=n.replace(mi.tok,' ');
    n=n.replace(/\s+/g,' ').replace(/^[\s\-—–:;,.|]+|[\s\-—–:;,.|]+$/g,'');
    out.push({on:false,d:dt?dt.d:fd,k:mi?mi.k:'',n,a:Math.round(pick.v),nd:!dt})}
  const ds=new Set(S.trx.map(t=>t.d+'|'+t.k+'|'+t.a));
  out.forEach(r=>{r.on=!!r.k&&!ds.has(r.d+'|'+r.k+'|'+r.a)});
  return out}
function bindT(){const f=$('tfi');if(!f)return;
  f.onchange=()=>{const file=f.files[0];if(!file)return;const r=new FileReader();
    r.onload=async e=>{try{
      if(!window.pdfjsLib)throw new Error('Pembaca PDF belum termuat. Periksa koneksi internet lalu muat ulang.');
      const L=await pdfLines(e.target.result);
      const fd0=$('tfd').value||cut,sp=parseSpp(L,fd0),rows=sp?sp.rows:parseTrxLines(L,fd0);
      if(!rows.length){
        const smp=L.slice(0,6).map(l=>l.map(c=>c.t).join(' | ').slice(0,110)).join('\n');
        throw new Error('Tidak ada baris transaksi yang terbaca.'+(L.length?'\n\nBaris teks terbaca: '+L.length+'. Contoh 6 baris pertama:\n'+smp+'\n\nKirim contoh ini agar format PDF bisa disesuaikan.':'\n\nPDF tidak berisi teks (kemungkinan hasil scan).'))}
      rows.forEach(r=>{const x=r.k&&autoRinc(r.k,r.n,r.a);r.rk=x?x.rk:'';r.ru=x?x.ru:''});
      tp={name:file.name,rows,total:sp?sp.total:0}}catch(x){tp=null;alert(x.message)}draw()};
    r.readAsArrayBuffer(file)}}
function tstat(r,ik,ds){
  if(!ik.has(r.k))return '<span class="wr">❓ pilih kode item</span>';
  if(needR(r.k,r.rk))return '<span class="wr">❓ pilih rincian belanja</span>';
  if(ds.has(r.d+'|'+r.k+'|'+r.a))return '<span class="wr">⚠️ mungkin sudah ada</span>';
  return '<span class="ok">✅ siap</span>'}
function trCell(r,i){const it=S.items.find(x=>x.k===r.k);
  if(!it)return '';if(!hasD(it))return '<span class="mu">–</span>';
  const K=dkeys(it);
  return `<select style="max-width:260px" onchange="A.trk(${i},this.value)"><option value="">— pilih rincian —</option>${K.map((k,n)=>`<option value="${n}" ${r.rk===k?'selected':''}>${esc(dlabel(it.d[n]))}</option>`).join('')}</select>`}
A.trk=(i,v)=>{const r=tp.rows[i],it=S.items.find(x=>x.k===r.k);if(!it)return;
  if(v===''){r.rk='';r.ru=''}else{const n=+v;r.rk=dkeys(it)[n];r.ru=dlabel(it.d[n])}tsum()};
function tsum(){if(!tp)return;
  const ik=new Set(S.items.map(i=>i.k)),ds=new Set(S.trx.map(t=>t.d+'|'+t.k+'|'+t.a));let n=0,s=0,u=0;
  let nr=0;
  tp.rows.forEach((r,i)=>{const e=$('ts'+i);if(e)e.innerHTML=tstat(r,ik,ds)+(r.nd?' <span class="mu">(tanggal cadangan)</span>':'');
    const c=$('tr'+i);if(c&&!c.contains(document.activeElement))c.innerHTML=trCell(r,i);
    if(r.on&&ik.has(r.k)){n++;s+=r.a;if(needR(r.k,r.rk))nr++}if(!ik.has(r.k))u++});
  const el=$('tsum');if(el)el.innerHTML=`${tp.rows.length} baris terbaca — <b class="ok">${n} dipilih (${rp(s)})</b>${u?`, <b class="wr">${u} belum ada kode item</b>`:''}${nr?`, <b class="wr">${nr} belum dipilih rincian belanjanya</b>`:''}.`+(tp.total?(()=>{const t=tp.rows.reduce((x,r)=>x+r.a,0);return t===tp.total?` <span class="ok">✓ total sesuai PDF (${rp(tp.total)})</span>`:` <span class="er">⚠ total baris ${rp(t)} ≠ total PDF ${rp(tp.total)}</span>`})():'')}
function tpView(){
  let h=`<div class="card"><h2>📄 Impor transaksi dari PDF</h2><p class="mu">Tiap baris transaksi di PDF perlu memuat tanggal, kode item (lengkap atau sebagian, mis. 994.001.A.511111), dan jumlah. Baris yang kodenya belum cocok bisa dipilih sendiri di pratinjau. PDF harus berisi teks (bukan hasil scan).</p>
  <div class="f"><label>Tanggal cadangan (bila tak terbaca)<input type="date" id="tfd" value="${cut}"></label><label>Berkas PDF<input type="file" id="tfi" accept=".pdf"></label></div></div>`;
  if(tp){
    h+=`<div class="card"><h2>👀 Pratinjau: ${esc(tp.name)}</h2><p id="tsum"></p><div class="sc"><table class="tt"><tr><th><input type="checkbox" title="Pilih semua" onchange="A.tall(this.checked)"></th><th>Tanggal</th><th>Kode item</th><th>Keterangan</th><th>Rincian belanja</th><th class="r">Jumlah</th><th>Status</th></tr>`+
    tp.rows.map((r,i)=>`<tr><td><input type="checkbox" id="tc${i}" ${r.on?'checked':''} onchange="A.tset(${i},'on',this.checked)"></td><td><input type="date" value="${r.d}" onchange="A.tset(${i},'d',this.value)"></td><td><input list="tdl" value="${esc(r.k)}" placeholder="pilih / ketik kode" onchange="A.tset(${i},'k',this.value.trim())"></td><td><input value="${esc(r.n)}" onchange="A.tset(${i},'n',this.value)"></td><td id="tr${i}">${trCell(r,i)}</td><td class="r">${rp(r.a)}</td><td id="ts${i}"></td></tr>`).join('')+
    `</table></div><datalist id="tdl">${S.items.map(i=>`<option value="${esc(i.k)}">${esc(i.u).slice(0,70)}</option>`).join('')}</datalist><br><button class="btn p" onclick="A.tapply()">✅ Simpan transaksi terpilih</button> <button class="btn" onclick="A.tcancel()">Batal</button></div>`;
    setTimeout(tsum)}
  return h}
A.tset=(i,f,v)=>{const r=tp.rows[i];r[f]=v;if(f==='d')r.nd=false;
  if(f==='k'){const x=autoRinc(v,r.n,r.a);r.rk=x?x.rk:'';r.ru=x?x.ru:''}
  if(f==='k'&&S.items.some(x=>x.k===v)){r.on=true;const c=$('tc'+i);if(c)c.checked=true}tsum()};
A.tall=v=>{tp.rows.forEach((r,i)=>{r.on=v;const c=$('tc'+i);if(c)c.checked=v});tsum()};
A.tcancel=()=>{tp=null;draw()};
A.tapply=async()=>{
  const ik=new Set(S.items.map(i=>i.k)),ds=new Set(S.trx.map(t=>t.d+'|'+t.k+'|'+t.a));
  const sel=tp.rows.filter(r=>r.on&&ik.has(r.k)&&r.d&&r.a>0);
  if(!sel.length)return alert('Belum ada baris valid yang dipilih (butuh tanggal, kode item yang dikenal, dan jumlah).');
  const dn=sel.filter(r=>ds.has(r.d+'|'+r.k+'|'+r.a)).length;
  const nr=sel.filter(r=>needR(r.k,r.rk)).length;
  if(!confirm('Simpan '+sel.length+' transaksi senilai '+rp(sel.reduce((s,r)=>s+r.a,0))+'?'+(nr?'\n⚠ '+nr+' di antaranya belum dipilih rincian belanjanya.':'')+(dn?'\n⚠ '+dn+' di antaranya mungkin sudah ada.':'')))return;
  try{for(let i=0;i<sel.length;i+=400){const b=writeBatch(db);
      sel.slice(i,i+400).forEach(r=>b.set(doc(collection(db,'trx')),{d:r.d,k:r.k,rk:needR(r.k,r.rk)?'':(r.rk||''),ru:needR(r.k,r.rk)?'':(r.ru||''),n:r.n||'',a:r.a,by:user.email,ts:serverTimestamp()}));await b.commit()}
    const mx=sel.reduce((m,r)=>r.d>m?r.d:m,'');if(mx>cut)cut=mx;
    tp=null;draw();alert(sel.length+' transaksi disimpan.')}catch(e){alert('Gagal menyimpan: '+e.message)}};

function num(v){if(typeof v==='number')return v;if(v==null)return 0;
  let s=String(v).replace(/[^\d,.\-]/g,'');if(!s)return 0;
  if(s.includes(',')&&s.includes('.'))s=s.replace(/\./g,'').replace(',','.');
  else if((s.match(/\./g)||[]).length>1)s=s.replace(/\./g,'');
  else if(s.includes(','))s=s.replace(',','.');
  return parseFloat(s)||0}
function parse(ab,name){const wb=XLSX.read(ab,{type:'array'});return parseRows(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''}),name)}
async function pdfLines(ab){
  const pdf=await pdfjsLib.getDocument({data:ab}).promise,lines=[];
  for(let p=1;p<=pdf.numPages;p++){
    const tc=await (await pdf.getPage(p)).getTextContent();
    const its=tc.items.filter(i=>i.str.trim()).map(i=>({t:i.str.trim(),x:i.transform[4],y:i.transform[5],w:i.width}));
    its.sort((a,b)=>b.y-a.y||a.x-b.x);
    const groups=[];
    its.forEach(i=>{const g=groups[groups.length-1];if(g&&Math.abs(g.y-i.y)<=3)g.i.push(i);else groups.push({y:i.y,i:[i]})});
    groups.forEach(g=>{const cells=[];g.i.sort((a,b)=>a.x-b.x).forEach(i=>{const c=cells[cells.length-1];
      if(c&&i.x-c.x1<=6){c.t+=' '+i.t;c.x1=i.x+i.w}else cells.push({t:i.t,x0:i.x,x1:i.x+i.w})});lines.push(cells)})}
  return lines}
const idr=t=>parseInt(String(t).replace(/[.,]/g,''),10)||0;
const AMT=/^\d{1,3}(?:[.,]\d{3})+$|^\d+$/;
function isDipa(lines){return lines.some(l=>l.some(c=>/JUMLAH\s*BIAYA/i.test(c.t)))&&lines.some(l=>/^\d{6}$/.test(l[0]?.t))}
const VOL=/^([\d.,]+)\s+(\S.*)$/;
// Satu baris rincian belanja (detil di bawah akun): u=uraian, r=rumus volume [..], v/s=volume & satuan, h=harga satuan, a=jumlah, g=kelompok (">")
function mkDet(u,vt,h,a,g){
  const b=/^(.*?)\s*\[([^\]]*)\]\s*$/.exec(u),d={u:(b?b[1]:u).replace(/\s+/g,' ').trim(),h,a},m=VOL.exec(vt||'');
  if(b&&b[2].trim())d.r=b[2].replace(/\s+/g,' ').trim();
  if(m){const v=parseFloat(m[1].replace(/,/g,''));if(isFinite(v)){d.v=v;d.s=m[2].trim()}}
  if(g)d.g=g;return d}
const nmOf=l=>{const o=[];for(const c of l.slice(1)){if(AMT.test(c.t)||VOL.test(c.t))break;o.push(c.t)}return o.join(' ').trim()};
function parseDipa(lines,name){
  let uk='',pg='',pgN='',kgN='',krN='',roN='',krW=false,sk='',ro='',komp='',kompU='',sub='',subU='',alok=0,cur=null,grp='',hdr='',pend=null;
  const M=new Map();
  const flush=()=>{if(pend){pend.e.d.push(mkDet(pend.u,pend.vt,pend.h,pend.a,pend.g));pend=null}};
  for(const l of lines){
    const f=l[0].t;
    // baris rincian yang uraiannya terpotong ke 2 baris: [uraian1 harga jumlah] + ["-" volume] + [uraian2]
    if(pend){
      if(l.length===2&&f==='-'&&!pend.vt&&VOL.test(l[1].t)){pend.vt=l[1].t;continue}
      if(l.length===1&&l[0].x0>=95&&l[0].x0<=115&&!/^\(/.test(f)&&!AMT.test(f)&&pend.nc<3){pend.u+=' '+f;pend.nc++;continue}
      flush()}
    if(krW){if(l.length===1&&l[0].x0>=80&&l[0].x0<=90&&!/^(Lokasi|\()/.test(f)){krN=(krN+' '+f).trim();continue}krW=false;krN=krN.replace(/\s*\[[^\]]*\]\s*$/,'').trim()}
    if(f==='UNIT KERJA'&&l.length>=3){uk=l[1].t.replace(/[()]/g,'').trim();sk=l[1].t.replace(/[()]/g,'')+' · '+l.slice(2).map(c=>c.t).join(' ');continue}
    if(/^ALOKASI/i.test(f)){const a=l.slice(1).map(c=>c.t).filter(t=>AMT.test(t));if(a.length)alok=idr(a[a.length-1]);continue}
    if(/^\d{3}\.\d{2}\.[A-Z]{2}$/.test(f)){pg=f;pgN=nmOf(l);kgN=krN=roN='';ro=komp=sub='';cur=null;grp='';continue}
    if(/^\d{4}$/.test(f)&&l.length>=2){kgN=nmOf(l);krN=roN='';ro=komp=sub='';cur=null;grp='';continue}
    if(/^\d{4}\.[A-Z]{3}$/.test(f)){krN='';krW=true;roN='';ro=komp=sub='';cur=null;grp='';continue}
    if(/^\d{4}\.[A-Z]{3}\.\d{3}$/.test(f)){ro=f;roN=nmOf(l);komp=sub='';cur=null;grp='';continue}
    if(cur){
      const n=l.length;
      if(f==='>'||f==='>>'){let e=n,m=f==='>>'?2:1;while(m--&&e>1&&AMT.test(l[e-1].t))e--;grp=((f==='>>'?hdr+' ':'')+l.slice(1,e).map(c=>c.t).join(' ')).trim();hdr='';continue}
      if(f!=='-'&&n>=3&&l[0].x0>=95&&AMT.test(l[n-1].t)&&l[n-2].t==='0'){hdr=l.slice(0,n-2).map(c=>c.t).join(' ');continue}
      if(f==='-'&&n>=5&&AMT.test(l[n-1].t)&&AMT.test(l[n-2].t)&&VOL.test(l[n-3].t)){
        cur.d.push(mkDet(l.slice(1,n-3).map(c=>c.t).join(' '),l[n-3].t,idr(l[n-2].t),idr(l[n-1].t),grp));continue}
      if(f!=='-'&&n>=3&&l[0].x0>=95&&AMT.test(l[n-1].t)&&AMT.test(l[n-2].t)){
        pend={e:cur,u:l.slice(0,n-2).map(c=>c.t).join(' '),h:idr(l[n-2].t),a:idr(l[n-1].t),g:grp,nc:0,vt:''};continue}}
    const ai=l.map(c=>AMT.test(c.t)).lastIndexOf(true);
    if(ai<1)continue;
    const mid=l.slice(1,ai).map(c=>c.t).join(' ').trim(),amt=idr(l[ai].t);
    if(/^\d{3}$/.test(f)){komp=f;kompU=mid;sub='';subU='';cur=null;grp='';continue}
    if(/^[A-Z]{1,2}$/.test(f)&&mid&&komp){sub=f;subU=mid;cur=null;grp='';continue}
    if(/^\d{6}$/.test(f)&&komp){
      grp='';
      if(!(amt>0)){cur=null;continue}
      const k=[uk,pg,ro,komp,sub,f].filter(Boolean).join('.'),
        u=mid+(subU?' — '+subU:'')+(kompU?' ('+kompU+')':''),e=M.get(k);
      if(e){e.p+=amt;cur=e}else{
        const L={sk,pg:pgN,kg:kgN,kr:krN,ro:roN,kp:kompU,sb:subU,ak:mid};Object.keys(L).forEach(x=>{if(!L[x])delete L[x]});
        cur={k,u,p:amt,d:[],L};M.set(k,cur)}}}
  flush();
  if(!M.size)throw new Error('Format Rincian Kertas Kerja dikenali, tetapi tidak ada baris akun (6 digit) dengan jumlah > 0.');
  const items=[...M.values()];
  let ndet=0,dmis=0;items.forEach(i=>{ndet+=i.d.length;if(i.d.length&&i.d.reduce((x,y)=>x+y.a,0)!==i.p)dmis++});
  return {name,items,seg:4,alok,ndet,dmis,sat:uk||undefined}}

function tableFromLines(lines){
  const hi=lines.findIndex(l=>l.some(c=>/pagu/i.test(c.t)));
  if(hi<0)throw new Error('Kolom “Pagu” tidak ditemukan di PDF. Pastikan PDF berisi teks (bukan hasil scan), atau gunakan file Excel.');
  const cols=lines[hi],rows=[cols.map(c=>c.t)];
  lines.slice(hi+1).forEach(l=>{const r=Array(cols.length).fill('');
    l.forEach(c=>{let best=0,bs=-1e9;cols.forEach((h,k)=>{
      const ov=Math.min(c.x1,h.x1)-Math.max(c.x0,h.x0),s=ov>0?ov:-Math.abs((c.x0+c.x1)/2-(h.x0+h.x1)/2);
      if(s>bs){bs=s;best=k}});r[best]=r[best]?r[best]+' '+c.t:c.t});rows.push(r)});
  return rows}
function parseRows(A2,name){
  const h=A2.findIndex((r,i)=>i<40&&r.some(c=>/pagu|jumlah|total/i.test(String(c))));
  if(h<0)throw new Error('Kolom “Pagu” tidak ditemukan di 40 baris pertama.');
  const H=A2[h].map(c=>String(c).trim());
  let pc=H.findIndex(c=>/^pagu/i.test(c));if(pc<0)pc=H.findIndex(c=>/pagu|jumlah|total/i.test(c));
  const uc=H.findIndex(c=>/uraian|nama|deskripsi/i.test(c));
  const seg=H.map((c,i)=>i).filter(i=>i<pc&&i!==uc),M=new Map();
  for(const r of A2.slice(h+1)){
    const p=num(r[pc]);if(!(p>0))continue;
    const k=seg.map(i=>String(r[i]).trim()).filter(Boolean).join('.');if(!k)continue;
    const u=uc>=0&&r[uc]?String(r[uc]).trim():k,e=M.get(k);
    if(e)e.p+=p;else M.set(k,{k,u,p})}
  if(!M.size)throw new Error('Tidak ada baris data dengan pagu > 0.');
  return {name,items:[...M.values()],seg:seg.length}}
async function parsePdf(ab,name){const lines=await pdfLines(ab);
  return isDipa(lines)?parseDipa(lines,name):parseRows(tableFromLines(lines),name)}
function mergePre(ps){
  if(ps.some(p=>!p.sat))throw new Error('Impor beberapa berkas sekaligus hanya untuk PDF Rincian Kertas Kerja (DIPA). File Excel diimpor satu per satu.');
  const sats=ps.map(p=>p.sat),dup=sats.find((x,i)=>sats.indexOf(x)!==i);
  if(dup)throw new Error('Ada dua berkas dari satker yang sama (kode unit kerja '+dup+').');
  const tot=p=>p.items.reduce((x,i)=>x+i.p,0);
  return {name:ps.map(p=>p.name).join(' + '),items:ps.flatMap(p=>p.items),seg:4,alok:ps.reduce((a,p)=>a+(p.alok||0),0),ndet:ps.reduce((a,p)=>a+(p.ndet||0),0),dmis:ps.reduce((a,p)=>a+(p.dmis||0),0),sat:sats,
    parts:ps.map(p=>({n:satLabel((p.items[0].L||{}).sk||p.name),c:p.items.length,t:tot(p),ok:!p.alok||p.alok===tot(p)}))}}
const lsig=L=>L?['sk','pg','kg','kr','ro','kp','sb','ak'].map(x=>L[x]||'').join('|'):'';
const dsig=d=>(d||[]).map(x=>[x.u,x.r||'',x.v??'',x.s||'',x.h,x.a,x.g||''].join('|')).join('\n');
function vImp(){
  let h=`<div class="card"><h2>📥 Impor file RAB / FA Detail 16 segmen SAKTI (Excel atau PDF)</h2><p class="mu">Versi aplikasi: v11 (multi-satker: kunci item diawali kode unit kerja, filter per satker, impor beberapa PDF sekaligus)</p>
  <p class="mu">PDF “Rincian Kertas Kerja Satker” (DIPA) dikenali otomatis: kunci item = program.RO.komponen.subkomponen.akun, mis. 115.01.WA.6849.EBA.994.001.A.511111, pagu = jumlah biaya per akun. PDF harus berisi teks (bukan hasil scan); cek pratinjau sebelum menerapkan. Kolom sebelum “Pagu” dipakai sebagai kunci item, kolom “Uraian” sebagai nama. Item yang sama diperbarui pagunya, item baru ditambahkan, dan setiap perubahan dicatat di Riwayat Revisi. Transaksi realisasi tidak terhapus.</p>
  <input type="file" id="fi" accept=".xlsx,.xls,.csv,.pdf" multiple> <span class="mu">Boleh memilih beberapa PDF satker sekaligus.</span></div>`;
  if(pre){
    const old=Object.fromEntries(S.items.map(i=>[i.k,i.p])),om=Object.fromEntries(S.items.map(i=>[i.k,i]));let n=0,u=0,s=0,dn=0,ln=0;
    pre.items.forEach(i=>{if(!(i.k in old))n++;else if(old[i.k]!==i.p)u++;else s++;if(i.d!==undefined&&dsig(i.d)!==dsig((om[i.k]||{}).d))dn++;if(i.L&&lsig(i.L)!==lsig((om[i.k]||{}).L))ln++});
    h+=`<div class="card"><h2>👀 Pratinjau: ${esc(pre.name)}</h2>
    <p>${pre.items.length} item terbaca (${pre.seg} kolom kode) — <b class="ok">${n} baru</b>, <b class="wr">${u} pagu berubah</b>, ${s} tetap.${pre.ndet!=null?`<br>Nama hierarki (program/kegiatan/KRO/RO) terbaca untuk ${pre.items.filter(i=>i.L).length} akun, ${ln} baru/berubah.<br>Rincian belanja terbaca: <b>${pre.ndet}</b> baris, ${dn} akun rincian-nya baru/berubah.${pre.dmis?` <span class="er">⚠ ${pre.dmis} akun jumlah rinciannya tidak sama dengan pagu akun.</span>`:' <span class="ok">✓ jumlah rincian sesuai pagu di semua akun</span>'}`:''}<br>Total pagu file: <b>${rp(pre.items.reduce((x,i)=>x+i.p,0))}</b>${pre.alok?(pre.items.reduce((x,i)=>x+i.p,0)===pre.alok?' <span class="ok">✓ sesuai alokasi di PDF</span>':`<br><span class="er">⚠ Tidak sama dengan alokasi di PDF (${rp(pre.alok)}). Periksa sebelum menerapkan.</span>`):''}</p>
    ${pre.parts?'<ul>'+pre.parts.map(x=>`<li><b>${esc(x.n)}</b>: ${x.c} akun, pagu ${rp(x.t)}${x.ok?' <span class="ok">✓</span>':' <span class="er">⚠ tidak sama dengan alokasi PDF</span>'}</li>`).join('')+'</ul>':''}
    <label><input type="checkbox" id="zero" checked> ${pre.sat?'Hapus item lama dari satker yang sama yang tidak ada di file ini (satker lain tidak disentuh)':'Hapus item lama yang tidak ada di file ini (data lama dibersihkan)'}</label><br><br>
    <button class="btn p" onclick="A.apply()">✅ Terapkan revisi</button> <button class="btn" onclick="A.cancel()">Batal</button></div>`}
  setTimeout(()=>{const f=$('fi');if(f)f.onchange=async()=>{const files=[...f.files];if(!files.length)return;
    const rd=x=>new Promise((ok,no)=>{const r=new FileReader();r.onload=e=>ok(e.target.result);r.onerror=()=>no(new Error('Gagal membaca '+x.name));r.readAsArrayBuffer(x)});
    try{const ps=[];for(const file of files){const ab=await rd(file);ps.push(/\.pdf$/i.test(file.name)?await parsePdf(ab,file.name):parse(ab,file.name))}
      pre=ps.length===1?ps[0]:mergePre(ps)}catch(x){pre=null;alert(x.message)}draw()}});
  return h}
A.cancel=()=>{pre=null;draw()};
A.apply=async()=>{
  const old=new Map(S.items.map(i=>[i.k,i])),ch=[],ops=[],nk=new Set(pre.items.map(i=>i.k)),mv=[];
  // transaksi berkode lama (tanpa prefix program) dipindah ke kode baru bila cocok tepat satu item
  S.trx.forEach(t=>{if(nk.has(t.k))return;const o0=old.get(t.k),s0=o0?itemSat(o0):'',c=pre.items.filter(i=>i.k.endsWith('.'+t.k)&&(!s0||i.k.startsWith(s0+'.')));if(c.length===1)mv.push({id:t.id,k:c[0].k})});
  const mvi=new Set(mv.map(m=>m.id));
  pre.items.forEach(i=>{const o=old.get(i.k),nd=i.d!==undefined?i.d:((o&&o.d)||[]),nl=i.L!==undefined?i.L:((o&&o.L)||null);
    if(!o)ch.push({k:i.k,u:i.u,a:0,b:i.p});else if(o.p!==i.p)ch.push({k:i.k,u:o.u,a:o.p,b:i.p});
    if(!o||o.p!==i.p||o.u!==i.u||dsig(o.d)!==dsig(nd)||lsig(o.L)!==lsig(nl)){const x={k:i.k,u:i.u,p:i.p,d:nd};if(nl)x.L=nl;ops.push(x)}});
  if($('zero').checked){const ks=new Set(pre.items.map(i=>i.k));
    const sats=pre.sat?[].concat(pre.sat):null,gone=S.items.filter(o=>!ks.has(o.k)&&(!sats||sats.includes(itemSat(o)))),gk=new Set(gone.map(o=>o.k)),nt=S.trx.filter(t=>gk.has(t.k)&&!mvi.has(t.id)).length;
    if(gone.length&&!confirm(gone.length+' item lama akan dihapus permanen.'+(nt?'\n⚠ '+nt+' transaksi realisasi terkait item itu akan kehilangan induk item (tetap tersimpan tapi tidak terhitung).':'')+'\nLanjutkan?'))return;
    gone.forEach(o=>{ch.push({k:o.k,u:o.u,a:o.p,b:0});ops.push({k:o.k,del:1})})}
  try{
    for(let i=0;i<ops.length;i+=400){const b=writeBatch(db);
      ops.slice(i,i+400).forEach(x=>{const r=doc(db,'items',kid(x.k));x.del?b.delete(r):b.set(r,x)});await b.commit()}
    for(let i=0;i<mv.length;i+=400){const b=writeBatch(db);
      mv.slice(i,i+400).forEach(m=>b.update(doc(db,'trx',m.id),{k:m.k}));await b.commit()}
    await addDoc(collection(db,'rev'),{f:pre.name,by:user.email,ts:serverTimestamp(),total:ch.length,c:ch.slice(0,500)});
    pre=null;tab='ring';draw();
    if(mv.length)alert(mv.length+' transaksi realisasi dipindahkan ke kode item baru.')
  }catch(e){alert('Gagal menyimpan: '+e.message)}};

A.clrRev=async()=>{if(!confirm('Hapus SEMUA riwayat revisi? Tidak bisa dibatalkan.'))return;
  try{const s=await getDocs(collection(db,'rev'));for(let i=0;i<s.docs.length;i+=400){const b=writeBatch(db);s.docs.slice(i,i+400).forEach(d=>b.delete(d.ref));await b.commit()}}catch(e){alert(e.message)}};
function vRev(){
  if(!S.rev.length)return '<div class="card empty"><div class="big">📭</div><p class="mu">Belum ada riwayat impor.</p></div>';
  return '<div class="card"><button class="btn d" onclick="A.clrRev()">🗑️ Hapus semua riwayat revisi</button></div>'+S.rev.map(r=>`<div class="card"><h2>🕘 ${r.ts?r.ts.toDate().toLocaleString('id-ID'):'…'} — ${esc(r.f)} <span class="mu">(${esc(r.by)})</span></h2>
  ${r.total>r.c.length?`<p class="mu">Menampilkan ${r.c.length} dari ${r.total} perubahan.</p>`:''}<div class="sc"><table>
  <tr><th>Kode</th><th>Uraian</th><th class="r">Pagu lama</th><th class="r">Pagu baru</th><th class="r">Selisih</th></tr>`+
  (r.c.map(c=>`<tr><td class="code">${esc(c.k)}</td><td>${esc(c.u)}</td><td class="r">${rp(c.a)}</td><td class="r">${rp(c.b)}</td><td class="r ${c.b-c.a<0?'er':'ok'}">${rp(c.b-c.a)}</td></tr>`).join('')||'<tr><td colspan="5" class="mu">Tidak ada perubahan.</td></tr>')+'</table></div></div>').join('')}


// ===== Akun Monev: rekap pelaksanaan kegiatan & monitoring output =====
const isM=()=>!!user&&(monev.emails||[]).some(e=>e.toLowerCase()===(user.email||'').toLowerCase());
const tcase=t=>t===t.toUpperCase()?t.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase()):t;
// "686239 · SEKRETARIAT BAWASLU ..." -> "Sekretariat Bawaslu ... (686239)"
const satNm=i=>{const s=i.L&&i.L.sk;if(!s)return satOf(i)||'-';const m=/^(\d+)\s*·\s*(.*)$/.exec(String(s));return m?tcase(m[2].trim())+' ('+m[1]+')':String(s)};
const bulanTxt=()=>new Date(cut+'T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
const ST_KEG=['Sudah Direalisasikan','Direalisasikan Tapi Tidak Maksimal','Belum Direalisasikan'];
const stCls={'Sudah Direalisasikan':'ok','Direalisasikan Tapi Tidak Maksimal':'wr','Belum Direalisasikan':'er'};
const stKeg=e=>e.r<=0?ST_KEG[2]:(e.p>0&&Math.round(e.r/e.p*10000)>=10000?ST_KEG[0]:ST_KEG[1]);
const byKode=(a,b)=>a.sat.localeCompare(b.sat,'id')||a.kode.localeCompare(b.kode,'id',{numeric:true});
const KF={s:'',st:'',q:''},OF={s:'',st:'',q:''};
const mSel=(lb,v,op,fn)=>`<label>${lb}<select onchange="${fn}this.value)"><option value="">Semua</option>${op.map(o=>`<option value="${esc(o)}" ${v===o?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`;
const mTxt=(fn,v)=>`<label>Cari<input type="search" placeholder="🔍 Kode / uraian…" value="${esc(v)}" oninput="${fn}this.value)"></label>`;
const mFilt=(F,fn,rows,sts)=>`<div class="card"><h2>🔎 Filter</h2><div class="mfl">${mSel('Satker',F.s,[...new Set(rows.map(r=>r.sat))].sort((a,b)=>a.localeCompare(b,'id')),fn+"('s',")}${mSel('Status',F.st,sts,fn+"('st',")}${mTxt(fn+"('q',",F.q)}</div></div>`;
const mPass=(F,r)=>(!F.s||r.sat===F.s)&&(!F.st||r.st===F.st)&&(!F.q||(r.kode+' '+r.u).toLowerCase().includes(F.q.trim().toLowerCase()));

// -- Rekap pelaksanaan kegiatan (level komponen / sub komponen) --
function kegAll(R0){
  const R=R0||real(),M=new Map();
  S.items.forEach(i=>{
    const h=H(i),m=KRE.exec(i.k),id=h.id.sb||h.id.kp,key=itemSat(i)+'|'+(id||i.k);let e=M.get(key);
    if(!e){const L=i.L||{};
      e={id:kid(key),ro:h.id.ro?kid(itemSat(i)+'_'+h.id.ro):'',sat:satNm(i),kode:m?[m[1].split('.')[2],m[2],m[3],m[4],m[5],m[6]].filter(Boolean).join('.'):i.k,u:(m&&(L.sb||L.kp))||i.u,p:0,r:0};M.set(key,e)}
    e.p+=i.p;e.r+=R[i.k]||0});
  return [...M.values()].map(e=>({...e,sisa:e.p-e.r,st:stKeg(e)})).sort(byKode)}
const kegRows=()=>kegAll().filter(r=>mPass(KF,r));
function kegSum(L){return ST_KEG.map(s=>{const x=L.filter(r=>r.st===s);return {s,n:x.length,p:x.reduce((a,r)=>a+r.p,0),r:x.reduce((a,r)=>a+r.r,0)}})}
function vKeg(){
  if(!S.items.length)return '<div class="card empty"><div class="big">🐷</div><h2 style="justify-content:center">Data anggaran belum ada</h2><p class="mu">Minta superadmin mengimpor RAB / FA Detail SAKTI.</p></div>';
  return mFilt(KF,'A.kf',kegAll(),ST_KEG)+'<div id="kegRes">'+kegBody()+'</div>'}
function kegBody(){
  const L=kegRows(),sm=kegSum(L),P=L.reduce((a,r)=>a+r.p,0),T=L.reduce((a,r)=>a+r.r,0),ic=['✅','⚠️','⏳'];
  return `<div class="stats">${sm.map((x,n)=>`<div class="st s${n+1}"><span class="ic">${ic[n]}</span><div class="k">${x.s}</div><div class="v">${x.n} kegiatan</div><div class="k">Pagu ${rp(x.p)}</div></div>`).join('')}
  <div class="st s4"><span class="ic">📈</span><div class="k">Serapan s.d. ${cut}</div><div class="v">${pct(T,P).toFixed(2)}%</div><div class="bar"><i style="width:${Math.min(100,pct(T,P))}%"></i></div></div></div>
  <div class="card"><div class="top"><h2>📋 Rekap Pelaksanaan Kegiatan TA ${esc(cut.slice(0,4))} <span class="chip">Posisi ${esc(bulanTxt())}</span></h2><button class="btn p" onclick="A.kegX()">⬇️ Unduh Excel</button></div>
  <p class="mu sm" style="margin:0 0 8px">Level komponen / sub komponen. Realisasi s.d. tanggal di bagian atas halaman (tanpa pajak, sama dengan menu Rekap Anggaran). Sudah = realisasi 100% · Direalisasikan Tapi Tidak Maksimal = &gt;0% dan &lt;100% · Belum = 0.</p>
  <div class="sc"><table><tr><th>No</th><th>Satker</th><th>Kode Anggaran</th><th>Uraian Kegiatan</th><th class="r">Pagu Revisi</th><th class="r">Realisasi</th><th class="r">%</th><th class="r">Sisa</th><th>Status</th></tr>`+
  (L.map((r,n)=>`<tr><td>${n+1}</td><td>${esc(r.sat)}</td><td class="code">${esc(r.kode)}</td><td>${esc(r.u)}</td><td class="r">${rp(r.p)}</td><td class="r">${rp(r.r)}</td><td class="r"><div class="pc"><span>${pct(r.r,r.p).toFixed(2)}%</span><i class="mb ${r.r>r.p?'o':''}"><b style="width:${Math.min(100,pct(r.r,r.p))}%"></b></i></div></td><td class="r ${r.sisa<0?'er':''}">${rp(r.sisa)}</td><td><span class="sbx ${stCls[r.st]}">${r.st}</span></td></tr>`).join('')||'<tr><td colspan="9" class="mu">Tidak ada data yang cocok dengan filter.</td></tr>')+
  (L.length?`<tr class="tot"><td></td><td></td><td></td><td>JUMLAH (${L.length} kegiatan)</td><td class="r">${rp(P)}</td><td class="r">${rp(T)}</td><td class="r">${pct(T,P).toFixed(2)}%</td><td class="r">${rp(P-T)}</td><td></td></tr>`:'')+`</table></div></div>
  <div class="card"><h2>🧮 Ringkasan Status Realisasi</h2><div class="sc"><table><tr><th>Status</th><th class="r">Jumlah Kegiatan</th><th class="r">Pagu</th><th class="r">Realisasi</th></tr>`+
  sm.map(x=>`<tr><td><span class="sbx ${stCls[x.s]}">${x.s}</span></td><td class="r">${x.n}</td><td class="r">${rp(x.p)}</td><td class="r">${rp(x.r)}</td></tr>`).join('')+
  `<tr class="tot"><td>Total</td><td class="r">${L.length}</td><td class="r">${rp(P)}</td><td class="r">${rp(T)}</td></tr></table></div></div>`}
A.kf=(f,v)=>{KF[f]=v;const e=$('kegRes');if(e)e.innerHTML=kegBody()};
const xlFmt=(ws,r0,r1,cols,z)=>{for(let r=r0;r<=r1;r++)cols.forEach(c=>{const x=ws[XLSX.utils.encode_cell({r,c})];if(x&&typeof x.v==='number')x.z=z})};
A.kegX=()=>{
  const L=kegRows(),sm=kegSum(L),P=L.reduce((a,r)=>a+r.p,0),T=L.reduce((a,r)=>a+r.r,0);
  const a1=[['REKAP PELAKSANAAN KEGIATAN TA '+cut.slice(0,4)+' (Posisi '+bulanTxt()+')'],['Level rekap: komponen/sub komponen. Realisasi = s.d. '+cut+' (tanpa pajak).'],
    ['Keterangan status: Sudah = realisasi 100% | Direalisasikan Tapi Tidak Maksimal = realisasi >0% dan <100% | Belum = realisasi 0'],
    ['No','Nama Satker','Kode Anggaran','Uraian Kegiatan','Pagu Revisi (Rp)','Realisasi (Rp)','% Realisasi','Sisa Anggaran (Rp)','Status'],
    ...L.map((r,n)=>[n+1,r.sat,r.kode,r.u,r.p,r.r,r.p>0?r.r/r.p:0,r.sisa,r.st]),['','','','JUMLAH (level komponen)',P,T,P>0?T/P:0,P-T,'']];
  const w1=XLSX.utils.aoa_to_sheet(a1);w1['!cols']=[5,30,24,62,17,17,11,17,34].map(wch=>({wch}));
  xlFmt(w1,4,a1.length-1,[4,5,7],'#,##0');xlFmt(w1,4,a1.length-1,[6],'0.00%');
  const a2=[['RINGKASAN STATUS REALISASI'],[],['Status','Jumlah Kegiatan','Pagu (Rp)','Realisasi (Rp)'],...sm.map(x=>[x.s,x.n,x.p,x.r]),['Total',L.length,P,T]];
  const w2=XLSX.utils.aoa_to_sheet(a2);w2['!cols']=[36,18,22,22].map(wch=>({wch}));xlFmt(w2,3,a2.length-1,[2,3],'#,##0');
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,w1,'Rekap Kegiatan');XLSX.utils.book_append_sheet(wb,w2,'Ringkasan');
  XLSX.writeFile(wb,'Rekap_Pelaksanaan_Kegiatan_TA'+cut.slice(0,4)+'.xlsx')};

// -- Monitoring output (per RO: target & realisasi volume diisi akun Monev, dibandingkan dengan serapan anggaran) --
const ST_OUT=['Tercapai','Berjalan','Belum ada capaian','Target belum diisi'],stOutCls={'Tercapai':'ok','Berjalan':'wr','Belum ada capaian':'er','Target belum diisi':'mu'};
const nf=n=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(n);
function outAll(){
  const R=real(),M=new Map(),O=new Map(S.output.map(o=>[o.id,o]));
  S.items.forEach(i=>{
    const h=H(i),m=KRE.exec(i.k);if(!m||!h.id.ro)return;
    const key=itemSat(i)+'_'+h.id.ro;let e=M.get(key);
    if(!e){const L=i.L||{},o=O.get(kid(key))||{};
      e={id:kid(key),sat:satNm(i),kode:m[1].split('.')[2]+'.'+h.cd.ro,u:L.ro||L.kr||i.u,kro:L.kr||'',p:0,r:0,tv:o.tv??'',sn:o.sn||'',rv:o.rv??'',ket:o.ket||''};M.set(key,e)}
    e.p+=i.p;e.r+=R[i.k]||0});
  return [...M.values()].map(e=>{const tv=+e.tv||0,rv=+e.rv||0,cp=tv>0?rv/tv*100:null,sp=pct(e.r,e.p);
    return {...e,tv,rv,cp,sp,st:tv<=0?ST_OUT[3]:rv>=tv?ST_OUT[0]:rv>0?ST_OUT[1]:ST_OUT[2],gap:cp!==null&&sp-cp>10}}).sort(byKode)}
const outRows=()=>outAll().filter(r=>mPass(OF,r));
function vOut(){
  if(!S.items.length)return '<div class="card empty"><div class="big">🐷</div><h2 style="justify-content:center">Data anggaran belum ada</h2><p class="mu">Minta superadmin mengimpor RAB / FA Detail SAKTI.</p></div>';
  return mFilt(OF,'A.of',outAll(),ST_OUT)+'<div id="outRes">'+outBody()+'</div>'}
function outBody(){
  const L=outRows(),ic=['✅','🔄','⏳','📝'];
  return `<div class="stats">${ST_OUT.map((s,n)=>`<div class="st s${n+1}"><span class="ic">${ic[n]}</span><div class="k">${s}</div><div class="v">${L.filter(r=>r.st===s).length} output</div></div>`).join('')}</div>
  <div class="card"><div class="top"><h2>🎯 Monitoring Output Kegiatan <span class="chip">${L.length} RO</span></h2><button class="btn p" onclick="A.outX()">⬇️ Unduh Excel</button></div>
  <p class="mu sm" style="margin:0 0 8px">Satu baris = satu Rincian Output (RO). Isi target dan realisasi volume lewat tombol ✏️; serapan anggaran dihitung otomatis s.d. ${esc(cut)}. Tanda ⚠️ muncul bila serapan melampaui capaian output lebih dari 10 poin.</p>
  <div class="sc"><table><tr><th>No</th><th>Satker</th><th>Kode RO</th><th>Uraian Output</th><th class="r">Pagu</th><th class="r">Serapan</th><th class="r">Target</th><th class="r">Realisasi</th><th class="r">Capaian</th><th>Status</th><th>Keterangan</th><th></th></tr>`+
  (L.map((r,n)=>`<tr><td>${n+1}</td><td>${esc(r.sat)}</td><td class="code">${esc(r.kode)}</td><td>${esc(r.u)}${r.kro&&r.kro!==r.u?`<br><span class="mu sm">${esc(r.kro)}</span>`:''}</td><td class="r">${rp(r.p)}</td><td class="r">${r.sp.toFixed(1)}%</td>`+
    `<td class="r">${r.tv>0?nf(r.tv)+' '+esc(r.sn):'-'}</td><td class="r">${r.tv>0?nf(r.rv)+' '+esc(r.sn):'-'}</td><td class="r">${r.cp===null?'-':`<div class="pc"><span>${r.cp.toFixed(1)}%</span><i class="mb"><b style="width:${Math.min(100,r.cp)}%"></b></i></div>`}</td>`+
    `<td><span class="sbx ${stOutCls[r.st]}">${r.st}</span>${r.gap?'<br><span class="wr sm">⚠️ serapan &gt; capaian</span>':''}</td><td class="sm">${esc(r.ket)}</td><td><button class="btn" data-id="${esc(r.id)}" onclick="A.outEd(this.dataset.id)" title="Isi target & realisasi">✏️</button></td></tr>`).join('')||'<tr><td colspan="12" class="mu">Tidak ada data yang cocok dengan filter.</td></tr>')+'</table></div></div>'}
A.of=(f,v)=>{OF[f]=v;const e=$('outRes');if(e)e.innerHTML=outBody()};
A.outEd=id=>{const r=outAll().find(x=>x.id===id);if(!r)return;
  modal(`<h2>🎯 Capaian output</h2><p class="mu sm" style="margin:0 0 10px"><b>${esc(r.kode)}</b> · ${esc(r.u)}<br>${esc(r.sat)}</p>
  <label>Target volume<input id="ot" type="number" min="0" step="any" inputmode="decimal" value="${esc(r.tv||'')}" placeholder="mis. 12"></label>
  <label>Satuan<input id="os" type="text" value="${esc(r.sn)}" placeholder="mis. Laporan, Kegiatan, Dokumen"></label>
  <label>Realisasi volume<input id="orv" type="number" min="0" step="any" inputmode="decimal" value="${esc(r.rv||'')}" placeholder="mis. 8"></label>
  <label>Keterangan<input id="ok" type="text" value="${esc(r.ket)}" placeholder="Opsional: kendala / catatan"></label>
  <div class="f" style="justify-content:flex-end;margin-top:8px"><button class="btn" onclick="A.cm()">Batal</button><button class="btn p" id="osv" data-id="${esc(id)}" onclick="A.outSv(this.dataset.id)">💾 Simpan</button></div>`)};
A.outSv=async id=>{if(!isM())return;const r=outAll().find(x=>x.id===id);if(!r)return;
  const tv=+$('ot').value||0,rv=+$('orv').value||0;
  if(tv<0||rv<0)return alert('Volume tidak boleh negatif.');
  if(tv>0&&!$('os').value.trim())return alert('Isi satuan output (mis. Laporan).');
  $('osv').disabled=true;
  try{await setDoc(doc(db,'output',id),{sat:r.sat,kode:r.kode,u:r.u,tv,rv,sn:$('os').value.trim(),ket:$('ok').value.trim(),by:user.email,ts:serverTimestamp()},{merge:true});closeM()}
  catch(e){$('osv').disabled=false;alert('Gagal menyimpan: '+e.message)}};
A.outX=()=>{
  const L=outRows(),a=[['MONITORING OUTPUT KEGIATAN TA '+cut.slice(0,4)+' (Posisi '+bulanTxt()+')'],['Serapan anggaran s.d. '+cut+' (tanpa pajak). Target dan realisasi volume diisi akun Monev.'],
    ['No','Nama Satker','Kode RO','Uraian Output','Pagu (Rp)','Realisasi Anggaran (Rp)','% Serapan','Target Volume','Realisasi Volume','Satuan','% Capaian Output','Status','Keterangan'],
    ...L.map((r,n)=>[n+1,r.sat,r.kode,r.u,r.p,r.r,r.p>0?r.r/r.p:0,r.tv||'',r.tv?r.rv:'',r.sn,r.cp===null?'':r.cp/100,r.st,r.ket])];
  const w=XLSX.utils.aoa_to_sheet(a);w['!cols']=[5,30,24,58,17,20,11,13,15,14,16,22,40].map(wch=>({wch}));
  xlFmt(w,3,a.length-1,[4,5],'#,##0');xlFmt(w,3,a.length-1,[6,10],'0.00%');
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,w,'Monitoring Output');XLSX.writeFile(wb,'Monitoring_Output_Kegiatan_TA'+cut.slice(0,4)+'.xlsx')};


// ===== Timeline kegiatan (diatur akun Monev) + peringatan keterlambatan =====
// Timeline = rentang bulan: mulai (bln) s.d. selesai (bln2); bln2 kosong = satu bulan. bln0/bln02 = rentang awal (tidak berubah).
// TL-PURE-START
const NMB=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const pad2=n=>String(n).padStart(2,'0');
const qOf=ym=>Math.floor((+ym.slice(5,7)-1)/3)+1;
const lastDay=ym=>new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
const blnTxt2=ym=>NMB[+ym.slice(5,7)-1]+' '+ym.slice(0,4);
const rngOf=(a,b)=>b&&b!==a?NMB[+a.slice(5,7)-1]+' – '+blnTxt2(b):blnTxt2(a);
const TL_ST=['Terlambat','Mendekati batas','Sesuai jadwal','Sedang berjalan','Selesai','Belum ada timeline'];
const tlCls={'Terlambat':'er','Mendekati batas':'wr','Sesuai jadwal':'bl','Sedang berjalan':'bl','Selesai':'ok','Belum ada timeline':'mu'};
const BATAS_HARI=5; // peringatan dimulai H-5 sebelum bulan SELESAI timeline berakhir
// r: {tl:mulai 'YYYY-MM' (kosong bila belum ada), tl2:selesai, r:realisasi, st:status rekap kegiatan}
function tlLevel(r){
  if(!r.tl)return TL_ST[5];
  if(r.st===ST_KEG[0])return TL_ST[4];
  if(r.r>0)return TL_ST[3];                       // sudah berjalan sebagian: tidak dianggap "belum dilaksanakan"
  const t=today(),ym=t.slice(0,7);
  if(ym>r.tl2)return TL_ST[0];
  if(ym===r.tl2&&lastDay(ym)-(+t.slice(8,10))<=BATAS_HARI)return TL_ST[1];
  return TL_ST[2]}
// Jendela perubahan: dari awal triwulan bulan mulai AWAL (bln0) sampai akhir triwulan bulan selesai AWAL (bln02).
const winStart=r=>r.bln0.slice(0,4)+'-'+pad2((qOf(r.bln0)-1)*3+1);
const winEnd=r=>r.bln02.slice(0,4)+'-'+pad2(qOf(r.bln02)*3);
const mons=(a,b)=>{const o=[];for(let m=+a.slice(5,7);m<=+b.slice(5,7);m++)o.push(a.slice(0,4)+'-'+pad2(m));return o};
// Pasangan [mulai,selesai] yang boleh: di dalam jendela, mulai<=selesai, bulan selesai bukan bulan lampau, dan berbeda dari yang sekarang.
function mvCombos(r){
  const now=today().slice(0,7),w=mons(winStart(r),winEnd(r)),o=[];
  w.forEach(a=>w.forEach(b=>{if(a<=b&&b>=now&&(a!==r.tl||b!==r.tl2))o.push([a,b])}));
  return o}
const mvOk=(r,a,b)=>mvCombos(r).some(([x,y])=>x===a&&y===b);
function tlMsg(r){
  const t=today(),ym=t.slice(0,7),sisa=lastDay(ym)-(+t.slice(8,10)),tw=qOf(r.bln02),
    geser=ym<=winEnd(r)?`Bila tidak dapat dilaksanakan, informasikan perubahan timeline ke admin monev (hanya boleh s.d. ${blnTxt2(winEnd(r))}, tidak boleh melewati triwulan ${tw}).`
      :`Triwulan ${tw} sudah berakhir sehingga timeline tidak dapat digeser. Segera laksanakan: berdampak pada RPD, realisasi triwulan, dan nilai IKPA.`;
  return r.lv===TL_ST[0]?`Batas akhir timeline (${blnTxt2(r.tl2)}) sudah terlewat dan kegiatan belum dilaksanakan. Segera laksanakan. ${geser}`
    :`Tinggal ${sisa} hari sebelum ${NMB[+ym.slice(5,7)-1]} berakhir (batas akhir timeline) dan kegiatan belum dilaksanakan. Segera laksanakan. ${geser}`}
const MON={jan:1,feb:2,peb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,agt:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
function parseBln(v,th){
  v=String(v??'').trim().toLowerCase();if(!v)return '';
  const m=/^(\d{4})-(\d{1,2})$/.exec(v);if(m)return m[1]===th&&+m[2]>=1&&+m[2]<=12?th+'-'+pad2(+m[2]):'';
  if(/^\d{1,2}$/.test(v))return +v>=1&&+v<=12?th+'-'+pad2(+v):'';
  const k=MON[v.slice(0,3)];return k?th+'-'+pad2(k):''}
// TL-PURE-END
const TA=()=>today().slice(0,4);
const TF={s:'',tw:'',st:'',q:''},TWS=['Triwulan I','Triwulan II','Triwulan III','Triwulan IV'];
const twTxt=r=>qOf(r.tl)===qOf(r.tl2)?TWS[qOf(r.tl)-1]:TWS[qOf(r.tl)-1]+' – '+TWS[qOf(r.tl2)-1].replace('Triwulan ','');
const fmtLog=v=>/^\d{4}-\d{2}$/.test(v||'')?blnTxt2(v):String(v||'');
const realNow=()=>{const m={};S.trx.forEach(t=>{if(inReal(t))m[t.k]=(m[t.k]||0)+t.a});return m};
function tlAll(){
  const T=new Map(S.timeline.map(x=>[x.id,x]));
  return kegAll(realNow()).map(r=>{const o=T.get(r.id)||{},tl=o.bln||'',tl2=tl?(o.bln2||tl):'',
    x={...r,tl,tl2,bln0:o.bln0||tl,bln02:o.bln02||o.bln0||tl,log:o.log||[]};x.lv=tlLevel(x);return x})}
const tlAlerts=()=>S.timeline.length?tlAll().filter(r=>r.lv===TL_ST[0]||r.lv===TL_ST[1]).sort((a,b)=>(a.lv===b.lv?0:a.lv===TL_ST[0]?-1:1)||a.tl2.localeCompare(b.tl2)||byKode(a,b)):[];

// Banner peringatan (semua peran kecuali Catat SPBY)
function tlBanner(){
  if(!user||isC()||(isM()&&tab==='tl'))return '';
  const L=tlAlerts();if(!L.length)return '';
  const n0=L.filter(r=>r.lv===TL_ST[0]).length,n1=L.length-n0;
  return `<div class="card tlw"><h2>⏰ Peringatan timeline kegiatan</h2>
  <p style="margin:0 0 8px"><b>${n0}</b> kegiatan melewati batas akhir timeline dan <b>${n1}</b> kegiatan tinggal ${BATAS_HARI} hari atau kurang sebelum batas akhir, tetapi <b>belum dilaksanakan</b>. Segera laksanakan.</p>
  ${L.slice(0,3).map(r=>`<p style="margin:3px 0" class="sm"><span class="sbx ${tlCls[r.lv]}">${r.lv}</span> ${esc(r.sat)} · ${esc(r.u)} <span class="mu">(${rngOf(r.tl,r.tl2)})</span></p>`).join('')}${L.length>3?`<p class="mu sm" style="margin:3px 0">…dan ${L.length-3} lainnya.</p>`:''}
  <button class="btn p" style="margin-top:6px" onclick="A.tlAl()">Lihat daftar</button></div>`}
A.tlAl=()=>{
  if(isM()){TF.st='Perlu tindakan';TF.s=TF.tw=TF.q='';A.go('tl');return}
  modal(`<h2>⏰ Kegiatan yang harus segera dilaksanakan</h2><div style="max-height:60vh;overflow:auto">`+tlAlerts().map(r=>`<div class="spc"><span class="sbx ${tlCls[r.lv]}">${r.lv}</span> <b>${esc(r.u)}</b><br><span class="mu sm">${esc(r.sat)} · ${esc(r.kode)} · timeline ${rngOf(r.tl,r.tl2)}</span><p class="sm" style="margin:6px 0 0">${esc(tlMsg(r))}</p></div>`).join('')+`</div><div class="f" style="justify-content:flex-end;margin-top:8px"><button class="btn p" onclick="A.cm()">Tutup</button></div>`)};

// Menu Timeline Kegiatan
const tlPass=r=>(!TF.s||r.sat===TF.s)&&(!TF.tw||(r.tl&&(i=>qOf(r.tl)<=i&&i<=qOf(r.tl2))(TWS.indexOf(TF.tw)+1)))
  &&(!TF.st||(TF.st==='Perlu tindakan'?(r.lv===TL_ST[0]||r.lv===TL_ST[1]):r.lv===TF.st))
  &&(!TF.q||(r.kode+' '+r.u).toLowerCase().includes(TF.q.trim().toLowerCase()));
function vTl(){
  if(!S.items.length)return '<div class="card empty"><div class="big">🐷</div><h2 style="justify-content:center">Data anggaran belum ada</h2><p class="mu">Minta superadmin mengimpor RAB / FA Detail SAKTI.</p></div>';
  const sats=[...new Set(kegAll().map(r=>r.sat))].sort((a,b)=>a.localeCompare(b,'id'));
  return `<div class="card"><div class="top"><h2>🗓️ Timeline Kegiatan TA ${TA()}</h2><div class="f"><button class="btn p" onclick="A.tlX()">⬇️ Unduh Excel</button><label class="btn">📥 Impor timeline<input type="file" accept=".xlsx,.xls,.csv" hidden onchange="A.tlImp(this.files[0]);this.value=''"></label></div></div>
  <p class="mu sm" style="margin:0">Timeline berupa <b>rentang bulan</b> (mulai s.d. selesai; boleh satu bulan atau lebih) sesuai rencana satker. Bisa massal: unduh Excel, isi kolom <b>Bulan Mulai</b> dan <b>Bulan Selesai</b>, lalu impor (hanya mengisi kegiatan yang belum punya timeline). Setelah ditetapkan, timeline <b>hanya dapat digeser di dalam triwulan</b> rentang awalnya, mengingat dampaknya pada RPD, realisasi triwulan, dan nilai IKPA. Peringatan muncul saat tinggal ${BATAS_HARI} hari sebelum <b>bulan selesai</b> berakhir, atau bulan selesai terlewat, dan kegiatan belum dilaksanakan (realisasi Rp0).</p></div>
  <div class="card"><h2>🔎 Filter</h2><div class="mfl">${mSel('Satker',TF.s,sats,"A.tf('s',")}${mSel('Triwulan',TF.tw,TWS,"A.tf('tw',")}${mSel('Status timeline',TF.st,['Perlu tindakan',...TL_ST],"A.tf('st',")}${mTxt("A.tf('q',",TF.q)}</div></div>
  <div id="tlRes">${tlBody()}</div>`}
A.tf=(f,v)=>{TF[f]=v;const e=$('tlRes');if(e)e.innerHTML=tlBody()};
function tlStrip(r){
  const th=r.tl?r.tl.slice(0,4):TA(),nw=today().slice(0,7),c=r.lv===TL_ST[0]?'late':r.lv===TL_ST[1]?'soon':r.lv===TL_ST[4]?'done':'';let h='';
  for(let m=1;m<=12;m++){const ym=th+'-'+pad2(m),inr=!!r.tl&&ym>=r.tl&&ym<=r.tl2,was=!!r.tl&&!inr&&ym>=r.bln0&&ym<=r.bln02;
    h+=`<i title="${NMB[m-1]}" class="${inr?'on '+c:''} ${was?'was':''} ${ym===nw?'now':''}">${'JFMAMJJASOND'[m-1]}</i>`}
  return `<div class="tls">${h}</div>`}
function tlBody(){
  const L=tlAll().filter(tlPass),n=s=>L.filter(r=>r.lv===s).length,
    cd=[['🚨',TL_ST[0],'Terlambat'],['⏰',TL_ST[1],`Mendekati batas (≤${BATAS_HARI} hari)`],['📝',TL_ST[5],TL_ST[5]],['✅',TL_ST[4],TL_ST[4]]];
  const act=r=>{const id=`data-id="${esc(r.id)}"`;if(!r.tl)return `<button class="btn p" ${id} onclick="A.tlSet(this.dataset.id)">Atur</button>`;
    const b=[];if(r.lv!==TL_ST[4])b.push(mvCombos(r).length?`<button class="btn" ${id} onclick="A.tlMv(this.dataset.id)" title="Ubah rentang dalam triwulan yang sama">↔️ Geser</button>`:`<button class="btn" disabled title="Tidak ada perubahan yang diizinkan (batas ${blnTxt2(winEnd(r))})">↔️ Geser</button>`);
    if(r.log.length)b.push(`<button class="btn" ${id} onclick="A.tlHist(this.dataset.id)" title="Riwayat perubahan">📜</button>`);return b.join(' ')};
  return `<div class="stats">${cd.map((c,i)=>`<div class="st s${i+1}"><span class="ic">${c[0]}</span><div class="k">${c[2]}</div><div class="v">${n(c[1])} kegiatan</div></div>`).join('')}</div>
  <div class="card"><h2>📅 Jadwal kegiatan <span class="chip">${L.length} kegiatan</span></h2><p class="mu sm" style="margin:0 0 8px">Kotak berwarna = bulan dalam rentang timeline, garis putus-putus = bulan rentang awal sebelum digeser, garis bawah = bulan berjalan. Status dihitung dari realisasi sampai hari ini dan batas akhir = bulan selesai.</p>
  <div class="sc"><table><tr><th>No</th><th>Satker</th><th>Kode</th><th>Uraian Kegiatan</th><th>Timeline</th><th class="r">Realisasi</th><th>Status</th><th>Aksi</th></tr>`+
  (L.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.sat)}</td><td class="code">${esc(r.kode)}</td><td>${esc(r.u)}</td><td>${tlStrip(r)}${r.tl?`<b>${rngOf(r.tl,r.tl2)}</b> <span class="mu sm">· ${twTxt(r)}</span>${r.bln0!==r.tl||r.bln02!==r.tl2?`<br><span class="mu sm">digeser dari ${rngOf(r.bln0,r.bln02)}</span>`:''}`:'<span class="mu sm">Belum ditetapkan</span>'}</td>`+
    `<td class="r">${pct(r.r,r.p).toFixed(1)}%<br><span class="mu sm">${rp(r.r)}</span></td><td><span class="sbx ${tlCls[r.lv]}">${r.lv}</span>${r.lv===TL_ST[0]||r.lv===TL_ST[1]?`<br><span class="sm ${tlCls[r.lv]}">${esc(tlMsg(r))}</span>`:''}</td><td style="white-space:nowrap">${act(r)}</td></tr>`).join('')||'<tr><td colspan="8" class="mu">Tidak ada data yang cocok dengan filter.</td></tr>')+'</table></div></div>'}

const tlRow=id=>tlAll().find(x=>x.id===id);
const blnOpt=(l,sel)=>l.map(ym=>`<option value="${ym}" ${ym===sel?'selected':''}>${blnTxt2(ym)}</option>`).join('');
// Jaga bulan selesai tidak lebih awal dari bulan mulai
A.tlSync=()=>{const a=$('tlm').value,e=$('tlm2');if(e.value<a){const o=[...e.options].find(x=>x.value>=a);if(o)e.value=o.value}};
A.tlSet=id=>{const r=tlRow(id);if(!r||r.tl)return;const th=TA(),all=NMB.map((_,i)=>th+'-'+pad2(i+1)),nw=today().slice(0,7);
  modal(`<h2>🗓️ Tetapkan timeline</h2><p class="mu sm" style="margin:0 0 10px"><b>${esc(r.kode)}</b> · ${esc(r.u)}<br>${esc(r.sat)}</p>
  <label>Bulan mulai<select id="tlm" onchange="A.tlSync()">${blnOpt(all,nw)}</select></label>
  <label>Bulan selesai (sama dengan bulan mulai bila hanya satu bulan)<select id="tlm2">${blnOpt(all,nw)}</select></label>
  <p class="mu sm">Setelah ditetapkan, timeline hanya dapat digeser di dalam triwulan rentang awal ini.</p>
  <div class="f" style="justify-content:flex-end"><button class="btn" onclick="A.cm()">Batal</button><button class="btn p" id="tlb" data-id="${esc(id)}" onclick="A.tlSv(this.dataset.id)">💾 Simpan</button></div>`)};
A.tlSv=async id=>{if(!isM())return;const r=tlRow(id);if(!r||r.tl)return;const a=$('tlm').value,b=$('tlm2').value;
  if(!/^\d{4}-\d{2}$/.test(a)||!/^\d{4}-\d{2}$/.test(b))return;
  if(b<a)return alert('Bulan selesai tidak boleh lebih awal dari bulan mulai.');
  $('tlb').disabled=true;
  try{await setDoc(doc(db,'timeline',id),{sat:r.sat,kode:r.kode,u:r.u,bln:a,bln2:b,bln0:a,bln02:b,log:[],by:user.email,ts:serverTimestamp()});closeM()}
  catch(e){$('tlb').disabled=false;alert('Gagal menyimpan: '+e.message)}};
A.tlMv=id=>{const r=tlRow(id);if(!r||!r.tl)return;const C=mvCombos(r);if(!C.length)return;
  const w=mons(winStart(r),winEnd(r)),now=today().slice(0,7),eo=w.filter(m=>m>=now),de=eo.includes(r.tl2)?r.tl2:eo[0];
  modal(`<h2>↔️ Geser timeline</h2><p class="mu sm" style="margin:0 0 10px"><b>${esc(r.kode)}</b> · ${esc(r.u)}<br>${esc(r.sat)}<br>Timeline saat ini: <b>${rngOf(r.tl,r.tl2)}</b> · rentang awal: ${rngOf(r.bln0,r.bln02)}</p>
  <label>Bulan mulai<select id="tlm" onchange="A.tlSync()">${blnOpt(w,r.tl)}</select></label>
  <label>Bulan selesai<select id="tlm2">${blnOpt(eo,de)}</select></label>
  <label>Alasan perubahan<input id="tla" type="text" placeholder="mis. menunggu undangan / kendala jadwal narasumber"></label>
  <label>Disampaikan oleh (nama / satker)<input id="tlo" type="text" placeholder="mis. Sekretariat Bawaslu Kab. Lingga"></label>
  <p class="wr sm">Perubahan hanya boleh di dalam ${blnTxt2(winStart(r))} s.d. ${blnTxt2(winEnd(r))}. Tidak boleh melewati triwulan karena memengaruhi RPD, realisasi triwulan, dan nilai IKPA.</p>
  <div class="f" style="justify-content:flex-end"><button class="btn" onclick="A.cm()">Batal</button><button class="btn p" id="tlb" data-id="${esc(id)}" onclick="A.tlMvSv(this.dataset.id)">💾 Simpan perubahan</button></div>`)};
A.tlMvSv=async id=>{if(!isM())return;const r=tlRow(id);if(!r||!r.tl)return;
  const a=$('tlm').value,b=$('tlm2').value,al=$('tla').value.trim(),oleh=$('tlo').value.trim();
  if(!mvOk(r,a,b))return alert(`Perubahan tidak diizinkan. Rentang harus berbeda dari yang sekarang, berada di dalam ${blnTxt2(winStart(r))} s.d. ${blnTxt2(winEnd(r))}, bulan mulai tidak setelah bulan selesai, dan bulan selesai bukan bulan yang sudah lewat.`);
  if(!al||!oleh)return alert('Isi alasan perubahan dan pihak yang menginformasikan.');
  $('tlb').disabled=true;
  try{await updateDoc(doc(db,'timeline',id),{bln:a,bln2:b,log:[...r.log,{dari:rngOf(r.tl,r.tl2),ke:rngOf(a,b),al,oleh,by:user.email,t:Date.now()}],by:user.email,ts:serverTimestamp()});closeM()}
  catch(e){$('tlb').disabled=false;alert('Gagal menyimpan: '+e.message)}};
A.tlHist=id=>{const r=tlRow(id);if(!r)return;
  modal(`<h2>📜 Riwayat timeline</h2><p class="mu sm" style="margin:0 0 8px">${esc(r.u)}<br>Rentang awal: <b>${rngOf(r.bln0,r.bln02)}</b></p><div style="max-height:50vh;overflow:auto">`+
    r.log.map(e=>`<div class="spc"><b>${esc(fmtLog(e.dari))} → ${esc(fmtLog(e.ke))}</b><br><span class="sm">${esc(e.al)}</span><br><span class="mu sm">Disampaikan oleh ${esc(e.oleh)} · dicatat ${esc(String(e.by||'').split('@')[0])}, ${new Date(e.t).toLocaleString('id-ID')}</span></div>`).join('')+
    `</div><div class="f" style="justify-content:flex-end;margin-top:8px"><button class="btn p" onclick="A.cm()">Tutup</button></div>`)};

A.tlX=()=>{
  const L=tlAll().filter(tlPass),a=[['TIMELINE KEGIATAN TA '+TA()],['Isi kolom "Bulan Mulai" dan "Bulan Selesai" (nama bulan atau angka 1-12; Bulan Selesai kosong = sama dengan Bulan Mulai) lalu impor di menu Timeline Kegiatan. Impor hanya mengisi kegiatan yang belum punya timeline.'],
    ['No','Nama Satker','Kode Anggaran','Uraian Kegiatan','Bulan Mulai','Bulan Selesai','Triwulan','Pagu Revisi (Rp)','Realisasi (Rp)','% Realisasi','Status Timeline'],
    ...L.map((r,i)=>[i+1,r.sat,r.kode,r.u,r.tl?NMB[+r.tl.slice(5,7)-1]:'',r.tl?NMB[+r.tl2.slice(5,7)-1]:'',r.tl?twTxt(r):'',r.p,r.r,r.p>0?r.r/r.p:0,r.lv])];
  const w=XLSX.utils.aoa_to_sheet(a);w['!cols']=[5,30,24,62,14,14,16,17,17,11,20].map(wch=>({wch}));
  xlFmt(w,3,a.length-1,[7,8],'#,##0');xlFmt(w,3,a.length-1,[9],'0.00%');
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,w,'Timeline');XLSX.writeFile(wb,'Timeline_Kegiatan_TA'+TA()+'.xlsx')};
A.tlImp=async f=>{
  if(!f||!isM())return;
  try{
    const wb=XLSX.read(await f.arrayBuffer(),{type:'array'}),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''}),
      hi=rows.findIndex(r=>r.some(c=>/^kode anggaran$/i.test(String(c).trim())));
    if(hi<0)return alert('Kolom "Kode Anggaran" tidak ditemukan. Gunakan berkas hasil Unduh Excel atau template.');
    const Hd=rows[hi].map(c=>String(c).trim().toLowerCase()),ci=n=>Hd.findIndex(c=>c.startsWith(n)),cs=ci('nama satker'),ck=ci('kode anggaran'),
      cb=ci('bulan mulai')>=0?ci('bulan mulai'):ci('bulan timeline'),ce=ci('bulan selesai');
    if(cs<0||cb<0)return alert('Kolom "Nama Satker" dan "Bulan Mulai" wajib ada.');
    const all=tlAll(),mp=new Map(all.map(r=>[r.sat+'|'+r.kode,r])),mk=new Map(),th=TA(),W=[];let ada=0,kosong=0,salah=0,tak=0;
    all.forEach(r=>mk.set(r.kode,[...(mk.get(r.kode)||[]),r]));
    rows.slice(hi+1).forEach(x=>{const kd=String(x[ck]).trim();if(!kd)return;
      if(!String(x[cb]).trim()){kosong++;return}
      let r=mp.get(String(x[cs]).trim()+'|'+kd);if(!r){const c=mk.get(kd);if(c&&c.length===1)r=c[0]}   // nama satker beda tulisan: cocokkan lewat kode bila unik
      if(!r){tak++;return}
      const a=parseBln(x[cb],th),b=ce>=0&&String(x[ce]).trim()?parseBln(x[ce],th):a;
      if(!a||!b||b<a){salah++;return}
      if(r.tl){ada++;return}
      W.push([r,a,b])});
    const info=`Sudah punya timeline (dilewati): ${ada}\nBulan mulai kosong: ${kosong}\nBulan tidak dikenali / bukan tahun ${th} / selesai sebelum mulai: ${salah}\nBaris tidak cocok dengan data aplikasi: ${tak}`;
    if(!W.length)return alert('Tidak ada timeline baru yang diimpor.\n'+info);
    if(!confirm(`Impor ${W.length} timeline baru?\n${info}\n\nSetelah tersimpan, timeline hanya dapat digeser di dalam triwulan rentang awalnya.`))return;
    for(let i=0;i<W.length;i+=400){const b=writeBatch(db);
      W.slice(i,i+400).forEach(([r,a,z])=>b.set(doc(db,'timeline',r.id),{sat:r.sat,kode:r.kode,u:r.u,bln:a,bln2:z,bln0:a,bln02:z,log:[],by:user.email,ts:serverTimestamp()}));
      await b.commit()}
    alert(`${W.length} timeline berhasil diimpor.`)
  }catch(e){alert('Gagal impor: '+e.message)}};


// ===== Rekap Laporan: pelaksanaan kegiatan + timeline + output dalam satu tabel (akun Monev) =====
const LF={s:'',sp:'',stl:'',so:'',q:''};
function lapAll(){
  const O=new Map(outAll().map(o=>[o.id,o])),T=new Map(tlAll().map(t=>[t.id,t]));
  return kegAll().map(k=>{const t=T.get(k.id)||{};return {...k,tl:t.tl||'',tl2:t.tl2||'',lv:t.lv||TL_ST[5],o:O.get(k.ro)||null}})}
const lapPass=r=>(!LF.s||r.sat===LF.s)&&(!LF.sp||r.st===LF.sp)&&(!LF.stl||r.lv===LF.stl)&&(!LF.so||(r.o&&r.o.st===LF.so))
  &&(!LF.q||(r.kode+' '+r.u).toLowerCase().includes(LF.q.trim().toLowerCase()));
function vLap(){
  if(!S.items.length)return '<div class="card empty"><div class="big">🐷</div><h2 style="justify-content:center">Data anggaran belum ada</h2><p class="mu">Minta superadmin mengimpor RAB / FA Detail SAKTI.</p></div>';
  const sats=[...new Set(kegAll().map(r=>r.sat))].sort((a,b)=>a.localeCompare(b,'id'));
  return `<div class="card"><h2>🔎 Filter</h2><div class="mfl">${mSel('Satker',LF.s,sats,"A.lf('s',")}${mSel('Status pelaksanaan',LF.sp,ST_KEG,"A.lf('sp',")}${mSel('Status timeline',LF.stl,TL_ST,"A.lf('stl',")}${mSel('Status output',LF.so,ST_OUT,"A.lf('so',")}${mTxt("A.lf('q',",LF.q)}</div></div><div id="lapRes">${lapBody()}</div>`}
A.lf=(f,v)=>{LF[f]=v;const e=$('lapRes');if(e)e.innerHTML=lapBody()};
const lapCnt=(L,key,list)=>list.map(s=>[s,L.filter(x=>key(x)===s).length]);
function lapSum(L){
  const ros=[...new Map(L.filter(r=>r.o).map(r=>[r.o.id,r.o])).values()];
  return [['Pelaksanaan Kegiatan',lapCnt(L,r=>r.st,ST_KEG),stCls,'kegiatan'],['Timeline',lapCnt(L,r=>r.lv,TL_ST),tlCls,'kegiatan'],['Output (per RO)',lapCnt(ros,o=>o.st,ST_OUT),stOutCls,'RO']]}
const lapOut=o=>o?`<div class="sm"><span class="code">${esc(o.kode)}</span><br>${o.tv>0?nf(o.rv)+' / '+nf(o.tv)+' '+esc(o.sn):'target belum diisi'}${o.cp!==null?' · '+o.cp.toFixed(1)+'%':''}<br><span class="sbx ${stOutCls[o.st]}">${o.st}</span></div>`:'<span class="mu sm">-</span>';
function lapBody(){
  const L=lapAll().filter(lapPass),P=L.reduce((a,r)=>a+r.p,0),T=L.reduce((a,r)=>a+r.r,0);
  return `<div class="stats">`+lapSum(L).map(([t,rows,cl,u])=>`<div class="card" style="margin:0"><h2>${t}</h2><table>${rows.map(([s,n])=>`<tr><td><span class="sbx ${cl[s]}">${s}</span></td><td class="r"><b>${n}</b> <span class="mu sm">${u}</span></td></tr>`).join('')}</table></div>`).join('')+`</div>
  <div class="card"><div class="top"><h2>📑 Rekap Laporan TA ${esc(cut.slice(0,4))} <span class="chip">Posisi ${esc(bulanTxt())}</span></h2><button class="btn p" onclick="A.lapX()">⬇️ Unduh Excel</button></div>
  <p class="mu sm" style="margin:0 0 8px">Satu baris = satu kegiatan (komponen / sub komponen). Pelaksanaan dihitung s.d. ${esc(cut)}; status timeline dihitung dari realisasi sampai hari ini; output ditampilkan per RO sehingga kegiatan dalam RO yang sama menampilkan capaian output yang sama.</p>
  <div class="sc"><table><tr><th>No</th><th>Satker</th><th>Kode</th><th>Uraian Kegiatan</th><th class="r">Pagu</th><th class="r">Realisasi</th><th class="r">%</th><th>Pelaksanaan</th><th>Timeline</th><th>Output (RO)</th></tr>`+
  (L.map((r,n)=>`<tr><td>${n+1}</td><td>${esc(r.sat)}</td><td class="code">${esc(r.kode)}</td><td>${esc(r.u)}</td><td class="r">${rp(r.p)}</td><td class="r">${rp(r.r)}</td><td class="r">${pct(r.r,r.p).toFixed(2)}%</td><td><span class="sbx ${stCls[r.st]}">${r.st}</span></td>`+
    `<td>${r.tl?`<b class="sm">${rngOf(r.tl,r.tl2)}</b><br>`:''}<span class="sbx ${tlCls[r.lv]}">${r.lv}</span></td><td>${lapOut(r.o)}</td></tr>`).join('')||'<tr><td colspan="10" class="mu">Tidak ada data yang cocok dengan filter.</td></tr>')+
  (L.length?`<tr class="tot"><td></td><td></td><td></td><td>JUMLAH (${L.length} kegiatan)</td><td class="r">${rp(P)}</td><td class="r">${rp(T)}</td><td class="r">${pct(T,P).toFixed(2)}%</td><td></td><td></td><td></td></tr>`:'')+'</table></div></div>'}
A.lapX=()=>{
  const L=lapAll().filter(lapPass),P=L.reduce((a,r)=>a+r.p,0),T=L.reduce((a,r)=>a+r.r,0),Y=cut.slice(0,4);
  const a=[['REKAP LAPORAN MONEV TA '+Y+' (Posisi '+bulanTxt()+')'],['Pelaksanaan kegiatan s.d. '+cut+' (tanpa pajak) | Timeline & output sesuai data aplikasi saat ini.'],
    ['No','Nama Satker','Kode Anggaran','Uraian Kegiatan','Pagu Revisi (Rp)','Realisasi (Rp)','% Realisasi','Sisa Anggaran (Rp)','Status Pelaksanaan','Bulan Mulai','Bulan Selesai','Status Timeline','Kode RO','Uraian Output','Target Volume','Realisasi Volume','Satuan','% Capaian Output','Status Output'],
    ...L.map((r,i)=>{const o=r.o;return [i+1,r.sat,r.kode,r.u,r.p,r.r,r.p>0?r.r/r.p:0,r.sisa,r.st,r.tl?NMB[+r.tl.slice(5,7)-1]:'',r.tl?NMB[+r.tl2.slice(5,7)-1]:'',r.lv,
      o?o.kode:'',o?o.u:'',o&&o.tv?o.tv:'',o&&o.tv?o.rv:'',o?o.sn:'',o&&o.cp!==null?o.cp/100:'',o?o.st:'']}),
    ['','','','JUMLAH',P,T,P>0?T/P:0,P-T,'','','','','','','','','','','']];
  const w=XLSX.utils.aoa_to_sheet(a);w['!cols']=[5,30,24,58,17,17,11,17,32,13,13,18,22,40,12,12,12,14,20].map(wch=>({wch}));
  xlFmt(w,3,a.length-1,[4,5,7],'#,##0');xlFmt(w,3,a.length-1,[6,17],'0.00%');
  const sm=lapSum(L),b=[['RINGKASAN REKAP LAPORAN'],[]];
  sm.forEach(([t,rows,,u])=>{b.push([t,'Jumlah ('+u+')']);rows.forEach(([s,n])=>b.push([s,n]));b.push([])});
  const w2=XLSX.utils.aoa_to_sheet(b);w2['!cols']=[40,20].map(wch=>({wch}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,w,'Rekap Laporan');XLSX.utils.book_append_sheet(wb,w2,'Ringkasan');
  XLSX.writeFile(wb,'Rekap_Laporan_Monev_TA'+Y+'.xlsx')};
