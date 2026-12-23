# Sprint 3 · Webhook dan worker

Lanjutan dari [Akun GitHub dan repositori](sprint-3-koneksi-github.md). Untuk mencobanya, siapkan [GitHub App](../github-app.md).

## Perjalanan satu push

1. Budi melakukan push ke `fix/TOK-42-payment-button`. GitHub mengirim `POST /api/webhooks/github`.
2. `webhooks.service.ts` memeriksa tanda tangan, mencatat event, dan membuat pekerjaan. GitHub langsung mendapat jawaban `202`.
3. `webhook-queue.ts` memberikan pekerjaan itu ke `webhook-processor.ts`.
4. Processor memastikan koneksinya masih aktif.
5. `development-links.service.ts` mencari kode issue, lalu menyimpan tautan ke TOK-42.

Langkah 1 dan 2 selesai dalam sekejap. Sisanya dikerjakan **worker**, yaitu proses di belakang layar.

## Konsep baru

### Mengapa tidak langsung dikerjakan

GitHub menunggu jawaban dalam waktu singkat. Jika Orbit memanggil API GitHub dulu, jawabannya bisa terlambat dan pengiriman dianggap gagal. Karena itu penerima hanya mencatat, dan pekerjaan berat dilakukan setelahnya.

### Tanda tangan dihitung dari byte asli

Alamat webhook terbuka untuk umum, tanpa login. Yang membuktikan pengirimnya adalah tanda tangan HMAC, dihitung dari isi pesan dan rahasia yang hanya diketahui GitHub dan Orbit.

JSON yang diurai lalu disusun lagi bisa berbeda satu spasi dari aslinya, dan tanda tangannya langsung tidak cocok. Karena itu `configure-app.ts` membiarkan isi rute ini tetap berupa byte.

### Event dan pekerjaan dalam satu transaksi

Jika keduanya disimpan terpisah, server bisa mati di antaranya. Event tercatat, tetapi tidak ada yang mengerjakannya.

pg-boss menyimpan antreannya di PostgreSQL yang sama, jadi keduanya bisa masuk satu transaksi. Inilah alasan memakai pg-boss dan bukan antrean di Redis.

### Idempoten: aman walau diulang

GitHub bisa mengirim pesan yang sama dua kali, dan worker bisa mengulang pekerjaan yang gagal. Hasilnya harus tetap sama:

- `delivery_id` unik, jadi pesan yang sama hanya dicatat sekali.
- Tautan disimpan dengan _upsert_: buat jika belum ada, perbarui jika sudah ada.
- Status event dan tautannya tersimpan dalam satu transaksi.

### Webhook hanya pemberitahuan

Dua pesan tentang satu PR bisa tiba dengan urutan terbalik. Jika Orbit memercayai isinya, judul lama bisa menimpa yang baru.

Karena itu worker hanya mengambil nomor PR dari pesan, lalu meminta kondisi terbaru ke API. Data yang lebih lama daripada yang tersimpan juga ditolak. Pencabutan instalasi diperlakukan sama.

Push berbeda. Isi commit tidak pernah berubah, jadi datanya aman diambil langsung dari pesan.

### Mencoba lagi dengan jeda

Jika GitHub terganggu, worker mencoba lagi setelah 30 detik, lalu 1, 2, 4, dan 8 menit. Jeda yang bertambah memberi GitHub waktu untuk pulih. Jika GitHub meminta jeda lebih lama, permintaan itu diikuti.

### Dua macam token

|               | Token pengguna                    | Token instalasi                  |
| ------------- | --------------------------------- | -------------------------------- |
| Berkas        | `github.client.ts`                | `github-app.client.ts`           |
| Atas nama     | Orang yang sedang membuka Orbit   | Aplikasi Orbit                   |
| Dipakai untuk | Menentukan apa yang boleh dilihat | Pekerjaan worker, tanpa pengguna |

Token instalasi tidak boleh dipakai untuk memutuskan apa yang boleh dilihat pengguna, karena aplikasi bisa membaca lebih banyak daripada orangnya.

### Kode ambigu tidak ditebak

Jika judul PR menyebut TOK-42 dan branch-nya TOK-43, Orbit tidak menautkannya. Aktivitas itu muncul di bagian **Perlu diperiksa** pada pengaturan proyek. Setelah judulnya diperbaiki, tandanya hilang sendiri.

## Menguji antrean

Tes memakai `FakeWebhookQueue`, yang baru menjalankan pekerjaan saat diminta. Jeda 8 menit pun bisa diperiksa tanpa menunggu. Satu tes di `webhooks.spec.ts` tetap memakai pg-boss asli untuk membuktikan bahwa pekerjaannya berjalan sendiri dan ikut batal bersama transaksi.

## Batas yang diketahui

- Tautan sudah tersimpan, tetapi belum tampil di issue. Panel Development dikerjakan di bagian berikutnya.
- Event yang gagal enam kali berstatus `failed` dan tidak dicoba lagi. Tombol sinkronkan ulang menyusul.
- Aktivitas sebelum repositori dihubungkan tidak ikut ditautkan.
- Setelah akses dicabut lalu diberikan lagi, repositori perlu dihubungkan ulang.
- Worker berjalan di proses yang sama dengan API. Jika API mati, pekerjaan menunggu sampai API menyala lagi.
