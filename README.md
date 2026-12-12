# RuzTools
1. `npm install` (butuh Node.js 20+ dan `ffmpeg` di PATH)
2. Siapkan database PostgreSQL kosong (`createdb ruztools`). Tabel dibuat otomatis dari `db/schema.sql`.
3. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` dan `APP_PASSWORD`.
4. Jalankan `npm start` atau `npm run dev`, lalu buka http://localhost:3000.

Masukkan nomor WhatsApp dalam format internasional, simpan, lalu minta kode pairing. Di ponsel, buka **Perangkat tertaut > Tautkan dengan nomor telepon** dan masukkan kode tersebut. Nomor harus akun WhatsApp/WhatsApp Business biasa, bukan nomor WhatsApp Cloud API.

Sesi tersimpan lokal di `data/wa-auth/` dan digunakan kembali saat server dijalankan lagi. Jangan membagikan atau mengunggah folder tersebut. Untuk memasangkan ulang, keluarkan perangkat dari WhatsApp, hentikan server, hapus folder itu, lalu jalankan server kembali.

Adapter WhatsApp Web memakai Baileys, yaitu integrasi tidak resmi yang tidak berafiliasi dengan WhatsApp dan dapat melanggar ketentuan layanan atau menyebabkan pembatasan akun. Gunakan hanya akun dan Saluran yang Anda kendalikan, serta jangan mengirim pesan massal. Anda harus menjadi admin Saluran untuk mengirim audio ke sana. Stiker animasi dibatasi 500 KB.
