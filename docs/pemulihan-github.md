# Memulihkan koneksi GitHub

Gangguan GitHub tidak menghapus issue atau mengunci papan. Kartu tetap bisa dipindahkan manual selama Anda memperbaikinya.

Panduan ini dimulai dari gejala yang terlihat. Untuk pemasangan awal, buka [Menyiapkan GitHub App](github-app.md).

## Cari gejalanya

| Yang terlihat                                           | Penyebab                                                         | Yang dilakukan                                                            |
| ------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Aktivitas baru tidak muncul, tanpa pesan error          | Webhook tidak sampai, sering karena alamat tunnel berubah        | [Perbaiki webhook](#webhook-tidak-sampai)                                 |
| "Sinkronisasi terakhir gagal"                           | GitHub sempat tidak bisa dihubungi                               | [Sinkronkan ulang](#sinkronkan-ulang)                                     |
| "Koneksi terputus karena akses Orbit di GitHub dicabut" | GitHub App dihapus, ditangguhkan, atau repositorinya dikeluarkan | [Hubungkan lagi](#akses-dicabut)                                          |
| Diminta menautkan akun, atau tidak punya izin membaca   | Hanya akun Anda yang bermasalah, bukan koneksi proyek            | [Periksa akun](#akun-anda-tidak-bisa-membaca)                             |
| "Integrasi GitHub belum diaktifkan di server ini"       | Kredensial di `.env` kosong                                      | [Isi kredensialnya](github-app.md#3-isi-env), lalu mulai ulang `pnpm dev` |
| Panel diperbarui, tetapi kartu tidak berpindah          | Koneksinya sehat. Otomatisasinya yang tidak berlaku              | [Periksa otomatisasi](#kartu-tidak-berpindah)                             |

## Sinkronkan ulang

Buka **Pengaturan** proyek, lalu klik **Sinkronkan ulang**. Tombol ini hanya ada untuk Owner dan Admin, dan aman ditekan berkali-kali.

| Dipulihkan                                      | Tidak dipulihkan                                       |
| ----------------------------------------------- | ------------------------------------------------------ |
| PR yang terbuka, beserta review dan checks      | Branch dan commit yang webhook-nya tidak pernah sampai |
| PR yang berubah sejak sinkronisasi terakhir     | Kartu yang seharusnya sudah berpindah                  |
| Pesan yang sudah diterima tetapi gagal diproses |                                                        |

Kartu sengaja tidak dipindahkan, karena kejadian lama bisa tidak sesuai lagi dengan keadaan sekarang. Pindahkan manual jika perlu.

Orbit juga mencoba sendiri. Pesan yang gagal diulang lima kali, dengan jeda 30 detik sampai 8 menit. Peringatan baru muncul setelah semuanya gagal.

## Webhook tidak sampai

1. Pastikan `pnpm dev` dan `cloudflared` menyala.
2. Bandingkan alamat dari `cloudflared` dengan **Webhook URL** di GitHub App. Alamatnya harus berakhiran `/api/webhooks/github`.
3. Di halaman GitHub App, buka **Advanced › Recent Deliveries** dan lihat kode jawabannya.

| Jawaban                  | Artinya                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `202`                    | Pesan diterima. Jika datanya tetap kosong, [lihat status prosesnya](#melihat-status-proses) |
| `401`                    | `GITHUB_WEBHOOK_SECRET` berbeda dengan **Webhook secret** di GitHub App                     |
| `409`                    | Kredensial GitHub di server belum diisi                                                     |
| `5xx` atau tanpa jawaban | Tunnel atau API mati                                                                        |

4. Setelah diperbaiki, buka pengiriman yang gagal dan klik **Redeliver**. GitHub hanya menyimpannya selama tiga hari.
5. Klik **Sinkronkan ulang** di Orbit untuk mengambil PR yang masih tertinggal.

Pesan yang sudah pernah diterima tidak diproses dua kali. Berbeda dengan Sinkronkan ulang, pesan dari **Redeliver** yang baru pertama kali sampai bisa memindahkan kartu.

## Akses dicabut

1. Di halaman GitHub App, buka **Install App**. Pasang lagi, atau aktifkan kembali jika ditangguhkan, dan pastikan repositorinya dipilih.
2. Buka **Pengaturan** proyek di Orbit, pilih repositorinya, lalu klik **Hubungkan**. Anda harus admin repositori itu di GitHub.
3. Klik **Nyalakan** di **Otomatisasi papan** jika sebelumnya aktif. Koneksi baru selalu dimulai dengan otomatisasi mati.

Koneksi baru hanya mengambil PR yang masih terbuka. Branch, commit, dan PR lama tidak muncul lagi di tab Development. Issue yang tadinya Menunggu QA juga kehilangan label itu, jadi selesaikan manual setelah diuji.

Langkah 2 dan 3 juga berlaku setelah seseorang mengklik **Putuskan**.

## Akun Anda tidak bisa membaca

Setiap orang membaca data GitHub dengan izinnya sendiri. Anggota lain mungkin tetap melihatnya.

- **Belum menautkan akun:** klik **Tautkan akun GitHub**. Orbit juga memintanya lagi jika izin Anda dicabut di GitHub.
- **Tidak punya izin:** minta akses baca ke pemilik repositori. Setelah diberikan, tunggu sampai satu menit, lalu muat ulang halaman.
- **`TOKEN_ENCRYPTION_KEY` baru diganti:** semua orang harus memutuskan lalu menautkan ulang akunnya di halaman **Akun**.

## Kartu tidak berpindah

Periksa berurutan:

1. **Otomatisasi papan** aktif di pengaturan proyek.
2. Orang yang melakukan push atau review adalah anggota proyek dan sudah menautkan akun GitHub.
3. Nama branch memuat tepat satu kode issue, dan issue itu tidak punya dua PR aktif.
4. Kartu berada di kolom awal yang sesuai. Push hanya memindahkan kartu dari Todo.
5. Tidak ada yang memindahkannya secara manual setelah kejadian itu.

Aktivitas yang menyebut lebih dari satu issue tampil di **Perlu diperiksa** pada pengaturan proyek.

## Melihat status proses

Perintah ini menampilkan sepuluh pesan terakhir di database lokal:

```bash
docker compose exec postgres psql -U orbit -d orbit -c "select received_at, event, action, status, attempts from webhook_events order by received_at desc limit 10"
```

| Status         | Artinya                                                                      |
| -------------- | ---------------------------------------------------------------------------- |
| `received`     | Menunggu diproses, atau menunggu percobaan berikutnya                        |
| `processed`    | Berhasil                                                                     |
| `ignored`      | Tidak menyangkut proyek yang terhubung, atau tidak ada yang perlu diperbarui |
| `needs_review` | Menyebut lebih dari satu issue                                               |
| `failed`       | Semua percobaan gagal. Klik **Sinkronkan ulang** untuk mencobanya lagi       |

## Memastikan sudah pulih

1. Push satu commit ke branch yang memuat kode issue, misalnya `fix/TOK-1-uji`.
2. Buka issue itu, lalu pilih tab **Development**. Commit tersebut harus tampil.
3. Di pengaturan proyek, waktu **Disinkronkan** sudah baru dan tidak ada peringatan merah.
