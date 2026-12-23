# Menyiapkan GitHub App

Orbit membaca GitHub lewat GitHub App milik Anda. Tanpa langkah ini Orbit tetap berjalan, hanya fitur GitHub yang nonaktif.

## 1. Buat aplikasinya

Buka [halaman pembuatan GitHub App](https://github.com/settings/apps/new), lalu isi:

| Isian                                                  | Nilai                                                      |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| GitHub App name                                        | Nama yang belum dipakai orang lain, misalnya `orbit-lokal` |
| Homepage URL                                           | `http://localhost:3000`                                    |
| Callback URL                                           | `http://localhost:3000/api/github/callback`                |
| Expire user authorization tokens                       | Aktif                                                      |
| Request user authorization (OAuth) during installation | Nonaktif                                                   |
| Webhook › Active                                       | Nonaktif untuk sekarang                                    |
| Where can this GitHub App be installed?                | Only on this account                                       |

Di **Repository permissions**, pilih **Read-only** untuk `Contents`, `Pull requests`, dan `Checks`. `Metadata` ikut aktif otomatis. Jangan memberi izin tulis, karena Orbit tidak membutuhkannya.

## 2. Isi `.env`

| Variabel               | Cara mendapatkannya                                                  |
| ---------------------- | -------------------------------------------------------------------- |
| `GITHUB_CLIENT_ID`     | Tertulis sebagai **Client ID** di halaman aplikasi. Ini bukan App ID |
| `GITHUB_CLIENT_SECRET` | Klik **Generate a new client secret**. Nilainya hanya tampil sekali  |
| `TOKEN_ENCRYPTION_KEY` | `node -e "console.log(crypto.randomBytes(32).toString('base64'))"`   |

Isi ketiganya atau kosongkan semuanya. Jika hanya sebagian, API menolak menyala dan menyebut variabel yang kurang.

Jangan membagikan nilainya atau memasukkannya ke Git. Jika `TOKEN_ENCRYPTION_KEY` diganti, token yang tersimpan tidak bisa dibaca lagi dan semua orang harus memutuskan lalu menautkan ulang akunnya.

## 3. Pasang di repositori

Di halaman aplikasi, buka **Install App**, pilih akun Anda, lalu pilih repositori yang ingin dihubungkan. Pakai repositori uji dulu.

## 4. Coba

1. Jalankan `pnpm db:migrate`, lalu mulai ulang `pnpm dev`.
2. Buka **Akun** dan klik **Tautkan akun GitHub**.
3. Buka **Pengaturan** di salah satu proyek, pilih repositorinya, lalu klik **Hubungkan**.
