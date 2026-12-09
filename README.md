# Monitoring Anggaran (GitHub Pages + Firebase)

Pagu, realisasi s.d. tanggal tertentu, sisa anggaran, rincian transaksi, dan impor RAB / FA Detail SAKTI. Data tersimpan di Firestore dan tampil real-time untuk semua pengguna.

## A. Siapkan Firebase
1. Buka https://console.firebase.google.com → **Add project**.
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable**.
3. Tab **Users → Add user**: buat akun untuk tiap pengguna (tidak ada pendaftaran publik).
4. **Build → Firestore Database → Create database** (mode production, pilih region terdekat, mis. `asia-southeast2` Jakarta).
5. Tab **Rules**: tempel isi `firestore.rules` → **Publish**.
6. **Project settings (ikon roda gigi) → Your apps → Web (`</>`)** → daftarkan app → salin objek `firebaseConfig` ke `firebase-config.js`.

## B. Unggah ke GitHub
```bash
git init
git add .
git commit -m "Aplikasi monitoring anggaran"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```
Di GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Setiap `git push` ke `main` akan otomatis dipublikasikan di `https://USERNAME.github.io/NAMA-REPO/`.

## C. Izinkan domain di Firebase
**Authentication → Settings → Authorized domains → Add domain**: `USERNAME.github.io`.

## Catatan keamanan
- `firebaseConfig` memang publik; yang melindungi data adalah **Authentication + firestore.rules**. Jangan pakai mode "test" pada Firestore.
- Repo publik di GitHub aman selama tidak berisi file Excel anggaran asli. Jika repo bersifat privat, GitHub Pages memerlukan paket berbayar.
- Aturan saat ini: semua pengguna yang login boleh membaca dan menulis. Untuk membatasi peran (admin vs viewer), tambahkan custom claims atau koleksi `users` dan ubah `firestore.rules`.

## Struktur data Firestore
- `items/{kode}`: `{k, u, p}` (kode, uraian, pagu terbaru)
- `trx/{auto}`: `{d, k, n, a, by, ts}` (tanggal, kode item, keterangan, jumlah)
- `rev/{auto}`: `{f, by, ts, total, c[]}` (riwayat impor dan perubahan pagu)
