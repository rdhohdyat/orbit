# Orbit — Software Development Management Platform

**Versi 0.5 · Draf kebutuhan produk dan rancangan teknis**

**Fitur unggulan Orbit adalah integrasi GitHub.** Saat membuka sebuah issue, tim dapat melihat perubahan kode yang terkait, siapa yang perlu bertindak, dan apakah hasilnya sudah diuji. Developer cukup mencantumkan kode issue di GitHub. Orbit menghubungkan aktivitas tersebut ke kartu Kanban dan laporan sprint.

**Tujuan MVP** adalah memperagakan satu siklus nyata dari bug di backlog sampai perbaikan yang lolos QA (pengujian kualitas). Dari papan desktop, tim bisa membedakan kode yang masih dikerjakan, menunggu review, gagal dalam pemeriksaan otomatis, atau sudah digabung dan menunggu pengujian. Keputusan akhir tetap di tangan tim.

Setiap organisasi memiliki workspace terpisah. Proyek tanpa GitHub tetap bisa memakai Kanban secara manual, dengan atau tanpa sprint. Integrasi GitHub wajib tersedia sebelum MVP dinyatakan selesai, tetapi pemasangannya opsional per proyek.

**Tujuan proyek.** Orbit dibangun sebagai portofolio, bahan belajar software engineering, dan alat kerja pribadi. Kode ditulis dengan bantuan agent. Karena struktur proyek ini akan dijadikan referensi untuk proyek berikutnya, pilih cara yang lebih mudah dibaca ketika ada dua cara yang sama benarnya.

**Istilah utama**

- **Issue** adalah satu item pekerjaan. Jenisnya Bug untuk kesalahan, Feature untuk fitur baru, atau Task untuk pekerjaan teknis.
- **Backlog** adalah daftar issue yang belum dijadwalkan. **Sprint** adalah periode kerja dengan tujuan dan daftar issue yang dipilih tim.
- **Kanban** adalah papan yang menampilkan issue menurut status. Kartu pada papan dan baris pada daftar merujuk ke issue yang sama.

- **Branch** adalah jalur kerja kode. **Commit** menyimpan perubahan. **Pull request** (PR) adalah usulan untuk meninjau dan menggabungkan perubahan. **Merge** berarti perubahan telah digabung.
- **Checks** adalah hasil pemeriksaan otomatis pada versi kode tertentu, misalnya tes dan pemeriksaan tipe. **Webhook** adalah pemberitahuan yang dikirim GitHub ke Orbit ketika ada aktivitas.

## Cara memakai dokumen ini

- Gunakan kode `FR` saat membuat tiket fitur dan kode `U` saat menulis pengujian. Contoh tiket awal adalah “FR-02 · Buat workspace beserta Owner” dengan pengujian U-02 dan U-03.
- **MVP** (*Minimum Viable Product*) adalah versi pertama yang bisa dipakai tim. MVP dibangun lewat empat **rilis** kecil di bagian 7, dan setiap rilis bisa didemokan. Fitur fase 2 dan 3 dikerjakan setelah rilis 4 stabil.
- Ide produk dan modul berasal dari pembahasan Orbit. Pembagian detail per fase, matriks izin, aturan bisnis, dan rancangan teknis merupakan **usulan awal**. Bagian terakhir mencatat keputusan yang masih terbuka.
- Jika keputusan berubah, perbarui aturan, pengujian terkait, dan riwayat perubahan dalam dokumen ini.

## 1. Alur utama dari issue ke GitHub dan kembali ke Orbit

1. Rani, Owner **Studio Pagi**, menghubungkan proyek **Toko Online** dengan repositori `studio-pagi/toko-online` lewat GitHub App. Ia mengaktifkan perpindahan kartu otomatis untuk proyek tersebut.
2. Sari mencatat bug **TOK-42 · Tombol bayar tetap aktif setelah diklik**. Rani memasukkannya ke sprint **Checkout stabil** dan menunjuk Budi sebagai penanggung jawab. Saat sprint dimulai, statusnya Todo.
3. Budi menyalin nama branch `fix/TOK-42-payment-button` dari panel **Development**. Setelah push pertama diterima, Orbit menautkan branch dan commit, lalu memindahkan kartu ke In Progress.
4. Budi membuka PR **#128 · TOK-42 Cegah pembayaran ganda**. Kartu berpindah ke Review. Rani bisa langsung membuka PR dari Orbit untuk meninjau perubahan.
5. Rani meminta revisi. Orbit memindahkan kartu kembali ke In Progress. Setelah Budi memperbaikinya dan meminta review ulang, kartu masuk Review. Hasil checks mengikuti commit terbaru.
6. Rani menggabungkan PR. Orbit menampilkan **Menunggu QA**. Sari menguji klik ganda pada aplikasi uji. Jika masih gagal, ia mencatat alasannya dan mengembalikan kartu ke In Progress. Jika lulus, ia menandai Done.
7. Saat menutup sprint, Rani melihat issue yang sudah selesai dan PR yang sudah digabung tetapi belum lolos QA. Orbit menyimpan hasil akhir sebelum mengembalikan pekerjaan tersisa ke backlog.

## 2. Kebutuhan fungsional

| ID | Modul | Cakupan MVP | Pengembangan berikutnya |
| --- | --- | --- | --- |
| FR-01 | Akun | Daftar, verifikasi email, masuk, keluar, lupa dan reset password, ubah nama dan password | Foto profil |
| FR-02 | Workspace | Buat, lihat daftar, pilih, ubah pengaturan, bergabung melalui undangan, keluar | Hapus dan pulihkan workspace |
| FR-03 | Anggota | Undang lewat email, terima atau tolak, lihat anggota, ubah peran, keluarkan anggota, transfer kepemilikan | Pengingat undangan |
| FR-04 | Proyek | Buat, lihat, ubah, atur anggota dan tenggat, arsipkan, cari dan filter | Penghapusan dan pemulihan |
| FR-05 | Issue tracking | Buat, lihat, ubah, hapus, cari dan filter issue berdasarkan jenis, status, prioritas, label, penanggung jawab dan tenggat. Simpan langkah reproduksi bug | Subtask, lampiran, relasi antar-issue dan pemulihan |
| FR-06 | Kanban | Pindahkan kartu antarstatus, urutkan kartu, simpan posisi, filter anggota dan prioritas, buka detail | Sinkronisasi langsung antarpengguna |
| FR-07 | Kolaborasi | — | Komentar, balasan, mention, ubah dan hapus komentar sendiri, lampiran |
| FR-08 | Notifikasi | Email verifikasi, reset password, dan undangan | Kotak notifikasi, status dibaca, email penugasan, mention dan pengingat tenggat |
| FR-09 | Dashboard dan analitik | Progres proyek, issue saya, keterlambatan, dan laporan sprint | Tren penyelesaian, waktu pengerjaan, beban tim, serta perubahan cakupan sprint |
| FR-10 | Riwayat aktivitas | Catat sumber, waktu dan alasan perubahan status manual maupun dari GitHub | Catat pelaku, waktu, objek, dan perubahan penting. Tampilkan riwayat sesuai izin |
| FR-11 | Asisten AI | — | Fase 3 mencakup AI Sprint Summary, usulan issue, laporan harian, risiko, dan pencarian |
| FR-12 | Sprint | Buat, rencanakan, mulai dan tutup sprint. Pilih issue dari backlog dan simpan hasil penutupan | Grafik sisa pekerjaan harian dan perbandingan sprint |
| FR-13 | **GitHub** | GitHub App, panel Development, branch, commit, PR, review, checks, otomatisasi Kanban dan pelacakan QA | Banyak repositori per proyek, sinkronisasi GitHub Issues dan analitik review |
| FR-14 | Batas penggunaan API | Batasi permintaan pada login, reset password, dan undangan | Kuota API per workspace serta laporan pemakaian |
| FR-15 | Langganan | — | Kelola paket, status pembayaran, batas anggota, dan pembatalan |
| FR-16 | Antarmuka desktop | Navigasi tetap, tab kerja, daftar dan papan, panel detail, pencarian serta pintasan keyboard | Simpan tata letak pilihan pengguna |

