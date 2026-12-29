# Rapor Pemain (SvelteKit + Turso)

Butuh Node 22.17 ke atas.

## Jalankan lokal
    npm install
    npm run dev
Tanpa .env, data masuk ke file local.db dan tidak perlu password.

## Deploy ke Vercel
1. Buat akun di turso.tech, buat database.
2. Salin Database URL dan buat token.
3. Push folder ini ke GitHub, lalu import di Vercel.
4. Isi Environment Variables di Vercel:
   - TURSO_DATABASE_URL
   - TURSO_AUTH_TOKEN
   - APP_PASSWORD (pakai yang panjang, tidak ada pembatas percobaan login)
5. Deploy. Tabel dibuat otomatis saat pertama dibuka.
