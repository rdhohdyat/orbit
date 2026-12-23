# 002 · Drizzle sebagai ORM

**Masalah.** API perlu mengakses PostgreSQL dengan tipe yang aman dan perubahan tabel yang tercatat.

**Pilihan.** Drizzle versi stabil 0.x, bukan Prisma dan bukan Drizzle 1.0 beta.

**Alasan.** Sintaksnya dekat dengan SQL, jadi memakainya sekaligus melatih PostgreSQL. Migrasinya berupa berkas SQL yang bisa dibaca.

**Konsekuensi.** Relasi dan kueri ditulis lebih eksplisit. Migrasi yang sudah di-commit tidak boleh diubah; buat migrasi baru.