### Fitur unggulan GitHub (FR-13)

**Cakupan awal.** Alur data dari GitHub ke Orbit bersifat satu arah. GitHub menyimpan kode, PR, review, dan checks. Orbit menyimpan issue, sprint, penanggung jawab, serta keputusan QA. MVP tidak membuat branch, menulis komentar ke GitHub, atau melakukan merge. Kode seperti `TOK-42` merujuk ke issue Orbit, sedangkan `#128` pada contoh merujuk ke PR di repositori terhubung.

| ID | Kemampuan | Perilaku MVP |
| --- | --- | --- |
| GH-01 | Hubungkan GitHub | Anggota menautkan identitas GitHub ke akun Orbit. Owner atau Admin memilih instalasi GitHub App yang berwenang, memilih repositori yang diizinkan, dan mengonfirmasi proyek tujuan |
| GH-02 | Tautkan pekerjaan | Sediakan tombol Salin nama branch. Cocokkan kode issue lengkap pada nama branch, baris pertama pesan commit, atau judul PR. Simpan tautan ke objek GitHub terkait |
| GH-03 | Panel Development | Tampilkan repositori, branch, commit terbaru, nomor dan status PR, reviewer, checks, waktu sinkronisasi, serta tautan Buka di GitHub. Tampilkan seluruh PR terkait jika ada lebih dari satu |
| GH-04 | Otomatisasi Kanban | Owner atau Admin dapat mengaktifkan aturan perpindahan per proyek. Tampilkan alasan setiap perubahan, misalnya “Review diminta ulang pada PR #128” |
| GH-05 | Pemeriksaan dan QA | Tampilkan status checks untuk commit terbaru dan bedakan PR yang digabung dari pekerjaan yang lolos QA. Sediakan aksi Lulus QA atau Kembalikan dengan alasan |
| GH-06 | Kesehatan koneksi | Tampilkan status koneksi, waktu berhasil terakhir, dan aksi sinkronkan ulang atau putuskan koneksi sesuai izin. Tetap izinkan pekerjaan manual selama gangguan |
| GH-07 | Pantauan sprint | Sediakan filter Menunggu review, Perlu revisi, Checks gagal, dan Menunggu QA. Klik jumlah untuk melihat daftar issue terkait tanpa menghitung satu issue dua kali dalam filter yang sama |

#### Kapan kartu boleh berpindah

Tabel berlaku saat otomatisasi aktif. Jika dinonaktifkan, Orbit tetap memperbarui panel dan indikator GitHub. Perpindahan manual mengikuti aturan di bagian 3.

| Aktivitas | Syarat | Dampak pada Orbit |
| --- | --- | --- |
| Push ke branch terkait | Issue berstatus Todo | Pindahkan ke In Progress dan tautkan commit |
| PR masih Draft | Kode issue cocok | Tampilkan Draft. Pertahankan status kartu |
| PR dibuka siap ditinjau, keluar dari Draft, atau review diminta ulang | Issue In Progress dan hanya satu PR aktif terkait | Pindahkan ke Review |
| Reviewer meminta perubahan | PR aktif terkait dengan kartu Review | Pindahkan ke In Progress dan tampilkan Perlu revisi |
| Checks berjalan, gagal, atau lulus | Hasil milik commit terbaru PR | Perbarui indikator tanpa memindahkan kartu. Jika belum ada hasil, tampilkan Belum ada pemeriksaan |
| PR ditutup tanpa merge | PR sudah ditautkan | Tampilkan Ditutup tanpa merge. Jangan menandainya siap QA |
| PR di-merge | Tidak ada PR terkait yang masih terbuka dan kartu dalam Review | Tampilkan Menunggu QA. Pertahankan Review sampai ada keputusan penguji |
| Penguji mencatat hasil | Anggota berizin meninjau issue di Review | Lulus memindahkan ke Done. Gagal memerlukan alasan dan mengembalikan ke In Progress |

**Batas otomatisasi**

- Cocokkan issue hanya di proyek yang dipetakan ke instalasi dan repositori pengirim. Kode `TOK-42` tidak boleh cocok dengan `TOK-420`. Commit juga boleh mengikuti tautan branch jika ia tidak menyebut kode sendiri.
- Jika tidak ada kecocokan, jangan ubah kartu. Jika kode saling bertentangan, tandai untuk pemeriksaan Admin. Jika beberapa PR aktif terkait satu issue, tampilkan semuanya dan tunda perpindahan otomatis sampai hubungannya jelas.
- Jangan melompati status, membuka kembali issue Done, mengubah backlog, menghidupkan proyek arsip, atau menimpa perubahan manual yang lebih baru. Jika transisi tidak berlaku, simpan informasi GitHub dan tampilkan tindakan manual yang tersedia.
- Otomatisasi hanya berlaku untuk sumber repositori terhubung dan pelaku yang bisa dipetakan ke anggota dengan izin mengubah issue. Aktivitas eksternal dan hasil bot hanya memperbarui informasi yang diizinkan. Catat sumber GitHub dan pelaku pada riwayat.
- Status Menunggu QA melekat pada versi yang digabung. Hasil QA untuk versi lama tidak menyelesaikan perbaikan baru. Hasil checks tidak menggantikan pengujian produk.

### UI bergaya aplikasi desktop (FR-16)

