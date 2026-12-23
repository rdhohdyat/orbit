# 006 · Urutan kartu Kanban

**Masalah.** Kartu harus tetap di tempat ia dijatuhkan, juga saat dua orang memindahkan kartu bersamaan.

**Pilihan.** Setiap issue menyimpan `position` berupa angka pecahan. Kartu yang disisipkan mendapat nilai tengah kedua tetangganya. Semua perubahan issue di satu proyek berjalan bergantian dengan mengunci baris proyek.

**Alasan.** Nomor urut 1, 2, 3 memaksa banyak kartu diperbarui setiap kali satu kartu disisipkan. Dengan nilai tengah, biasanya hanya satu baris yang berubah. Penguncian membuat perhitungannya sederhana, karena tetangga tidak bisa pindah di tengah proses.

**Konsekuensi.** Jika celahnya habis, kolom itu diberi nomor ulang. Perubahan issue di proyek yang sama saling menunggu sebentar. Ini cukup untuk ukuran tim yang dituju, dan proyek lain tidak terpengaruh.

Untuk menggeser kartu, web memakai fitur bawaan browser, bukan library. Fitur itu umumnya tidak berjalan di layar sentuh, jadi menu **Pindahkan** selalu tersedia.
