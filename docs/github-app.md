# Menyiapkan GitHub App

Orbit membaca GitHub lewat GitHub App milik Anda. Tanpa langkah ini Orbit tetap berjalan, hanya fitur GitHub yang nonaktif.

## 1. Buat aplikasinya

Buka [halaman pembuatan GitHub App](https://github.com/settings/apps/new), lalu isi:

| Isian                                                  | Nilai                                                            |
| ------------------------------------------------------ | ---------------------------------------------------------------- |
| GitHub App name                                        | Nama yang belum dipakai orang lain, misalnya `orbit-lokal`       |
| Homepage URL                                           | `http://localhost:3000`                                          |
| Callback URL                                           | `http://localhost:3000/api/github/callback`                      |
| Expire user authorization tokens                       | Aktif                                                            |
| Request user authorization (OAuth) during installation | Nonaktif                                                         |
| Webhook › Active                                       | Aktif                                                            |
| Webhook URL                                            | Alamat sementara dari langkah 2, ditambah `/api/webhooks/github` |
| Webhook secret                                         | Teks acak dari langkah 3                                         |
| Where can this GitHub App be installed?                | Only on this account                                             |

Di **Repository permissions**, pilih **Read-only** untuk `Contents`, `Pull requests`, dan `Checks`. `Metadata` ikut aktif otomatis. Jangan memberi izin tulis, karena Orbit tidak membutuhkannya.

Di **Subscribe to events**, centang `Push`, `Pull request`, `Pull request review`, dan `Check run`. `Check run` baru dipakai saat ringkasan checks dibuat.

## 2. Buka jalan ke komputer Anda

GitHub tidak bisa mengirim pesan ke `localhost`. Pasang [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), lalu jalankan di terminal terpisah:

```bash
cloudflared tunnel --url http://localhost:4000
```

Alamat `https://….trycloudflare.com` yang tampil adalah alamat sementara API Anda. Contoh Webhook URL: `https://contoh.trycloudflare.com/api/webhooks/github`.

Alamat ini berubah setiap kali perintahnya dijalankan, jadi perbarui Webhook URL di GitHub App. Selama perintah ini menyala, API lokal Anda bisa dibuka dari internet. Hentikan jika sudah selesai.

## 3. Isi `.env`

| Variabel                | Cara mendapatkannya                                                                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GITHUB_CLIENT_ID`      | Tertulis sebagai **Client ID** di halaman aplikasi. Ini bukan App ID                                                                                                   |
| `GITHUB_CLIENT_SECRET`  | Klik **Generate a new client secret**. Nilainya hanya tampil sekali                                                                                                    |
| `GITHUB_PRIVATE_KEY`    | Klik **Generate a private key**. Ubah berkas `.pem` menjadi satu baris: `node -e "console.log(fs.readFileSync(process.argv[1]).toString('base64'))" lokasi-berkas.pem` |
| `GITHUB_WEBHOOK_SECRET` | `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`, lalu isi nilai yang sama di GitHub App                                                                |
| `TOKEN_ENCRYPTION_KEY`  | `node -e "console.log(crypto.randomBytes(32).toString('base64'))"`                                                                                                     |

Isi kelimanya atau kosongkan semuanya. Jika hanya sebagian, API menolak menyala dan menyebut variabel yang kurang.

App ID tidak diperlukan, karena GitHub juga menerima Client ID.

Jangan membagikan nilainya atau memasukkannya ke Git. Jika `TOKEN_ENCRYPTION_KEY` diganti, token yang tersimpan tidak bisa dibaca lagi dan semua orang harus memutuskan lalu menautkan ulang akunnya.

## 4. Pasang di repositori

Di halaman aplikasi, buka **Install App**, pilih akun Anda, lalu pilih repositori yang ingin dihubungkan. Pakai repositori uji dulu.

## 5. Coba

1. Jalankan `pnpm db:migrate`, lalu mulai ulang `pnpm dev`.
2. Buka **Akun** dan klik **Tautkan akun GitHub**.
3. Buka **Pengaturan** di salah satu proyek, pilih repositorinya, lalu klik **Hubungkan**.
4. Buat issue di proyek itu. Di repositori uji, buat branch yang memuat kodenya, misalnya `fix/TOK-1-uji`, lalu push.
5. Buka issue itu, lalu pilih tab **Development**. Branch dan commit Anda tampil di sana.
6. Untuk mencoba kartu yang berpindah sendiri, klik **Nyalakan** di bagian **Otomatisasi papan** pada pengaturan proyek. Pindahkan issue ke Todo, lalu push lagi. Muat ulang papannya, dan kartunya sudah di In Progress.

Jika kosong, buka **Advanced › Recent Deliveries** di halaman GitHub App. Jawaban `202` berarti pesannya sampai. Lihat juga kolom `status` di tabel `webhook_events`.