Orbit tetap dapat dibuka dari browser. Pada layar lebar, pengguna bekerja dalam satu jendela utama. Daftar atau papan tetap terlihat ketika detail issue dibuka. Tindakan utama tersedia tanpa bergantung pada hover atau pintasan keyboard.

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ Orbit   Studio Pagi ▾     Toko Online / Sprint 4     Cari…     + Issue    │
├──────────────┬────────────────────────────────────────────────────────────┤
│ Dashboard    │ Backlog  │ Board • Sprint 4  │ Laporan                    │
│ Issue saya   ├───────────────────────────────────────┬────────────────────┤
│              │ Filter: Semua anggota ▾    Bug ▾      │ TOK-42          ×  │
│ PROYEK       ├─────────────┬────────────┬────────────┤ Tombol bayar       │
│ Toko Online  │ In Progress │ Review     │ Done       │                    │
│   Backlog    │             │            │            │ Status   Review    │
│   Board      │ TOK-38      │ TOK-42     │ TOK-31     │ Pemilik  Budi      │
│   Sprint     │ Validasi    │ Checkout   │ Login      │ Prioritas Tinggi   │
│   Laporan    │             │            │            │                    │
│              │             │            │            │ PR #128 · Terbuka  │
│ Pengaturan   │             │            │            │ Checks · 3 lulus   │
└──────────────┴─────────────┴────────────┴────────────┴────────────────────┘
```

Sketsa memperlihatkan sebagian kolom papan. Tata letak berikut menjadi usulan awal untuk memenuhi pengalaman desktop.

| Area | Perilaku yang diharapkan |
| --- | --- |
| Bilah atas | Pemilih workspace, jalur proyek aktif, pencarian berdasarkan kode atau judul, tombol buat issue, dan menu akun |
| Sidebar kiri | Bisa diciutkan. Tampilkan Dashboard, Issue saya, proyek yang boleh diakses, dan Pengaturan. Tandai lokasi aktif |
| Tab kerja | Backlog, Board, Sprint, dan Laporan dalam proyek yang sama. Pertahankan filter, urutan, dan posisi gulir tiap tab selama sesi |
| Area utama | Backlog memakai tabel dengan kolom kode, judul, jenis, prioritas, penanggung jawab, dan status. Board memakai kartu yang bisa digeser atau dipindah lewat menu. Tombol tambah issue hanya ada di Backlog dan kolom Todo |
| Panel kanan | Klik issue untuk membuka detail, ubah atribut tanpa meninggalkan daftar, dan salin tautan langsung. Tampilkan status penyimpanan dan peringatan jika perubahan belum tersimpan. Pada layar lebar, papan tetap terang dan bisa dipakai saat panel terbuka. Komentar dan jumlahnya baru ditampilkan pada fase 2 |
| Development | Tampilkan ringkasan PR dan checks di kartu. Di panel kanan, pisahkan Detail dan Development. Tautan GitHub membuka tab baru agar posisi papan tetap terjaga |
| Pengaturan proyek | Tampilkan repositori terhubung, pemilih otomatisasi, status sinkronisasi dan tombol pulihkan koneksi. Bedakan belum terhubung, belum ada aktivitas, akses ditolak, serta data yang belum diperbarui |
| Tampilan visual | Gunakan baris ringkas, garis pemisah tipis, judul yang jelas, dan ikon konsisten. Beri teks pada indikator status agar maknanya tetap terbaca tanpa warna |
| Keyboard | Tab dan Enter untuk navigasi, Esc untuk menutup panel dan mengembalikan fokus, Ctrl+K atau Cmd+K untuk pencarian ketika didukung browser. Sediakan tombol untuk setiap aksi |
| Layar sempit | Sidebar menjadi menu, panel detail menjadi halaman penuh, dan tersedia tampilan daftar sebagai alternatif Kanban. Kembali dari detail memulihkan daftar dan filter |
| Pergantian workspace | Kosongkan hasil pencarian, panel, dan pilihan proyek dari workspace lama. Muat ulang izin sebelum menampilkan data baru |

Contoh panel **Development** saat tim menunggu QA setelah merge.

```text
TOK-42  /  Development                 Review
studio-pagi/toko-online                Terhubung
fix/TOK-42-payment-button              [Salin nama branch]
Commit b82c3df   Cegah klik ganda
PR #128          Merged                [Buka di GitHub]
Checks           3 lulus, 0 gagal      b82c3df
Langkah berikut  Menunggu QA
[Lulus QA]       [Kembalikan dengan alasan]
```

Halaman pendukung mencakup akun dan pemulihan akses, undangan, pilihan workspace, pengaturan anggota, serta pengelolaan proyek. Setiap tampilan data menangani kondisi memuat, kosong, gagal, dan akses ditolak. Jika penyimpanan gagal, pertahankan masukan yang masih bisa dipakai.

## 3. Aturan bisnis dan hak akses

### Isolasi workspace

Orbit menggunakan *multi-tenancy*, yaitu satu aplikasi yang melayani banyak organisasi dengan data terpisah. Satu akun dapat bergabung ke beberapa workspace dan memiliki peran berbeda di masing-masing workspace.

- Semua proyek berada di satu workspace. Setiap issue berada di satu proyek.
- Server memeriksa keanggotaan, peran, dan hubungan antarobjek pada setiap permintaan. Mengganti ID pada URL tidak boleh membuka data organisasi lain.
- Daftar, pencarian, statistik, dan ekspor hanya mencakup objek yang boleh dilihat pengguna.
- Satu akun hanya memiliki satu keanggotaan aktif per workspace. Anggota proyek harus menjadi anggota workspace tersebut.

### Matriks izin awal

Orbit memakai *Role-Based Access Control* (RBAC), yaitu pemberian izin berdasarkan peran. Peran berlaku di dalam workspace yang bersangkutan.

| Tindakan | Owner | Admin | Member |
| --- | --- | --- | --- |
| Mengelola pengaturan workspace | Ya | Ya | Tidak |
| Transfer kepemilikan atau hapus workspace | Ya | Tidak | Tidak |
| Undang dan kelola anggota selain Owner | Ya | Ya | Tidak |
| Buat, ubah, arsipkan proyek dan atur anggotanya | Ya | Ya | Tidak |
| Lihat proyek dan dashboard | Semua proyek | Semua proyek | Proyek yang diikuti |
| Buat, ubah, dan pindahkan issue | Semua proyek | Semua proyek | Proyek yang diikuti |
| Membuat, memulai, dan menutup sprint | Ya | Ya | Tidak |
| Menautkan identitas GitHub pribadi | Ya | Ya | Ya |
| Hubungkan, sinkronkan ulang, putuskan repositori dan atur otomatisasi | Ya | Ya | Tidak |
| Lihat detail GitHub setelah verifikasi izin repositori | Semua proyek | Semua proyek | Proyek yang diikuti |
| Mencatat hasil QA | Semua proyek | Semua proyek | Proyek yang diikuti |
| Mengelola langganan (fase 3) | Ya | Tidak | Tidak |
| Hapus issue | Ya | Ya | Perlu diputuskan |
| Berkomentar pada fase 2 | Semua proyek | Semua proyek | Proyek yang diikuti |

- Satu workspace memiliki tepat satu Owner. Owner harus memindahkan kepemilikan sebelum keluar. Admin tidak dapat mengambil alih kepemilikan melalui perubahan peran.
- Undangan terikat pada workspace dan email tujuan. Undangan yang sudah dipakai, dibatalkan, atau kedaluwarsa tidak dapat diterima.
- Setelah anggota dikeluarkan, aksesnya ke workspace itu berakhir. Keanggotaan di workspace lain tetap berlaku.

### Izin GitHub dan pemisahan data

- Izin Orbit berlaku bersama izin GitHub. Untuk menghubungkan repositori, pengguna harus berwenang di kedua sisi. Jika pemasangan memerlukan persetujuan organisasi, tampilkan status menunggu persetujuan.
- Untuk MVP, satu proyek dipetakan ke maksimal satu repositori. Satu repositori hanya punya satu pemetaan aktif di Orbit. Tolak pemetaan ganda tanpa membocorkan nama workspace lain.
- Verifikasi akses repositori pengguna sebelum menampilkan metadata privat, termasuk di hasil pencarian, riwayat, notifikasi, dan laporan. Jika izin tidak tersedia, tampilkan hanya data issue Orbit dan petunjuk akses. Jangan memakai izin instalasi saja untuk membuka data kepada pengguna.
- Ketika akses dicabut, instalasi dihapus, atau koneksi diputus, sembunyikan metadata terkait, hentikan sinkronisasi dan otomatisasi, serta batalkan pekerjaan tertunda untuk koneksi itu. Issue dan catatan QA tetap tersedia bagi anggota proyek. Sambungan baru harus melewati pemeriksaan izin kembali.

### Proyek, issue, dan Kanban

| Objek | Informasi utama |
| --- | --- |
| Proyek | Nama, deskripsi, status, tanggal mulai, tenggat, anggota |
| Issue | Kode tampilan seperti TOK-42, judul, deskripsi, status, prioritas, penanggung jawab, tenggat, label, posisi |
| Status proyek | Planning, In Progress, On Hold, Completed, Archived |
| Kolom Kanban | Backlog, Todo, In Progress, Review, Done |
| Prioritas | Low, Medium, High, Urgent |

- Hanya anggota proyek yang dapat ditunjuk sebagai penanggung jawab. Issue boleh belum ditugaskan.
- Memindahkan kartu harus menyimpan status dan urutan. Jika penyimpanan gagal, kembalikan kartu ke posisi terakhir yang tersimpan dan tampilkan pesan.
- Usulan awal untuk konflik perubahan memakai nomor versi issue. Jika dua orang mengubah versi yang sama, perubahan kedua mendapat pemberitahuan konflik dan pilihan memuat ulang.
- Proyek yang diarsipkan tetap bisa dibaca dan tidak masuk daftar proyek aktif. Issue yang dihapus tidak ikut dihitung.

### Siklus issue dan sprint

- Kode issue unik dalam workspace. Bug menyimpan langkah reproduksi, hasil aktual, dan hasil yang diharapkan. Feature dan Task menyimpan kriteria selesai. Tampilkan alasan saat perubahan ditolak.
- Aturan perpindahan status (*state machine*) mengizinkan Backlog → Todo → In Progress → Review → Done. Review dapat kembali ke In Progress jika pengujian gagal. Issue Done dapat dibuka kembali ke In Progress dengan alasan. Backend menolak transisi lain tanpa mengubah kartu. Pengembalian ke backlog saat penutupan sprint mengikuti aturan khusus di bawah.
- Satu proyek boleh memiliki beberapa sprint terencana dan maksimal satu sprint aktif. Setiap sprint memiliki nama, tujuan, tanggal mulai, tanggal selesai, dan status Planned, Active, atau Closed. Tanggal selesai tidak boleh mendahului tanggal mulai.
- Saat merencanakan sprint, pilih issue Backlog dari proyek yang sama. Satu issue hanya boleh dijadwalkan di satu sprint terbuka. Saat sprint dimulai, pindahkan issue terpilih ke Todo dan catat cakupan awal. Owner atau Admin dapat menambahkan issue Backlog ke sprint aktif dengan mencatat perubahan cakupan.
- Issue baru berstatus Backlog atau Todo. Jika dibuat di kolom Todo pada tampilan sprint aktif, issue langsung masuk sprint dan tercatat sebagai tambahan cakupan. Karena itu, tombol tersebut hanya tersedia bagi Owner dan Admin.
- Tanpa sprint, tim dapat memindahkan issue dari Backlog ke Todo dan melanjutkan alur Kanban. Papan proyek menampilkan seluruh issue yang boleh dilihat. Filter sprint hanya menampilkan issue sprint yang dipilih.
- Saat sprint ditutup, simpan daftar issue dan status akhirnya sebelum mengembalikan issue yang belum selesai ke Backlog. Simpan keduanya dalam satu transaksi. Laporan yang sudah ditutup tetap sama meskipun issue dibuka kembali.
- Laporan penutupan menampilkan jumlah issue awal, tambahan, selesai dan belum selesai. Contoh, dari 5 issue awal dan 1 tambahan, jika 4 selesai maka 2 kembali ke backlog.

### Perhitungan dashboard

- **Progres proyek** = jumlah issue Done ÷ jumlah seluruh issue yang belum dihapus × 100%. Contoh, 3 dari 4 issue menghasilkan 75%. Jika belum ada issue, tampilkan “Belum ada issue”.
- **Terlambat** berarti tenggat sudah lewat dan status belum Done. Issue tanpa tenggat tidak dihitung terlambat.
- **Issue saya** berisi issue yang ditugaskan kepada pengguna di workspace aktif dan masih boleh ia akses.
- Hitung statistik dari seluruh data yang sesuai dengan filter dan izin, termasuk data di luar halaman tabel yang sedang ditampilkan.

## 4. Kriteria penerimaan MVP

Setiap baris menggambarkan perilaku yang bisa diuji. Ini merupakan rencana pengujian untuk aplikasi yang akan dibangun.

| ID | Fitur | Skenario | Hasil yang diharapkan |
| --- | --- | --- | --- |
| U-01 | FR-01 | Pengguna keluar lalu memakai sesi lama untuk membuka proyek | Server menolak permintaan |
| U-02 | FR-02, FR-03 | Pembuatan workspace berhasil atau gagal saat menyimpan Owner | Keduanya tersimpan bersama atau seluruh perubahan dibatalkan |
| U-03 | FR-02, FR-04 | Anggota workspace A meminta proyek privat B langsung melalui ID | Tidak ada data B yang dikembalikan |
| U-04 | FR-03 | Undangan diterima oleh akun lain atau dipakai dua kali | Permintaan ditolak dan tidak ada keanggotaan tambahan |
| U-05 | FR-03 | Owner mencoba keluar tanpa transfer | Sistem meminta Owner menunjuk pengganti |
| U-06 | FR-04 | Member mencoba membuat proyek melalui API | Server menolak dan proyek tidak terbentuk |
| U-07 | FR-05 | Penanggung jawab yang dipilih bukan anggota proyek | Perubahan ditolak dan data sebelumnya tetap tersimpan |
| U-08 | FR-06 | Kartu In Progress dipindahkan ke Review di antara dua kartu, lalu halaman dimuat ulang | Status dan posisi kartu tetap sama |
| U-09 | FR-06 | Dua pengguna menyimpan perubahan atas versi issue yang sama | Perubahan pertama tidak tertimpa tanpa pemberitahuan |
| U-10 | FR-09 | Proyek memiliki 4 issue, 3 Done dan 1 Todo yang lewat tenggat | Progres 75% dan 1 issue terlambat |
| U-11 | FR-09 | Member hanya mengikuti satu dari tiga proyek | Daftar dan angka dashboard hanya mencerminkan proyek yang boleh dilihat |
| U-12 | FR-01, FR-08 | Pengguna memakai tautan reset password yang sudah pernah dipakai | Sistem menolak reset kedua |
| U-13 | FR-03 | Anggota dikeluarkan saat masih memiliki sesi aktif | Permintaan berikutnya ke workspace tersebut ditolak |

### Uji tambahan alur pengembangan software

| ID | Fitur | Skenario | Hasil yang diharapkan |
| --- | --- | --- | --- |
| U-14 | FR-05, FR-06 | Member memindahkan issue dari Todo langsung ke Done melalui API | Perubahan ditolak. Status dan posisi lama tetap tersimpan |
| U-15 | FR-12 | Admin mencoba memulai dua sprint sekaligus dalam satu proyek | Hanya satu sprint yang aktif |
| U-16 | FR-12 | Admin menambahkan issue milik proyek lain ke sprint | Sistem menolak dan cakupan sprint tidak berubah |
| U-17 | FR-09, FR-12 | Dari 6 issue hanya 4 Done saat sprint ditutup. Salah satu issue kemudian dibuka lagi | Dua issue yang belum selesai kembali ke backlog. Laporan lama tetap mencatat 4 dari 6 selesai |
| U-18 | FR-14 | Batas permintaan terlampaui pada endpoint yang dilindungi | API mengembalikan HTTP 429 dan memberi tahu kapan pengguna bisa mencoba lagi |
| U-19 | FR-16 | Pengguna membuka issue dari backlog yang sudah difilter lalu menekan Esc | Panel tertutup. Filter, posisi gulir, dan fokus pada baris semula tetap terjaga |
| U-20 | FR-16 | Pengguna berpindah workspace saat panel terbuka | Panel lama tertutup dan pencarian tidak menampilkan data workspace sebelumnya |
| U-21 | FR-06, FR-16 | Pengguna memakai keyboard untuk memindahkan kartu In Progress ke Review lalu memuat ulang | Status Review tersimpan dan perubahan bisa dilakukan tanpa menyeret kartu |

### Uji integrasi GitHub

| ID | Fitur | Skenario | Hasil yang diharapkan |
| --- | --- | --- | --- |
| U-22 | GH-01 | Member mencoba menghubungkan repositori, lalu Admin yang berwenang mencoba | Member ditolak. Admin dapat memilih repositori yang diizinkan dan melihat status terhubung |
| U-23 | GH-02, GH-04 | Budi melakukan push ke `fix/TOK-42-payment-button` dengan otomatisasi aktif | TOK-42 berpindah dari Todo ke In Progress satu kali. Branch dan commit muncul di Development |
| U-24 | GH-02 | Push menyebut TOK-420, dua kode yang bertentangan, atau kode proyek lain | Tidak ada perpindahan pada TOK-42. Kode ambigu ditandai untuk diperiksa |
| U-25 | GH-03, GH-04 | PR Draft menjadi siap ditinjau, reviewer meminta revisi, lalu developer meminta review ulang | Kartu mengikuti In Progress → Review → In Progress → Review. Setiap perubahan tercatat |
| U-26 | GH-05 | Hasil lulus dari commit lama tiba setelah commit terbaru gagal | Indikator tetap menunjukkan kegagalan pada commit terbaru |
| U-27 | GH-05, GH-07 | PR terakhir di-merge, lalu QA meluluskan perbaikan | Sebelum QA kartu tetap Review dan muncul di Menunggu QA. Setelah QA kartu Done dan keluar dari filter |
| U-28 | GH-04 | PR ditutup tanpa merge atau ada dua PR aktif untuk satu issue | Orbit tidak menyimpulkan pekerjaan selesai atau siap QA |
| U-29 | GH-04 | Admin menonaktifkan otomatisasi sebelum push berikutnya | Panel diperbarui dan status manual tidak berubah |
| U-30 | GH-06 | Tanda tangan webhook salah atau pasangan instalasi dan repositori tidak cocok | Tidak ada perubahan data proyek atau pekerjaan sinkronisasi untuk pesan tersebut |
| U-31 | GH-06, FR-10 | Kiriman sukses diterima dua kali, lalu ada peristiwa lama setelah perubahan manual | Satu perubahan dan satu catatan. Status terbaru tidak mundur |
| U-32 | GH-01, GH-03 | Pengguna kehilangan hak baca repositori privat atau berpindah workspace | API, panel, pencarian dan laporan tidak mengungkap metadata yang tidak lagi boleh diakses |
| U-33 | GH-06 | Sinkronisasi gagal sementara lalu Admin menjalankan sinkronisasi ulang | Status gangguan terlihat, Kanban manual tetap berfungsi, dan data pulih tanpa duplikasi |
| U-34 | GH-06 | Instalasi dicabut saat pekerjaan masih mengantre | Pekerjaan dihentikan, detail GitHub disembunyikan, dan issue tetap ada |
| U-35 | GH-05 | QA mengembalikan perbaikan dengan alasan lalu ada merge baru | Kartu kembali ke In Progress saat ditolak. Versi baru perlu keputusan QA tersendiri |

## 5. Kebutuhan kualitas sistem

| Aspek | Penerapan yang diusulkan |
| --- | --- |
| Keamanan | Periksa izin di backend, validasi masukan saat aplikasi berjalan, simpan password dan token sesi sebagai hash, hindari pencatatan token dan password |
| Integritas data | Gunakan relasi database, aturan keunikan, dan transaksi untuk perubahan yang harus berhasil bersama |
| Kinerja | Gunakan pagination untuk daftar panjang dan indeks berdasarkan pola pencarian. Ukur kueri lambat sebelum menambahkan cache |
| Keandalan | Batasi waktu tunggu layanan eksternal dan pastikan percobaan ulang tidak menggandakan perubahan |
| Kemudahan penggunaan | Dukung layar ponsel dan desktop. Sediakan perubahan status melalui menu sebagai alternatif drag and drop |
| Pemeliharaan | Pisahkan modul menurut tanggung jawab bisnis, dokumentasikan API dan jalankan tes otomatis |
| Pemantauan | Catat kegagalan dan durasi permintaan dengan ID pelacakan, tanpa memuat informasi sensitif |
| Pemulihan | Siapkan cadangan database dan uji pemulihannya sebelum menyimpan data pengguna nyata |

### Standar kualitas kode Orbit

**Setiap fitur Orbit wajib memiliki kode yang mudah dibaca, aman, mudah diuji, dan mudah diubah.** Standar ini berlaku sejak MVP untuk frontend, backend, dan pengujian. Jika waktu terbatas, kurangi cakupan fitur sambil mempertahankan pemeriksaan izin, validasi, dan pengujian perilaku utama.

| Area | Standar saat menulis dan meninjau kode |
| --- | --- |
| Penamaan | Gunakan nama yang menjelaskan tujuan dalam istilah domain Orbit. Contohnya, `canMoveIssue` untuk pemeriksaan izin dan `moveIssue` untuk tindakan. |
| Tanggung jawab | Pisahkan tampilan, aturan bisnis, dan akses data. Pada API, controller menerima permintaan, service menjalankan aturan bisnis, dan repository menangani kueri. Lihat pola modul di bagian 6. |
| Kesederhanaan | Pilih alur yang mudah ditelusuri. Satukan aturan bisnis yang sama agar tidak berubah di satu tempat saja. Buat abstraksi ketika tanggung jawabnya jelas. |
| TypeScript | Aktifkan `strict`. Perlakukan masukan eksternal sebagai `unknown` sampai tervalidasi. Hindari `any` dan pemaksaan tipe dengan `as` untuk membungkam kesalahan compiler. |
| Hak akses | Periksa izin di server untuk setiap operasi. Batasi kueri sesuai workspace dan proyek yang boleh diakses. Jangan mencatat password, token, atau isi permintaan sensitif. |
| Penanganan kegagalan | Tangani error jika ada tindakan pemulihan atau teruskan ke pemanggil. Berikan pesan yang dapat ditindaklanjuti dan hindari menampilkan data internal kepada pengguna. |
| Pengujian | Uji hasil yang dapat diamati. Sertakan alur berhasil, kondisi batas, dan kegagalan yang relevan. Untuk perbaikan bug, tambahkan tes yang membuktikan bug tersebut tidak muncul kembali. |
| Konsistensi | Gunakan konfigurasi formatter dan linter yang sama di komputer pengembang dan di CI, yaitu pemeriksaan otomatis setiap perubahan. Komentar menjelaskan alasan keputusan yang sulit dipahami dari kode. |

#### Contoh review fitur pemindahan kartu (FR-06)

Saat Budi menyeret kartu ke Review, antarmuka mengirim permintaan dan menampilkan hasilnya. Backend memeriksa apakah Budi boleh mengubah issue itu dan apakah kolom tujuan berada di proyek yang sama. Jika kartu sudah diubah orang lain, sistem memberi tahu Budi dan memuat versi terbaru. Pengujian memastikan perubahan yang ditolak tidak mengubah status atau posisi kartu di database.

#### Checklist sebelum fitur dianggap selesai

- [ ] Perilaku fitur sesuai dengan kriteria penerimaan yang relevan, termasuk kondisi gagal.
- [ ] Nama dan alur kode dapat dipahami saat review. Tidak ada kode mati, log debug sementara, atau perubahan di luar lingkup fitur.
- [ ] Masukan eksternal sudah divalidasi. Perubahan yang menyentuh data workspace telah diuji dengan akun yang berhak dan akun yang tidak berhak.
- [ ] Pemeriksaan format, lint, tipe TypeScript, tes terkait, dan build aplikasi yang terdampak lulus. Kegagalan pemeriksaan membuat CI gagal.
- [ ] Perubahan telah melalui code review. Dokumentasi API, aturan bisnis, dan langkah migrasi diperbarui jika terdampak.
- [ ] Konsep baru yang dipakai sudah dijelaskan dengan bahasa sederhana, dan keputusan penting tercatat di `docs/keputusan`.
- [ ] Pemilik proyek bisa menjelaskan alur fitur ini tanpa membaca ulang kodenya. Jika belum, bahas dulu sebelum lanjut ke tahap berikutnya.

## 6. Rancangan teknis awal

Mulai dengan **Modular Monolith**. Backend dijalankan sebagai satu aplikasi dengan modul terpisah untuk akun, workspace, anggota, proyek, issue, sprint, integrasi GitHub, dan laporan. Setiap modul memiliki tanggung jawab bisnis yang jelas.

```text
GitHub App → Webhook HTTPS → NestJS → Antrean pg-boss → Worker GitHub
                                                           ↓
