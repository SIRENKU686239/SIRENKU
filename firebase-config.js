// Konfigurasi web app Firebase (publik; keamanan data diatur oleh Authentication + firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyDVqkY4grSL0gQjhis6OilRpgi6l62fgpc",
  authDomain: "sirenku-a6848.firebaseapp.com",
  projectId: "sirenku-a6848",
  storageBucket: "sirenku-a6848.firebasestorage.app",
  messagingSenderId: "903251601860",
  appId: "1:903251601860:web:13390226fb285878131c91"
};

// Login memakai NAMA PENGGUNA. Firebase tetap butuh email, jadi nama pengguna dipetakan ke email di bawah.
// Nama pengguna yang tidak terdaftar di sini otomatis dianggap  <nama>@DOMAIN  (mis. "bendahara" -> bendahara@sirenku.app).
export const DOMAIN = "sirenku.app";
export const akun = {
  superadmin: "provinsikepriperencanaan@gmail.com",  // akun lama, kata sandi tetap sama
  bendahara: "bendahara@sirenku.app",
  pengaju: "pengaju@sirenku.app",  // akun bersama untuk pengaju (hanya 1 orang pada satu waktu)
  catatspby: "catatspby@sirenku.app", // akun Catat SPBY (mengisi No. SPP)
  monev: "monev@sirenku.app" // akun Monev (cek pelaksanaan kegiatan & output kegiatan)
};

// Hak akses (mengacu ke akun di atas; harus sama dengan firestore.rules)
export const superadmin = { emails: [akun.superadmin] };
// Nomor WhatsApp bendahara: format 62xxxxxxxxxx, tanpa + dan tanpa 0 di depan.
export const bendahara = { emails: [akun.bendahara], wa: "628XXXXXXXXXX" };

// (Opsional) Nomor WhatsApp tiap pengguna agar info penolakan terkirim langsung ke pengaju. Format 62xxxxxxxxxx.
// Contoh: { superadmin: "6281234567890", budi: "6282111112222" }. Jika kosong, WhatsApp terbuka dan bendahara memilih kontaknya sendiri.
export const waAkun = {};

// Akun pengaju: hanya bisa mengajukan transaksi (selalu menunggu persetujuan bendahara).
export const pengaju = { emails: [akun.pengaju] };

// Akun Catat SPBY: mengisi No. SPP agar transaksi yang disetujui sah masuk realisasi.
export const catatspby = { emails: [akun.catatspby] };

// Akun Monev: melihat rekap pelaksanaan kegiatan dan memantau output kegiatan (hanya membaca anggaran; hanya mengisi capaian output).
export const monev = { emails: [akun.monev] };

// Penyimpanan data dukung (SPJ, undangan, dll.) ke Google Drive lewat Google Apps Script. Lihat drive-upload.gs.
// Isi url dengan alamat web app hasil Deploy (berakhiran /exec).
export const drive = { url: "" };

// Tautan absen online (menu Alat Bantu akun pengaju). Tambah satu objek per tautan. Tautan pertama ikut tercetak di Daftar Hadir.
// Contoh: export const absen = [{ nama: "Absen Kegiatan", url: "https://forms.gle/xxxx" }];
export const absen = [];
