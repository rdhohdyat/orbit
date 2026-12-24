# Orbit

Aplikasi untuk mengelola issue dan sprint tim software, dengan aktivitas GitHub yang terhubung ke papan Kanban. Kebutuhan lengkapnya ada di [ORBIT.md](ORBIT.md).

**Status:** fitur Sprint 4 selesai. Yang sudah tersedia: akun, workspace, undangan tim, izin per peran, proyek, issue, papan Kanban, sprint, laporan, dashboard, serta branch, commit, dan PR GitHub di setiap issue, kartu yang berpindah mengikuti GitHub, checks, serta keputusan QA. Berikutnya [uji MVP](docs/hasil-uji-mvp.md) dengan GitHub asli.

## Menjalankan dari nol

Yang diperlukan: Node.js 24, pnpm 10, dan Docker Desktop yang sudah menyala.

```bash
git clone https://github.com/rdhohdyat/orbit.git
cd orbit
pnpm install
```

Salin contoh environment. Nilainya sudah cocok untuk komputer lokal.

```bash
# macOS, Linux, atau Git Bash
cp .env.example .env
```

```powershell
# PowerShell
Copy-Item .env.example .env
```

Nyalakan database, siapkan tabel dan data demo, lalu jalankan aplikasi.

```bash
docker compose up -d --wait
pnpm db:migrate
pnpm db:seed
pnpm dev
```

| Alamat                         | Isi                         |
| ------------------------------ | --------------------------- |
| http://localhost:3000          | Web                         |
| http://localhost:3000/status   | Status API dan database     |
| http://localhost:4000/api/docs | Dokumentasi API             |
| http://localhost:8025          | Email yang dikirim di lokal |

Masuk dengan salah satu akun demo. Password semuanya `orbit-demo`.

| Email              | Peran di Studio Pagi                      |
| ------------------ | ----------------------------------------- |
| `rani@orbit.test`  | Owner                                     |
| `dimas@orbit.test` | Admin                                     |
| `budi@orbit.test`  | Member. Di workspace Kopi Senja, ia Owner |
| `sari@orbit.test`  | Member                                    |

Untuk mencoba pendaftaran, buat akun di http://localhost:3000/register, lalu buka tautan verifikasinya di http://localhost:8025.

Fitur GitHub nonaktif sampai kredensialnya diisi. Caranya ada di [Menyiapkan GitHub App](docs/github-app.md). Jika koneksinya bermasalah, ikuti [Memulihkan koneksi GitHub](docs/pemulihan-github.md).

## Struktur

```text
apps/web             Tampilan (Next.js)
apps/api             API (NestJS)
packages/contracts   Skema data yang dipakai web dan API
docs/keputusan       Alasan di balik pilihan teknis
docs/belajar         Penjelasan konsep per sprint
docs/mockup          Acuan tampilan
e2e                  Tes lewat browser
```

## Perintah

| Perintah                                 | Kegunaan                                     |
| ---------------------------------------- | -------------------------------------------- |
| `pnpm dev`                               | Menjalankan web dan API                      |
| `pnpm test`                              | Tes unit dan integrasi, memakai `orbit_test` |
| `pnpm build` lalu `pnpm test:e2e`        | Tes lewat browser. Hentikan `pnpm dev` dulu  |
| `pnpm lint`, `pnpm typecheck`            | Memeriksa aturan kode dan tipe               |
| `pnpm format`                            | Merapikan format kode                        |
| `pnpm db:generate --name nama_perubahan` | Membuat migrasi setelah mengubah skema       |
| `pnpm db:migrate`                        | Menjalankan migrasi yang belum diterapkan    |
| `pnpm db:seed`                           | Mengembalikan data demo ke keadaan awal      |
| `docker compose down`                    | Mematikan database. Data tetap tersimpan     |

Sebelum tes browser pertama, unduh browsernya dengan `pnpm exec playwright install chromium`.

## Masalah umum

**Port 5432 sudah dipakai.** Ubah `POSTGRES_PORT` di `.env`, misalnya menjadi `5433`. Ubah juga port di `DATABASE_URL` dan `TEST_DATABASE_URL`, lalu jalankan `docker compose up -d --wait` lagi.

**"Environment tidak valid atau belum diisi".** Bandingkan `.env` dengan `.env.example`. Pesan error menyebut nama variabelnya.

**Halaman menampilkan "API tidak dapat dihubungi".** API belum berjalan. Periksa keluaran `pnpm dev`.

**Halaman menampilkan "Database tidak dapat dihubungi".** Jalankan `docker compose up -d --wait`.

**Database `orbit_test` tidak ada.** Database ini hanya dibuat saat volume PostgreSQL masih kosong. Buat manual dengan `docker compose exec postgres createdb -U orbit orbit_test`.
