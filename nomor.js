// Penomoran otomatis dokumen Alat Bantu. Urutan per jenis per tahun; nomor yang dibatalkan dipakai lagi (terkecil dulu).
// Firestore: nomor/{jenis}-{tahun} = {last, bebas[]} ; arsip/{jenis}-{tahun}-{n} = register dokumen.
export const KODE = { chk: 'CL', perj: 'KW-PD', hon: 'KW-HN' };
export const formatNo = (j, th, n) => `${String(n).padStart(3, '0')}/${KODE[j]}/${th}`;

export function buatNomor({ db, doc, collection, query, where, getDocs, runTransaction, serverTimestamp, sid }) {
  const cRef = (j, th) => doc(db, 'nomor', `${j}-${th}`);
  const aRef = id => doc(db, 'arsip', id);
  return {
    // lama = {nid, tok} bila form sudah punya nomor (cetak ulang): nomornya tetap, isinya diperbarui.
    simpan(j, th, isi, lama) {
      return runTransaction(db, async tx => {
        const meta = { ...isi, sid: sid(), ts: serverTimestamp() };
        if (lama && lama.nid && lama.nid.startsWith(`${j}-${th}-`)) {
          const s = await tx.get(aRef(lama.nid)), d = s.exists() ? s.data() : null;
          if (d && d.st === 'pakai' && d.tok === lama.tok) {
            tx.set(aRef(lama.nid), { ...d, ...meta });
            return { nid: lama.nid, tok: d.tok, no: d.no };
          }
        }
        const c = await tx.get(cRef(j, th)), v = c.exists() ? c.data() : {};
        const bebas = [...(v.bebas || [])].sort((a, b) => a - b);
        const last = v.last || 0;
        const n = bebas.length ? bebas.shift() : last + 1;
        const nid = `${j}-${th}-${n}`, no = formatNo(j, th, n), tok = Math.random().toString(36).slice(2);
        const s = await tx.get(aRef(nid)), d = s.exists() ? s.data() : null;
        if (d && d.st === 'pakai') throw new Error(`Nomor ${no} sudah terpakai di register. Periksa data penghitung nomor/${j}-${th}.`);
        tx.set(cRef(j, th), { last: Math.max(last, n), bebas, sid: sid() });
        tx.set(aRef(nid), { ...meta, j, th, n, no, tok, st: 'pakai', dulu: d ? [...(d.dulu || []), d.ket || ''] : [] });
        return { nid, tok, no };
      });
    },
    batal(nid) {
      return runTransaction(db, async tx => {
        const s = await tx.get(aRef(nid));
        if (!s.exists() || s.data().st !== 'pakai') return;
        const d = s.data(), c = await tx.get(cRef(d.j, d.th)), v = c.exists() ? c.data() : {};
        tx.set(aRef(nid), { ...d, st: 'batal', sid: sid(), ts: serverTimestamp() });
        tx.set(cRef(d.j, d.th), { last: v.last || d.n, bebas: [...new Set([...(v.bebas || []), d.n])], sid: sid() });
      });
    },
    async daftar(j) {
      const s = await getDocs(query(collection(db, 'arsip'), where('j', '==', j)));
      return s.docs.map(x => ({ nid: x.id, ...x.data() })).sort((a, b) => b.th - a.th || b.n - a.n);
    }
  };
}
