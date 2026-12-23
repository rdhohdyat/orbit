# Sprint 1 · Issue dan Kanban

Baca [Workspace dan proyek](sprint-1-workspace-proyek.md) lebih dulu.

## Perjalanan saat kartu digeser

1. `issue-board.tsx` menghitung kartu di atas dan di bawah tempat jatuh.
2. `issue-moves.tsx` meminta alasan jika kartu dikembalikan.
3. `useMoveIssue` di `lib/issues.ts` memindahkan kartu di layar lebih dulu, lalu mengirim `POST .../move`.
4. `ProjectAccessGuard` memastikan pengguna boleh membuka proyek itu.
5. `issue-moves.service.ts` membuka transaksi, mengunci proyek, dan memeriksa versi serta aturan perpindahan.
6. `board-position.ts` menghitung posisi baru.
7. Issue dan riwayatnya disimpan bersama.
8. Jika API menolak, web mengembalikan kartu ke tempat semula.

## Konsep baru

### State machine

Status tidak boleh berubah sembarangan. `issue-transitions.ts` berisi daftar perpindahan yang sah, dan selain itu ditolak. API memakainya untuk memeriksa, sedangkan web memakainya untuk mengisi menu. Aturannya hanya ditulis sekali.

### Mencegah perubahan saling menimpa

Budi dan Sari membuka issue yang sama. Budi menyimpan, lalu Sari menyimpan. Tanpa pengaman, tulisan Budi hilang tanpa ada yang tahu.

Karena itu setiap issue punya `version`. Pengguna mengirim versi yang ia lihat, dan perubahan hanya disimpan jika versinya masih sama:

```sql
UPDATE issues SET ..., version = 6 WHERE id = ... AND version = 5
```

Permintaan kedua tidak mengubah baris apa pun dan mendapat HTTP 409. Cara ini disebut _optimistic concurrency control_.

### Mengunci baris

`SELECT ... FOR UPDATE` membuat transaksi lain yang ingin mengunci baris yang sama menunggu. Orbit mengunci baris proyek sebelum mengubah issue. Manfaatnya:

- posisi tetangga tidak berubah saat posisi baru dihitung;
- penanggung jawab tidak bisa keluar dari proyek di tengah proses;
- proyek tidak bisa diarsipkan di tengah proses.

Versi dan kunci menyelesaikan masalah berbeda. Versi melindungi jeda panjang saat orang mengetik. Kunci melindungi beberapa milidetik saat server bekerja.

### Nomor issue tanpa kembar

`MAX(number) + 1` bisa dibaca dua permintaan sekaligus dan menghasilkan nomor yang sama. `takeIssueNumber` menaikkan penghitung di tabel proyek dan membaca hasilnya dalam satu perintah.

### Pembaruan optimistis di web

Kartu langsung pindah tanpa menunggu server, sehingga papan terasa cepat. Syaratnya, keadaan lama disimpan dulu agar bisa dikembalikan. Lihat `onMutate`, `onError`, dan `onSettled`.

### Bisa dipakai tanpa mouse

Menggeser kartu tidak bisa dilakukan dengan keyboard. Karena itu setiap kartu punya menu **Pindahkan**. Setelah kartu pindah kolom atau panel ditutup, fokus dikembalikan ke kartu yang sama.

## Batas yang diketahui

- Daftar issue dimuat sekaligus tanpa pembagian halaman, karena papan memerlukan semua kartunya. Ini perlu ditinjau jika satu proyek berisi ribuan issue.
- Issue yang dihapus tetap tersimpan di database, tetapi belum bisa dipulihkan lewat tampilan.
- Perubahan dari orang lain muncul setelah data dimuat ulang, misalnya saat pengguna kembali ke tab Orbit. Belum ada pembaruan langsung.

## Coba sendiri

1. Buka issue yang sama di dua tab. Ubah judul di tab pertama, lalu simpan perubahan di tab kedua.
2. Di `issue-transitions.ts`, tambahkan perpindahan dari `todo` ke `done`. Jalankan `pnpm build:contracts` dan `pnpm test`, lalu lihat tes yang gagal. Kembalikan setelahnya.
3. Jalankan `docker compose exec postgres psql -U orbit orbit -c "SELECT number, status, position, version FROM issues ORDER BY status, position"` sebelum dan sesudah menggeser kartu.

## Untuk proyek baru

Yang bisa ditiru: aturan bisnis sebagai fungsi biasa (`board-position.ts`), kolom `version` untuk data yang diubah bersama, dan filter yang disimpan di URL.
