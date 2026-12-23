# 004 · Sesi disimpan di database

**Masalah.** Akses harus langsung berakhir saat pengguna keluar atau dikeluarkan dari workspace.

**Pilihan.** Token acak di cookie `httpOnly`, dan hash-nya di database. Bukan JWT. Dibangun pada Sprint 1.

**Alasan.** Menghapus satu baris langsung mencabut akses. JWT tetap berlaku sampai kedaluwarsa, kecuali ada daftar pencabutan tambahan.

**Konsekuensi.** Setiap permintaan memeriksa database. Karena cookie dikirim otomatis, permintaan yang mengubah data perlu perlindungan CSRF.
