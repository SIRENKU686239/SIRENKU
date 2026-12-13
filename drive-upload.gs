/**
 * SIRENKU - penerima unggahan data dukung ke Google Drive (Google Apps Script).
 *
 * CARA PASANG
 * 1. Buka https://script.google.com -> Proyek baru -> tempel seluruh isi file ini di Code.gs.
 * 2. Buat folder induk di Google Drive (mis. "SIRENKU - Data Dukung"), buka foldernya, salin ID dari URL
 *    (bagian setelah /folders/) lalu isi FOLDER_ID di bawah.
 * 3. Isi API_KEY dengan apiKey Firebase yang sama dengan di firebase-config.js.
 * 4. Deploy -> Penerapan baru -> Jenis: Aplikasi web.
 *      Jalankan sebagai: Saya (akun pemilik Drive)
 *      Yang memiliki akses: Siapa saja
 *    Izinkan akses Drive saat diminta. Salin URL web app (berakhiran /exec) ke firebase-config.js:
 *      export const drive = { url: "https://script.google.com/macros/s/XXXX/exec" };
 * 5. Setiap mengubah kode ini, pilih Deploy -> Kelola penerapan -> Edit -> Versi baru.
 * 6. Bagikan folder induk di Drive (akses Lihat) ke akun Google bendahara/superadmin agar tautan lampiran bisa dibuka.
 *
 * KEAMANAN: setiap unggahan wajib menyertakan token login Firebase. Skrip memverifikasinya ke Firebase
 * dan hanya menerima email yang ada di EMAIL_BOLEH.
 */
const FOLDER_ID = 'GANTI_DENGAN_ID_FOLDER_DRIVE';
const API_KEY = 'GANTI_DENGAN_apiKey_FIREBASE';
const EMAIL_BOLEH = ['pengaju@sirenku.app', 'bendahara@sirenku.app', 'provinsikepriperencanaan@gmail.com'];
const REFERER = '';              // isi mis. 'https://USERNAME.github.io/' hanya jika API key Firebase dibatasi per-referrer
const BAGIKAN_DENGAN_TAUTAN = false; // true = siapa pun yang punya tautan bisa melihat file (kurang aman)
const MAKS_BYTE = 12 * 1024 * 1024;

function doGet() { return out({ ok: true, info: 'SIRENKU upload aktif' }); }

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    const email = emailDariToken(b.idToken);
    if (!email || EMAIL_BOLEH.indexOf(email) < 0) return out({ ok: false, e: 'Tidak diizinkan' });
    if (!b.data || !b.name) return out({ ok: false, e: 'Data file kosong' });
    const bytes = Utilities.base64Decode(b.data);
    if (bytes.length > MAKS_BYTE) return out({ ok: false, e: 'File terlalu besar' });
    const root = DriveApp.getFolderById(FOLDER_ID);
    const folder = sub(sub(root, bersih(b.satker || 'Lainnya')), /^\d{4}-\d{2}$/.test(b.ym || '') ? b.ym : 'tanpa-bulan');
    const blob = Utilities.newBlob(bytes, b.mime || 'application/octet-stream', bersih(b.name));
    const file = folder.createFile(blob);
    if (BAGIKAN_DENGAN_TAUTAN) file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return out({ ok: true, id: file.getId(), url: file.getUrl() });
  } catch (err) {
    return out({ ok: false, e: String(err) });
  }
}

function emailDariToken(idToken) {
  if (!idToken) return '';
  const opt = { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true };
  if (REFERER) opt.headers = { Referer: REFERER };
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY, opt);
  const j = JSON.parse(r.getContentText());
  return j.users && j.users[0] && j.users[0].email ? String(j.users[0].email).toLowerCase() : '';
}
function sub(parent, nama) {
  const it = parent.getFoldersByName(nama);
  return it.hasNext() ? it.next() : parent.createFolder(nama);
}
function bersih(s) { return String(s).replace(/[\\\/:*?"<>|\r\n]+/g, '-').trim().slice(0, 120) || 'file'; }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