Browser → Next.js → NestJS REST API → Modul issue ←─────────┘
                          │               ↓
                          │             Drizzle → PostgreSQL
                          ├── Fase 2 → Antrean pg-boss → Worker → Email pengingat
                          ├── Fase 2 → WebSocket → Pembaruan papan
                          └── Fase 3 → Layanan AI → LLM API
```

| Bagian | Pilihan awal |
| --- | --- |
| Struktur repo | Monorepo dengan pnpm workspaces, berisi `apps/web`, `apps/api`, dan `packages/contracts` |
| Frontend | Next.js, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query |
| Backend | NestJS, TypeScript, REST API, Zod untuk validasi, Swagger untuk dokumentasi |
| Autentikasi | Sesi tersimpan di database dengan cookie httpOnly |
| GitHub (rilis 3 dan 4) | GitHub App, REST API, webhook HTTPS dan pemroses latar belakang |
| Penyimpanan | PostgreSQL dan Drizzle ORM versi stabil (0.45 per Desember 2026), bukan 1.0 beta |
| Antrean | pg-boss, yang menyimpan pekerjaan di PostgreSQL |
| Pengujian | Vitest untuk logika dan integrasi, Playwright untuk alur pengguna di browser |
| Rilis | Docker dan GitHub Actions untuk pengujian serta deployment otomatis |
| Fase lanjutan | WebSocket untuk pembaruan langsung, LLM API untuk AI. Tambahkan Redis hanya jika pengukuran menunjukkan kebutuhan cache |

### Alasan pilihan utama

| Pilihan | Alasan | Konsekuensi |
| --- | --- | --- |
| Drizzle | Sintaksnya dekat dengan SQL, sehingga pemakaiannya sekaligus melatih PostgreSQL | Relasi dan kueri ditulis lebih eksplisit |
| pg-boss | Antrean persisten tersedia tanpa menjalankan Redis | Beban antrean ikut ditanggung database |
| Sesi di database | Akses bisa langsung dicabut saat pengguna keluar atau dikeluarkan (U-01 dan U-13) | Setiap permintaan memeriksa sesi ke database. Permintaan yang mengubah data perlu perlindungan CSRF |
| `packages/contracts` | Frontend dan backend memakai skema Zod yang sama | Perubahan kontrak bisa memengaruhi kedua aplikasi |

Catat setiap keputusan penting sebagai satu berkas pendek di `docs/keputusan`. Isinya masalah, pilihan, alasan, dan konsekuensi.

### Struktur repo dan pola modul

```text
orbit/
├── apps/
│   ├── web/                  Next.js
│   └── api/                  NestJS
│       └── src/
│           ├── database/     Skema Drizzle dan migrasi
│           └── modules/
│               └── issues/   Contoh modul
├── packages/
│   └── contracts/            Skema Zod dan tipe bersama
└── docs/
    └── keputusan/            Catatan keputusan
