# Sprint 1 · Akun dan sesi

Baca [Sprint 0](sprint-0.md) lebih dulu, karena alur controller → service → repository dipakai lagi di sini.

## Perjalanan saat masuk

1. `login-form.tsx` memeriksa isian dengan `loginSchema`, lalu mengirimnya ke `/api/auth/login`.
2. `OriginGuard` memastikan permintaan datang dari web Orbit.
3. `AuthThrottlerGuard` memeriksa jumlah percobaan.
4. `ZodValidationPipe` memeriksa isian lagi. Pemeriksaan di browser bisa dilewati, jadi server tidak boleh memercayainya.
5. `auth.service.ts` mencocokkan password dan membuat sesi.
6. `auth.controller.ts` menaruh token sesi di cookie.

Setelah itu, `SessionGuard` membaca cookie pada setiap permintaan dan mencari sesinya di database.

## Konsep baru

### Guard

Guard berjalan sebelum controller dan menentukan apakah permintaan boleh lanjut. `OriginGuard` dan `SessionGuard` dipasang di `AppModule` untuk **semua** rute. Rute tanpa login harus ditandai `@Public()`. Jika seseorang lupa menandainya, rute itu tertutup, bukan terbuka.

### Password dan token disimpan berbeda

| Data     | Cara menyimpan | Alasan                                                                     |
| -------- | -------------- | -------------------------------------------------------------------------- |
| Password | Argon2id       | Password mudah ditebak. Hash yang lambat membuat penebakan massal mahal    |
| Token    | SHA-256        | Token acak 32 byte tidak mungkin ditebak, jadi hash yang cepat sudah cukup |

Keduanya tidak bisa dikembalikan ke bentuk asli dari isi database.

### Cookie sesi

- `httpOnly`: JavaScript di halaman tidak bisa membaca token.
- `SameSite=Lax`: cookie tidak ikut pada POST dari situs lain.
- `Secure`: cookie hanya dikirim lewat HTTPS. Aktif di production.

### Transaksi

Reset password melakukan empat hal: memakai token, mengganti password, menandai email terverifikasi, dan menghapus sesi. Semuanya berada dalam satu transaksi. Jika satu gagal, semuanya dibatalkan.

Repository menerima `executor`, yaitu transaksi yang sedang berjalan. Tanpa itu, kuerinya berjalan di luar transaksi.

### Dua permintaan bersamaan

Cara yang salah: baca token, periksa apakah sudah dipakai, lalu tandai. Dua permintaan bisa sama-sama membaca "belum dipakai".

`AccountTokensRepository.consume` memeriksa dan menandai dalam satu perintah `UPDATE ... WHERE used_at IS NULL`. PostgreSQL memastikan hanya satu yang berhasil.

### Tidak membocorkan email terdaftar

Daftar, lupa password, dan kirim ulang verifikasi selalu memberi jawaban yang sama. Saat email tidak dikenal, login tetap menghitung hash supaya waktunya mirip. Email dikirim di latar belakang karena alasan yang sama.

## Batas yang disengaja

- Hitungan percobaan disimpan di memori. Hitungannya kembali nol saat API dimulai ulang, dan perlu tempat bersama jika API berjalan lebih dari satu proses.
- Email yang gagal dikirim tidak dicoba ulang otomatis sampai pg-boss dipasang di Sprint 3. Pengguna bisa memintanya lagi.
- Sesi diperpanjang paling sering sekali sehari, supaya tidak menulis ke database pada setiap permintaan.

## Coba sendiri

1. Daftar di http://localhost:3000/register, lalu buka emailnya di http://localhost:8025.
2. Masuk di dua browser, ganti password di salah satunya, lalu muat ulang yang lain.
3. Hapus `@Public()` dari `HealthController`, jalankan `pnpm test`, dan lihat tes mana yang gagal.

## Pertanyaan

1. Mengapa JWT tidak cocok untuk aturan "langsung keluar dari semua perangkat"?
2. Mengapa pesan "email belum diverifikasi" baru muncul setelah password benar?
3. Apa yang terjadi jika sesi dihapus di luar transaksi reset password, lalu penghapusannya gagal?
