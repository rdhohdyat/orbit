# Sprint 3 · Panel Development dan sinkron ulang

Lanjutan dari [Webhook dan worker](sprint-3-webhook.md). Untuk mencobanya, siapkan [GitHub App](../github-app.md).

## Perjalanan membuka tab Development

1. `issue-development.tsx` meminta `GET …/issues/:id/development`.
2. `ProjectAccessGuard` memeriksa bahwa pengguna boleh membuka proyek itu di Orbit.
3. `issue-development.service.ts` memastikan issue-nya ada di proyek itu.
4. `repository-connections.service.ts` memeriksa bahwa pengguna boleh membaca repositorinya di GitHub.
5. Setelah keduanya lolos, barulah branch, commit, dan PR diambil dari database.

## Konsep baru

### Data yang tidak boleh dilihat tidak pernah diambil

`read()` hanya memberikan ID koneksi jika pengguna boleh membaca repositorinya. Tanpa ID itu, service tidak bisa mencari tautannya, jadi judul PR tidak mungkin ikut terkirim karena lupa disaring.

Tes U-32 memeriksa sembilan alamat API sekaligus dan memastikan tidak satu pun menyebut judul rahasia atau nama repositorinya.

### Webhook saja tidak cukup

Pesan webhook bisa hilang, misalnya saat server mati. Sinkron ulang menutup celah itu dengan bertanya langsung ke GitHub:

- semua PR yang terbuka;
- PR yang berubah sejak sinkronisasi terakhir, sehingga PR yang sudah digabung ikut terbaca;
- event yang sebelumnya gagal, dikembalikan ke antrean;
- apakah Orbit masih punya akses ke repositorinya.

Penyimpanannya memakai fungsi yang sama dengan worker, jadi sinkron ulang berkali-kali tetap aman.

### Mencatat waktu sebelum mulai

`lastSyncedAt` diisi dengan waktu **mulai**, bukan selesai. Jika sebuah PR berubah saat sinkronisasi berjalan, perubahan itu masih terambil di sinkronisasi berikutnya. Ada juga jarak lima menit, karena jam server dan jam GitHub bisa sedikit berbeda.

### Bedakan setiap kondisi kosong

Layar kosong bisa berarti banyak hal, dan tindakan pengguna berbeda untuk masing-masing:

| Kondisi             | Yang ditampilkan                      |
| ------------------- | ------------------------------------- |
| Belum terhubung     | Tombol ke pengaturan, jika berhak     |
| Belum ada aktivitas | Cara menyebut kode issue              |
| Akses ditolak       | Alasannya, dan tombol untuk menautkan |
| Sinkronisasi gagal  | Peringatan bahwa datanya mungkin lama |

### Tab yang tidak membuang isian

Tab Detail tetap terpasang saat disembunyikan (`forceMount`). Jika dilepas, perubahan yang belum disimpan hilang ketika pengguna mengintip tab Development.

## Batas yang diketahui

- Sinkron ulang mengambil PR, bukan branch dan commit. Push yang webhook-nya tidak pernah sampai tidak bisa dipulihkan.
- Tab Development tidak berubah sendiri. Datanya dimuat ulang saat tab dibuka atau jendela browser kembali aktif.
- Hanya lima commit terbaru dan sepuluh branch yang ditampilkan.
- Reviewer yang tampil adalah yang masih diminta meninjau. Hasil review ditambahkan di [Sprint 4](sprint-4-otomatisasi.md). Checks ditambahkan di [catatan berikutnya](sprint-4-checks-qa.md).
