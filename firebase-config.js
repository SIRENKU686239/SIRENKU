// Konfigurasi web app Firebase (publik; keamanan data diatur oleh Authentication + firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyDVqkY4grSL0gQjhis6OilRpgi6l62fgpc",
  authDomain: "sirenku-a6848.firebaseapp.com",
  projectId: "sirenku-a6848",
  storageBucket: "sirenku-a6848.firebasestorage.app",
  messagingSenderId: "903251601860",
  appId: "1:903251601860:web:13390226fb285878131c91"
};

// Akun bendahara: email (harus sama dengan akun di Firebase Authentication) dan nomor WhatsApp (format 62xxxxxxxxxx, tanpa + atau 0 di depan).
export const bendahara = {
  emails: ["EMAIL_BENDAHARA@contoh.go.id"],
  wa: "628XXXXXXXXXX"
};

// Superadmin: satu-satunya akun yang boleh menghapus transaksi (email harus sama dengan di Firebase Authentication dan firestore.rules).
export const superadmin = {
  emails: ["provinsikepriperencanaan@gmail.com"]
};
