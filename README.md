# RuzTools
1. `npm install` (butuh Node.js 20+ dan `ffmpeg` di PATH)
2. Siapkan database PostgreSQL kosong (`createdb ruztools`). Tabel dibuat otomatis dari `db/schema.sql`.
3. Salin `.env.example` menjadi `.env`, lalu isi `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `DATABASE_URL`. `WA_AUTH_DIR` opsional untuk menentukan folder sesi WhatsApp.
4. Jalankan `npm start` atau `npm run dev`, lalu buka http://localhost:3000.

Masukkan nomor WhatsApp dalam format internasional, simpan, lalu minta kode pairing. Di ponsel, buka **Perangkat tertaut > Tautkan dengan nomor telepon** dan masukkan kode tersebut. Nomor harus akun WhatsApp/WhatsApp Business biasa, bukan nomor WhatsApp Cloud API.

Sesi tersimpan di `data/wa-auth/` atau folder yang ditentukan `WA_AUTH_DIR`. Jangan membagikan atau mengunggah folder tersebut. Pada Vercel, folder default diarahkan ke `/tmp/ruztools-wa-auth` agar tidak menulis ke direktori deployment yang hanya-baca; `/tmp` bersifat sementara dan sesi dapat hilang saat function dimulai ulang. Untuk koneksi WhatsApp yang stabil, jalankan bot pada server always-on dengan disk persisten.

## Autentikasi

Atur `SUPABASE_URL` dan `SUPABASE_ANON_KEY` dari pengaturan API project Supabase. Jangan gunakan service role key di aplikasi ini. Di Supabase Auth, aktifkan konfirmasi email dan tambahkan URL `/login` serta `/reset-password` pada domain lokal dan produksi ke daftar **Redirect URLs**.

Pengguna mendaftar lewat `/register`, mengonfirmasi email, lalu masuk lewat `/login`. Reset password tersedia di `/forgot-password`. Dashboard berada di `/dashboard`; token diverifikasi oleh server pada setiap permintaan `/api`. Jalankan dengan Node.js 20 atau lebih baru. Untuk Vercel, tambahkan environment variables yang sama di pengaturan proyek. Database PostgreSQL harus dapat diakses dari deployment; sesi WhatsApp membutuhkan storage persisten dan runtime always-on untuk berfungsi andal.

Adapter WhatsApp Web memakai Baileys, yaitu integrasi tidak resmi yang tidak berafiliasi dengan WhatsApp dan dapat melanggar ketentuan layanan atau menyebabkan pembatasan akun. Gunakan hanya akun dan Saluran yang Anda kendalikan, serta jangan mengirim pesan massal. Anda harus menjadi admin Saluran untuk mengirim audio ke sana. Stiker animasi dibatasi 500 KB.

## Identitas dan watermark stiker

Editor pada dashboard memberi preview watermark dan baris identitas detail, ekspor WEBP, serta pengiriman stiker dengan pengaturan yang disimpan per akun di PostgreSQL. Pengiriman langsung menyisipkan identitas paket ke payload EXIF WEBP WhatsApp (`sticker-pack-id`, `sticker-pack-name`, `sticker-pack-publisher`, dan `emojis`); nama creator disimpan terpisah sebagai publisher agar tidak terduplikasi. Klien WhatsApp tetap dapat memilih untuk tidak menampilkannya pada stiker satuan. Tanda `© Creator` dirender ke gambar saat mengirim jika opsinya aktif.

Dashboard dapat membuat APK Android yang dapat dipasang langsung atau mengekspor project Android Studio dari 3–30 gambar statis. APK menggunakan `contents.json` dan alur aplikasi paket Android WhatsApp, dengan nama paket dan publisher sebagai metadata paket. Pasang APK di perangkat Android, buka aplikasinya, lalu tambahkan paket melalui tombol yang tersedia. WhatsApp tidak menyediakan field metadata standar untuk menampilkan atribusi atau copyright terpisah; teks tersebut tidak dijamin muncul di panel detail. Format dan batas mengikuti [panduan resmi WhatsApp Stickers Android](https://github.com/WhatsApp/stickers/blob/main/Android/README.md). Project template menyertakan lisensi BSD resmi di `android/LICENSE`.
