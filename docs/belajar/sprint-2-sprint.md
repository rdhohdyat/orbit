# Sprint 2 · Sprint dan laporan

Baca [Issue dan Kanban](sprint-1-issue-kanban.md) lebih dulu, terutama bagian mengunci baris.

## Perjalanan menutup sprint

1. Admin menekan **Tutup sprint**. `close-sprint.tsx` menyebut berapa issue yang akan kembali ke Backlog.
2. `sprints.service.ts` memeriksa peran, membuka transaksi, dan mengunci proyek.
3. Status akhir, kode, dan judul setiap issue disalin ke tabel `sprint_issues`.
4. Issue yang belum selesai dikembalikan ke Backlog dan dicatat di riwayat.
5. Issue dilepas dari sprint, lalu sprint menjadi `closed`.
6. Web membuka halaman laporan.

Jika satu langkah gagal, semuanya dibatalkan. Tidak akan ada sprint yang setengah tertutup.

## Konsep baru

### Menyalin data agar sejarah tidak berubah

Laporan harus tetap 4 dari 6 selesai, walau besok salah satu issue dibuka lagi, diganti judulnya, atau dihapus. Kalau laporan membaca tabel `issues`, angkanya ikut berubah.

Karena itu hasil akhirnya disalin saat sprint ditutup. Salinan seperti ini disebut _snapshot_. Lihat dua fungsi di `sprint-issues.repository.ts`: `listCurrent` membaca issue, sedangkan `listFinal` hanya membaca salinannya.

### Urutan langkah menentukan hasil

Salinan harus dibuat sebelum issue dipindahkan. Jika dibalik, laporan mencatat Backlog untuk semua issue yang belum selesai, padahal sebenarnya ada yang sudah sampai Review.

### Dua lapis pengaman untuk satu sprint aktif

`start` mengunci proyek lebih dulu, baru memeriksa sprint aktif. Dua permintaan bersamaan jadi berjalan bergantian, dan yang kedua ditolak dengan pesan yang jelas.

Unique index `sprints_one_active` adalah lapis kedua. Jika suatu hari ada kode baru yang lupa mengunci, database tetap menolak.

### Pengecualian ditulis terpisah

Aturan perpindahan melarang Review → Backlog, tetapi menutup sprint membutuhkannya. Melonggarkan `issue-transitions.ts` akan membuat pengguna bisa melakukannya juga dengan menggeser kartu.

Jadi pengecualiannya ada di satu tempat, `sprint-issue-mover.ts`, dan hanya dipanggil oleh sprint. Aturan untuk pengguna tidak berubah.

### Database ikut menjaga aturan

| Aturan                                             | Penjaganya                            |
| -------------------------------------------------- | ------------------------------------- |
| Satu issue hanya di satu sprint yang belum ditutup | Unique index `sprint_issues_one_open` |
| Issue dan sprint dari proyek yang sama             | Foreign key yang memuat `project_id`  |
| Tanggal selesai tidak sebelum tanggal mulai        | Check constraint                      |

### Status "sedang menyimpan" lintas halaman

Tes browser menemukan masalah dari Sprint 1: kartu dipindahkan di Backlog, lalu pengguna langsung membuka Board sebelum tersimpan. Board tidak tahu ada penyimpanan yang berjalan, sehingga perpindahan berikutnya memakai versi lama dan ditolak.

`useMoveIssue().isPending` hanya diketahui komponen yang memanggilnya. `useIsMutating` membaca semua penyimpanan yang sedang berjalan, dari halaman mana pun.

## Batas yang diketahui

- Sprint yang salah dibuat bisa diubah, tetapi belum bisa dihapus.
- Issue tidak bisa dikeluarkan dari sprint yang sedang berjalan. Issue yang dihapus ikut keluar dan tidak tercatat di laporan.
- Sprint tidak dimulai atau ditutup otomatis saat tanggalnya tiba.
