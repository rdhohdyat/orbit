# Sprint 4 · Otomatisasi kartu dan review

Kartu mengikuti aktivitas GitHub. Bagian ini melanjutkan [Webhook dan worker](sprint-3-webhook.md). Checks dan QA dijelaskan di [catatan berikutnya](sprint-4-checks-qa.md).

## Perjalanan satu push

1. `webhook-payload.ts` mengambil bagian yang perlu: branch, commit, pelaku, dan waktunya.
2. `webhook-processor.ts` membuka transaksi, lalu menautkan branch ke issue.
3. `kanban-automation.service.ts` mengunci proyek dan mengumpulkan kondisi saat ini.
4. `automation-rules.ts` memutuskan apakah kartu berpindah, beserta alasannya.
5. `issue-moves.service.ts` memindahkan kartu dan mencatat riwayatnya.

Jika satu langkah gagal, semuanya dibatalkan dan webhook dicoba lagi nanti.

## Kapan kartu berpindah

| Kejadian                                                        | Dari        | Ke          |
| --------------------------------------------------------------- | ----------- | ----------- |
| Push ke branch issue, selain branch utama                       | Todo        | In Progress |
| PR dibuka, dibuka kembali, keluar dari Draft, atau diminta lagi | In Progress | Review      |
| Peninjau meminta perubahan                                      | Review      | In Progress |

Kartu tetap di tempatnya jika otomatisasi mati, pelakunya bukan anggota proyek, ada dua PR aktif, atau seseorang sudah memindahkannya setelah kejadian itu.

## Konsep baru

### Aturan sebagai fungsi biasa

`decideMove` hanya menerima data dan mengembalikan keputusan. Fungsi ini tidak mengenal database atau GitHub, jadi puluhan kombinasi bisa diuji dalam hitungan milidetik. Service di sekitarnya bertugas mengumpulkan data dan menjalankan hasilnya.

Pola ini sering disebut _functional core, imperative shell_. Pakai saat aturannya bercabang banyak.

### Satu jalur untuk memindahkan kartu

Papan dan otomatisasi memanggil fungsi `apply` yang sama. Aturan status, urutan kartu, dan riwayat tidak perlu ditulis dua kali, jadi keduanya tidak bisa berbeda.

### Percayai kondisi sekarang, bukan pesannya

Pesan webhook bisa datang terlambat. Pesan "revisi diminta" yang tertunda sejam mungkin sudah tidak berlaku. Karena itu pesan hanya menjadi pemicu, sedangkan status PR dan hasil review diambil lagi dari GitHub.

Pesan PR juga bisa mendahului pesan push. Setelah push memindahkan kartu ke In Progress, `decideAfterPush` memeriksa apakah PR-nya sudah siap, lalu melanjutkannya ke Review.

### `now()` berhenti selama transaksi

Di PostgreSQL, `now()` berisi waktu transaksi dimulai. Dua catatan dalam satu transaksi mendapat waktu yang sama, sehingga urutannya di riwayat menjadi acak. `clock_timestamp()` memberikan waktu yang sebenarnya. Tes menemukan masalah ini.

### Alasan juga bisa membocorkan data

Alasan otomatis menyebut nama branch dan nomor PR. Riwayat status terlihat oleh semua anggota proyek, sedangkan repositorinya mungkin tidak. Karena itu `listTransitions` mengosongkan alasan dari GitHub bagi yang tidak punya izin baca.

## Batas yang diketahui

- Branch harus memuat kode issue. Kode yang hanya ada di pesan commit menautkan commit, tetapi tidak memindahkan kartu.
- Peninjau juga harus anggota Orbit yang menautkan akun GitHub. Jika tidak, label Perlu revisi tetap tampil, tetapi kartunya tidak kembali.
- Sinkron ulang hanya memperbarui informasi, termasuk untuk pesan gagal yang dikerjakan lagi.
- Papan tidak berubah sendiri di layar. Datanya dimuat ulang saat jendela browser aktif lagi.
