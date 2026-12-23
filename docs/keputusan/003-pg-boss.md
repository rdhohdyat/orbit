# 003 · pg-boss untuk antrean

**Masalah.** Webhook GitHub harus dijawab cepat, sedangkan pemrosesannya bisa lama atau gagal.

**Pilihan.** pg-boss, yang menyimpan pekerjaan di PostgreSQL. Baru dipasang pada Sprint 3.

**Alasan.** Tidak perlu menjalankan dan merawat Redis. Pekerjaan tetap tersimpan saat API dimulai ulang.

**Konsekuensi.** Beban antrean ikut ditanggung database. Pertimbangkan ulang jika pengukuran menunjukkan masalah.
