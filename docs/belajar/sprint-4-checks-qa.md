# Sprint 4 · Checks dan QA

Checks menjawab "apakah kodenya lolos pemeriksaan otomatis?". QA menjawab "apakah aplikasinya benar-benar bekerja?". Orbit menampilkan keduanya terpisah. Bagian ini melanjutkan [Otomatisasi kartu](sprint-4-otomatisasi.md).

## Perjalanan satu keputusan QA

1. PR digabung di GitHub. Kartunya tetap di Review.
2. `qa-state.ts` menghitung bahwa issue itu Menunggu QA, lalu labelnya tampil di kartu, spanduk sprint, dan tab Development.
3. Penguji mencoba aplikasinya, lalu memilih **Lulus QA** atau **Kembalikan**.
4. `issue-qa.service.ts` memeriksa izin, versi issue, dan versi kode yang diuji.
5. Hasil QA, status kartu, dan riwayatnya disimpan dalam satu transaksi.

## Konsep baru

### Hitung, jangan simpan

Menunggu QA bukan kolom di database. Nilainya selalu dihitung dari PR dan hasil QA. Jika disimpan, nilainya bisa tertinggal saat PR berubah, lalu dua bagian aplikasi menunjukkan hal berbeda.

Pengecualiannya laporan sprint. Saat sprint ditutup, hasilnya sengaja disalin ke `sprint_issues`, karena laporan harus menunjukkan keadaan hari itu.

### Keputusan melekat pada satu versi

Penguji mengirim `testedSha`, yaitu versi yang dilihatnya di layar. Jika ada perbaikan baru yang digabung saat ia sedang menguji, API menolak dengan `QA_VERSION_OUTDATED`. Tanpa ini, versi yang belum pernah diuji bisa dianggap lulus.

### Checks selalu milik commit terbaru

Setiap hasil disimpan bersama `head_sha`, dan hanya hasil untuk commit terbaru PR yang dibaca. Hasil lulus dari commit lama tidak bisa menutupi kegagalan yang baru.

Issue Sprint 4 menyarankan nama check sebagai kunci unik. Orbit memakai ID dari GitHub, karena dua aplikasi CI bisa memakai nama yang sama dan kegagalan salah satunya akan tertimpa.

### Modul bersama untuk menghindari lingkaran

Papan, laporan sprint, dan GitHub sama-sama perlu tahu apakah sebuah issue menunggu QA. Modul GitHub sudah memakai modul issue, jadi arah sebaliknya akan membentuk lingkaran. Karena itu aturannya diletakkan di `modules/qa`, yang tidak bergantung pada keduanya.

### Satu kueri untuk seluruh papan

Papan mengambil ringkasan semua issue lewat `GET …/github/issues`, bukan satu permintaan per kartu. Daftar issue biasa juga tidak memuat data GitHub, sehingga papan tetap tampil saat GitHub terganggu atau pengguna tidak punya izin baca.

## Batas yang diketahui

- Selama Menunggu QA, orang tanpa izin baca di GitHub tidak bisa menyelesaikan kartunya.
- Setelah QA gagal, kartu bisa dikembalikan ke Review lalu diselesaikan manual walau tidak ada merge baru.
- Checks lama dengan sistem _commit status_ tidak terbaca. GitHub Actions memakai _check run_, jadi terbaca.
- Checks berhenti diperbarui setelah PR digabung atau ditutup.
- Laporan sprint menampilkan "Digabung, belum lolos QA" kepada semua anggota proyek, tanpa nomor PR atau nama repositorinya.
