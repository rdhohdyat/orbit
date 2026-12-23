# Sprint 0 · Fondasi

Baca sambil membuka kodenya. Setelah selesai, coba jawab pertanyaan di bagian akhir tanpa melihat catatan ini.

## Perjalanan satu permintaan

Saat halaman `/status` dibuka, ini yang terjadi:

1. `apps/web/src/components/system-status.tsx` meminta `/api/health` lewat TanStack Query.
2. Server Next.js meneruskannya ke API. Aturannya ada di `rewrites` pada `apps/web/next.config.ts`.
3. `health.controller.ts` menerima permintaan HTTP, lalu memanggil service.
4. `health.service.ts` menentukan arti hasilnya. Jika database gagal, ia membuat error 503.
5. `health.repository.ts` menjalankan `select 1` di PostgreSQL.
6. Web memeriksa jawaban dengan skema dari `packages/contracts`, lalu menampilkannya.

Semua fitur berikutnya memakai jalur yang sama.

## Konsep baru

### Module

NestJS menyusun aplikasi dari modul. `HealthModule` mendaftarkan controller, service, dan repository miliknya. `AppModule` menggabungkan semua modul. Jika sebuah class tidak didaftarkan, NestJS tidak mengenalnya.

### Dependency injection

`HealthService` membutuhkan `HealthRepository`, tetapi tidak membuatnya sendiri dengan `new`. Ia cukup menuliskannya di constructor, lalu NestJS yang memberikannya.

Manfaatnya terlihat di tes. `createTestApp` mengganti environment dengan alamat database yang salah, tanpa mengubah kode aplikasi.

Class bisa dikenali NestJS dari tipenya. Koneksi database dan environment bukan class kita, jadi keduanya diberi nama khusus dan diambil dengan `@Inject(DATABASE)` atau `@Inject(ENV)`.

### Migrasi

Skema di `apps/api/src/database/schema` menjelaskan bentuk tabel yang diinginkan. `pnpm db:generate` membandingkannya dengan migrasi sebelumnya dan menulis SQL perubahannya. `pnpm db:migrate` menjalankan SQL itu.

Dengan cara ini, semua komputer dan server mendapat perubahan yang sama dalam urutan yang sama.

### Validasi saat berjalan

TypeScript hanya memeriksa kode sebelum dijalankan. Data dari luar, seperti environment, permintaan, dan jawaban API, bisa berbentuk apa saja. Zod memeriksanya saat aplikasi berjalan.

### Satu format error

`ApiExceptionFilter` mengubah semua error menjadi `{ code, message, details? }`. Error tak terduga dicatat di log server, sedangkan pengguna hanya menerima pesan umum. Detail internal bisa membantu penyerang.

## Hal kecil yang penting

- `pool.on('error')` di `database.module.ts` menjaga API tetap hidup saat PostgreSQL mati.
- Tes menolak berjalan jika nama databasenya tidak berakhiran `_test`.
- Email dijaga huruf kecil oleh database, bukan hanya oleh kode.

## Coba sendiri

1. Matikan database dengan `docker compose stop postgres`, lalu lihat perubahan halaman `/status`. Nyalakan lagi dengan `docker compose up -d --wait`.
2. Hapus `SMTP_HOST` dari `.env`, lalu jalankan `pnpm dev` dan baca pesannya.
3. Tambahkan `version` pada jawaban health. Mulai dari `packages/contracts`, lalu ikuti error tipenya.

## Pertanyaan

1. Mengapa service tidak menulis kueri database sendiri?
2. Mengapa browser memanggil port 3000, bukan 4000?
3. Apa yang terjadi jika migrasi lama diedit setelah dipakai orang lain?