```

Semua modul backend memakai pembagian yang sama. Setelah memahami satu modul, modul lain bisa dibaca dengan cara serupa.

| Berkas pada modul issue | Tanggung jawab |
| --- | --- |
| `issues.controller.ts` | Menerima permintaan HTTP, memvalidasi masukan, dan memanggil service |
| `issues.service.ts` | Menjalankan alur bisnis, memeriksa izin, dan mengatur transaksi |
| `issues.repository.ts` | Menjalankan kueri Drizzle yang dibatasi workspace dan proyek |
| `issue-transitions.ts` | Aturan perpindahan status sebagai fungsi biasa, tanpa NestJS atau database, agar mudah diuji |

Buat berkas aturan terpisah hanya jika modul memang punya aturan bisnis. Modul sederhana cukup memakai tiga berkas pertama.

### Autentikasi

- Saat pengguna masuk, server membuat token acak. Browser menyimpannya di cookie `httpOnly`, `Secure`, dan `SameSite=Lax`. Database hanya menyimpan hash token beserta masa berlakunya.
- Keluar akan menghapus sesi. Reset password menghapus semua sesi pengguna tersebut.
- Keanggotaan workspace diperiksa pada setiap permintaan dan tidak disimpan di dalam sesi. Dengan begitu, pencabutan akses berlaku pada permintaan berikutnya.
- Server memeriksa asal permintaan (`Origin`) untuk setiap operasi yang mengubah data.

### Penerimaan dan pemulihan aktivitas GitHub

1. **Hubungkan.** Gunakan GitHub App dengan izin baca minimum untuk metadata, isi repositori yang diperlukan untuk commit, pull request, dan checks. Pisahkan otorisasi akun pengguna dari pemasangan aplikasi pada repositori. Simpan kredensial di server dan verifikasi akses pengguna untuk permintaan yang menampilkan data privat.
2. **Terima.** Endpoint `POST /webhooks/github` memeriksa tanda tangan pada isi permintaan asli sebelum memprosesnya. Periksa jenis, aksi, instalasi dan repositori. Tangani pencabutan instalasi berdasarkan ID instalasi walaupun tidak ada satu repositori spesifik.
3. **Antrekan.** Simpan pengiriman yang valid di `WebhookEvent` dengan kunci unik `X-GitHub-Delivery`, lalu buat pekerjaan pg-boss dalam transaksi yang sama. Beri respons sukses dalam 10 detik setelah penyimpanan berhasil. Jika gagal menyimpan, jangan mengakui keberhasilan. Jangan menyimpan token, kode sumber, atau seluruh isi webhook dalam log.
4. **Proses.** Worker memeriksa ulang koneksi dan melihat kondisi terkini lewat API bila urutan meragukan. Pantau `push`, `pull_request`, `pull_request_review`, `check_run`, dan perubahan akses instalasi. Simpan tautan dan perubahan kartu secara konsisten dengan pemeriksaan versi. Gunakan aturan perpindahan yang sama dengan Kanban manual.
5. **Pulihkan.** Catat status pemrosesan, jumlah percobaan, dan waktu sukses terakhir. Ulangi kegagalan sementara dengan jeda bertahap dan hormati batas API. Pengiriman sukses yang sama tidak diproses ulang. Pengiriman gagal boleh dicoba lagi tanpa menggandakan efek. Sinkronisasi manual memeriksa kembali tautan dan PR terkait yang terlewat sejak sinkronisasi terakhir.

Acuan implementasi GitHub meliputi [izin atas nama pengguna](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-with-a-github-app-on-behalf-of-a-user), [daftar webhook dan struktur data](https://docs.github.com/en/webhooks/webhook-events-and-payloads), dan [praktik penerimaan webhook](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks).

### Model data awal

| Entitas | Relasi atau aturan penting |
| --- | --- |
| User | Akun yang dapat bergabung ke beberapa workspace |
| Session | Hash token, pemilik, dan masa berlaku. Dihapus saat keluar atau reset password |
| AccountToken | Hash token sekali pakai untuk verifikasi email dan reset password, beserta masa berlaku dan waktu pemakaian |
| Workspace, WorkspaceMember | Keanggotaan menghubungkan User dan Workspace serta menyimpan peran. Pasangan pengguna dan workspace harus unik |
| Invitation | Menyimpan workspace, email tujuan, peran, masa berlaku, dan status |
| Project, ProjectMember | Proyek dimiliki satu workspace. Keanggotaan proyek mengacu pada anggota workspace yang sama |
| Issue, IssueStatus | Issue dimiliki satu proyek. Status dan posisi menentukan letak kartu |
| Sprint, SprintIssue | Sprint milik satu proyek. Simpan keikutsertaan issue, waktu penambahan, dan status saat penutupan agar riwayat tidak hilang |
| IssueTransition | Riwayat perubahan status dan waktu untuk menghitung durasi pengerjaan |
| GitHubIdentity, RepositoryConnection | Hubungkan akun Orbit dengan ID GitHub serta proyek dengan ID instalasi, ID repositori, pengaturan otomatisasi dan status koneksi |
| WebhookEvent | ID pengiriman unik, sumber, jenis, aksi, status pemrosesan, waktu, dan jumlah percobaan |
| IssueDevelopmentLink | Hubungan issue dengan branch, commit, atau PR dalam repositori terhubung. Simpan kunci objek yang unik per tautan |
| PullRequestCheck, QAResult | Kaitkan checks dengan commit yang diperiksa. Simpan keputusan QA, versi yang diuji, waktu, pelaku, dan alasan bila dikembalikan |
| Subscription, PaymentEvent | Fase 3 mencatat paket workspace dan kejadian pembayaran yang sudah diproses |
| IssueAssignee | Menghubungkan issue dengan anggota proyek jika dipilih dukungan beberapa penanggung jawab |
| Label, IssueLabel | Menghubungkan issue dengan label yang tersedia dalam lingkup proyek atau workspace |
| Comment, Attachment, Notification, ActivityLog | Entitas fase 2 yang harus mengikuti izin akses objek asalnya |

### Contoh alur teknis saat kartu dipindahkan

1. Frontend mengirim ID issue, status tujuan, posisi, dan versi terakhir yang dilihat pengguna.
2. Backend memvalidasi data, identitas pengguna, izin proyek, dan kesesuaian status tujuan.
3. Database menyimpan perubahan dalam satu transaksi jika versi masih sesuai.
4. Frontend menampilkan hasil tersimpan. Jika terjadi konflik, tampilkan pemberitahuan dan muat data terbaru.
5. Pada fase 2, perubahan yang berhasil dapat memicu pencatatan aktivitas, notifikasi, dan pembaruan layar anggota lain.

## 7. Urutan pengembangan

Pengembangan mengikuti urutan rilis tanpa tenggat hari. Sebuah rilis selesai jika semua skenario ujinya lulus, hasilnya sudah di-deploy, dan konsepnya sudah dipahami.

| Rilis | Cakupan | Yang dipelajari | Skenario uji |
| --- | --- | --- | --- |
| 1 · Kanban manual | FR-01, FR-04, FR-05, FR-06, FR-16. Buat dan pilih workspace (FR-02), email akun (FR-08), riwayat perubahan status manual (FR-10), batas login dan reset password (FR-14) | NestJS, PostgreSQL, sesi, isolasi data, transaksi, CI dan deployment | U-01, U-02, U-03, U-06, U-07, U-08, U-09, U-12, U-14, U-18, U-19, U-20, U-21 |
| 2 · Tim dan sprint | FR-03, FR-09, FR-12. Bergabung dan keluar workspace (FR-02), email undangan (FR-08), batas undangan (FR-14) | RBAC lengkap, aturan bisnis, penyimpanan laporan yang tidak berubah | U-04, U-05, U-10, U-11, U-13, U-15, U-16, U-17 |
| 3 · GitHub mode baca | GH-01, GH-02, GH-06. Panel Development tanpa checks (GH-03) | GitHub App, webhook, antrean, *idempotency*, pencabutan akses | U-22, U-24, U-30, U-32, U-33, U-34 |
| 4 · Otomatisasi dan QA | GH-04, GH-05, GH-07. Checks pada panel Development (GH-03), riwayat dari GitHub (FR-10) | Urutan peristiwa, konflik, pemulihan | U-23, U-25, U-26, U-27, U-28, U-29, U-31, U-35 |

- Pemeriksaan peran Owner, Admin, dan Member sudah berjalan sejak rilis 1. Sebelum undangan tersedia, anggota lain untuk pengujian dibuat lewat data contoh (*seed*).
- Fitur dari rilis berikutnya tidak ditampilkan sebagai tombol kosong. Misalnya, menu GitHub baru muncul pada rilis 3.
- Pengiriman webhook ganda sudah diuji sejak rilis 3. U-31 diuji lengkap pada rilis 4 karena melibatkan perpindahan kartu.

### Tahapan rilis 1

Kerjakan satu tahap sampai selesai sebelum melanjutkan. Setiap tahap berisi kode, tes, dan penjelasan konsep barunya.

| Tahap | Hasil yang bisa diperiksa | Konsep baru |
| --- | --- | --- |
| 1. Fondasi | Web, API, dan PostgreSQL berjalan di komputer lokal. CI memeriksa format, lint, tipe, tes, dan build | Monorepo, modul dan *dependency injection* NestJS, migrasi |
| 2. Akun | Daftar, verifikasi, masuk, keluar, dan reset password berfungsi | Hash password, sesi, cookie, guard NestJS |
| 3. Workspace | Data dua workspace terbukti terpisah | Transaksi, relasi, aturan keunikan, *multi-tenancy* |
| 4. Proyek | Proyek bisa dikelola sesuai peran | Otorisasi, pagination, filter |
| 5. Issue | Issue bisa dibuat, diubah, dicari, dan dibuka di panel detail | Indeks, state machine, nomor versi |
| 6. Kanban | Kartu bisa dipindah dengan mouse dan keyboard, serta konflik terdeteksi | Pengurutan, *optimistic update*, penanganan konflik |
| 7. Deploy | Aplikasi bisa dibuka lewat HTTPS dengan data fiktif | Docker, variabel lingkungan, cadangan database |

**Kriteria rilis MVP.** Berlaku setelah rilis 4. Jalankan U-01 sampai U-35 dan catat hasilnya. Peragakan alur TOK-42 menggunakan GitHub App dan repositori uji nyata dengan data fiktif. Tunjukkan tautan dari issue ke PR, perubahan kartu, hasil checks, dan verifikasi QA. Buktikan bahwa pemutusan akses melindungi metadata privat dan Kanban manual tetap bisa dipakai. Sertakan panduan instalasi, konfigurasi webhook, migrasi, pengujian, dan pemulihan koneksi. Jika pengerjaan terlalu besar, pecah tahapnya tanpa mengurangi pengujian akses.

### Fase 2 — Integrasi dan kerja tim

| Fitur | Alur dan syarat penerimaan |
| --- | --- |
| Perluasan GitHub | Dukung beberapa repositori per proyek, statistik waktu tunggu review, dan sinkronisasi GitHub Issues setelah aturan konflik serta izin tulis disepakati |
| Kanban real-time | Kirim perubahan yang sudah tersimpan melalui WebSocket hanya kepada anggota yang berhak. Setelah tersambung kembali, muat kondisi terbaru. Perubahan versi lama tetap ditolak |
| Kolaborasi dan pengingat | Tambahkan komentar, lampiran, mention, dan riwayat. Jadwalkan pengingat untuk issue terbuka yang mendekati tenggat. Periksa kembali status dan akses saat worker berjalan agar penerima yang sudah keluar tidak diberi notifikasi |
| Analitik proyek | Hitung waktu dari In Progress pertama sampai Done, jumlah issue selesai per periode, dan grafik sisa pekerjaan per hari. Tampilkan tanggal pengukuran dan perubahan cakupan agar tim dapat menafsirkan hasilnya |
| Batas API | Terapkan kuota per workspace dan jenis operasi. Uji bahwa satu tim yang melewati kuota tidak menghabiskan kuota tim lain. Gunakan cache sesuai izin setelah mengukur kebutuhan |

### Fase 3 — Langganan dan asisten AI

- **Langganan.** Owner dapat memilih paket, melihat batas anggota dan membatalkan perpanjangan. Verifikasi pemberitahuan pembayaran dari penyedia. Terapkan *idempotency*, yaitu memproses pemberitahuan yang sama berulang kali dengan satu dampak bisnis. Uji pembayaran gagal, pembatalan, dan penurunan paket tanpa menghapus data tim.
- **AI Sprint Summary.** Gunakan laporan sprint untuk membuat draf ringkasan tujuan, issue selesai, hambatan dan pekerjaan tersisa. Sertakan tautan ke issue sumber. Cocokkan angka dengan laporan asli dan minta pengguna meninjau sebelum membagikan.
- **Asisten proyek.** Buat usulan issue dari deskripsi fitur, draf laporan harian, dan peringatan risiko beserta bukti. Ubah pencarian bahasa sehari-hari menjadi filter yang diperiksa backend.
- **Batas akses.** Batasi sumber data AI sesuai akses pengguna. Jangan mengirim rahasia atau isi repositori privat tanpa persetujuan. Uji dengan dua workspace dan pastikan ringkasan tidak mencampur data.

## 8. Keputusan yang masih terbuka

| Keputusan | Usulan awal | Dampak |
| --- | --- | --- |
| Otomatisasi GitHub | Mulai dalam mode baca sampai Admin atau Owner mengaktifkan perpindahan kartu | Tim dapat memeriksa pemetaan sebelum memberi izin otomatisasi |
| Pemetaan repositori | Satu repositori per proyek pada MVP | Dukungan monorepo lintas proyek memerlukan aturan pemetaan tambahan |
| Tata letak desktop | Sidebar kiri, tab proyek, dan panel kanan. Tentukan ukuran minimum dari prototipe | Menentukan kapan panel beralih ke tampilan penuh |
| Alur review | Gunakan Review untuk pemeriksaan kode dan QA pada MVP | Tentukan apakah penguji harus berbeda dari pelaksana |
| Kuota dan paket | Uji batas endpoint sebelum rilis. Tentukan paket dan penyedia pembayaran pada fase 3 | Memengaruhi pembatasan API dan hak akses setelah pembayaran |
| Visibilitas proyek | Member hanya melihat proyek yang diikuti | Menentukan kueri daftar, dashboard, dan otorisasi |
| Hak hapus issue | Member hanya boleh menghapus issue yang dibuat sendiri | Menentukan izin dan pengujian penghapusan |
| Penanggung jawab | Satu orang per issue untuk MVP | Menentukan relasi database dan komponen pemilih anggota |
| Kolom Kanban | Lima kolom tetap pada MVP | Memengaruhi pengurutan dan aturan progres |
| Tenggat | Tanggal tanpa jam mengikuti akhir hari di zona waktu workspace | Menentukan kapan issue dianggap terlambat |
| Undangan | Tentukan masa berlaku sebelum rilis 2 | Memengaruhi alur penerimaan dan pengiriman ulang |
| Penyedia email | Tentukan sebelum tahap Akun pada rilis 1. Selama pengembangan, gunakan penampung email lokal | Diperlukan untuk verifikasi, reset password, dan undangan |
| Pengiriman email | Kirim langsung dari API dengan batas waktu dan tombol kirim ulang sampai pg-boss dipasang pada rilis 3 | Menjaga rilis 1 tetap sederhana, tetapi email yang gagal belum dicoba ulang otomatis |
| Masa berlaku sesi | 30 hari sejak aktivitas terakhir | Memengaruhi kenyamanan dan risiko sesi yang dicuri |
| Menunggu QA | Hitung dari PR yang digabung dan hasil QA untuk versi itu. Jangan simpan sebagai status issue | Mencegah status dan data GitHub saling bertentangan |
| Tempat deployment | Tentukan sebelum tahap Deploy pada rilis 1. Web dan API memakai domain utama yang sama | Memengaruhi cookie sesi, biaya, dan cadangan database |
| Versi TypeScript | Uji kecocokan versi terbaru dengan NestJS pada tahap Fondasi sebelum menguncinya | Memengaruhi decorator, build, dan alat pengujian |
| Operasional | Tentukan target beban, waktu respons, dan pemulihan sebelum peluncuran publik | Menentukan uji beban, pemantauan, dan cadangan |

**Langkah pertama saat mulai membangun.** Kerjakan tahap Fondasi pada rilis 1. Hasilnya adalah web, API, dan database yang berjalan di komputer lokal serta CI yang lulus.

**Percobaan sebelum rilis 3.** Siapkan satu repositori uji, dua workspace fiktif, dan issue TOK-42. Buktikan bahwa push yang sah hanya menautkan commit ke proyek tujuan. Gunakan hasilnya untuk memeriksa desain izin, data, dan alur panel Development.

## Riwayat perubahan

| Versi | Perubahan |
| --- | --- |
| 0.5 | Ganti Prisma dengan Drizzle. Tetapkan pg-boss, sesi database, monorepo, dan pola modul. Ganti jadwal 30 hari dengan empat rilis. Batasi tombol tambah issue dan perjelas perilaku panel detail |
| 0.4 | GitHub menjadi fitur unggulan MVP. Tambahkan GH-01 sampai GH-07, skenario U-22 sampai U-35, alur QA, dan revisi jadwal |
| 0.3 | Fokus pada tim pengembangan software, alur issue dan sprint, UI desktop, integrasi GitHub, analitik, langganan dan AI Sprint Summary |
| 0.2 | Menambahkan standar kualitas kode, contoh review FR-06, dan checklist penyelesaian fitur |
| 0.1 | Draf pertama berdasarkan pembahasan Orbit, dengan usulan prioritas MVP, aturan bisnis, dan kriteria penerimaan |
