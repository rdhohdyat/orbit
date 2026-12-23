# Sprint 2 · Undangan dan anggota

Baca [Workspace dan proyek](sprint-1-workspace-proyek.md) lebih dulu, terutama bagian izin.

## Perjalanan sebuah undangan

1. Owner mengisi email dan peran di `workspace-invitations.tsx`.
2. `invitations.service.ts` mengunci workspace, memeriksa peran, batas per jam, dan apakah orang itu sudah menjadi anggota.
3. Undangan disimpan bersama hash token. Setelah transaksi selesai, token aslinya dikirim lewat email.
4. Penerima membuka `/invitation?token=...`. Halaman ini bisa dibuka sebelum masuk, sehingga ia tahu undangan itu dari siapa.
5. Jika belum masuk, `invitation-return.ts` mengingat undangan selama ia membuat akun atau masuk.
6. Saat **Terima undangan** ditekan, undangan ditandai terpakai dan keanggotaan dibuat dalam satu transaksi.

## Konsep baru

### Memeriksa dan mengubah dalam satu perintah

Cara yang rawan: baca undangan, pastikan belum dipakai, lalu ubah statusnya. Dua permintaan bersamaan bisa sama-sama lolos pemeriksaan.

`InvitationsRepository.answer` menaruh semua syarat di perintah `UPDATE`:

```sql
UPDATE invitations SET status = 'accepted'
WHERE token_hash = ... AND email = ... AND status = 'pending' AND expires_at > ...
RETURNING workspace_id, role
```

Database hanya mengizinkan satu permintaan mengubah baris itu. Permintaan kedua tidak menemukan baris yang cocok.

### Membaca peran setelah mengunci

Bayangkan Owner menekan transfer dua kali, untuk dua orang berbeda. Jika peran dibaca sebelum kunci, keduanya terbaca sebagai Owner.

Karena itu `members.service.ts` mengunci workspace dulu, baru membaca peran di dalam transaksi yang sama. Permintaan kedua menunggu, lalu melihat bahwa pemanggilnya sudah menjadi Admin dan ditolak.

### Urutan transfer kepemilikan

Database memiliki aturan satu Owner per workspace lewat unique index parsial. Owner lama harus diturunkan lebih dulu. Urutan sebaliknya sempat menghasilkan dua Owner, sehingga ditolak database. Karena berada dalam satu transaksi, orang lain tidak pernah melihat keadaan tanpa Owner.

### Mencabut akses sampai tuntas

Mengeluarkan anggota tidak cukup dengan menghapus satu baris. `revokeAccess` juga:

- mengosongkan issue miliknya di proyek yang tidak bisa ia buka lagi;
- membatalkan undangan yang pernah ia kirim, agar ia tidak bisa kembali lewat email lain.

Keanggotaan proyeknya dihapus otomatis oleh foreign key `ON DELETE CASCADE`. Sesinya tidak perlu dihapus, karena API membaca keanggotaan dari database pada setiap permintaan.

### Batas yang tidak bisa dilewati

Batas login dihitung di memori, sedangkan batas undangan dihitung dari tabel `invitations`. Kirim ulang membuat baris baru, jadi ikut terhitung. Hitungannya tetap benar walau server dijalankan ulang, dan kunci workspace mencegah banyak permintaan bersamaan melewatinya.

## Batas yang diketahui

- Jika pengiriman email gagal, Orbit belum mencoba lagi. Pengelola bisa menekan **Kirim ulang**.
- Undangan hanya diingat di browser yang sama. Jika penerima membuat akun di perangkat lain, ia perlu membuka lagi tautan dari email.
- Undangan tidak muncul di dalam aplikasi, hanya lewat email.
