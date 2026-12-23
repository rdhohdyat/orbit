# Sprint 2 · Dashboard dan Issue saya

Baca [Workspace dan proyek](sprint-1-workspace-proyek.md) lebih dulu, terutama bagian hak akses.

## Perjalanan membuka dashboard

1. `dashboard-page.tsx` memanggil `useDashboard` di `lib/dashboard.ts`.
2. `dashboard.controller.ts` menerima permintaan dan meneruskannya ke service.
3. `dashboard.service.ts` memastikan pengguna adalah anggota workspace.
4. `dashboard.repository.ts` meminta database menghitung issue di setiap proyek yang boleh dilihat.
5. Service menjumlahkan hasil setiap proyek, lalu web menampilkannya.

## Konsep baru

### Menghitung di database

Cara yang tampak mudah adalah mengambil semua issue lalu menghitungnya di JavaScript. Dengan 5.000 issue, 5.000 baris dikirim hanya untuk mendapat tiga angka.

`listProgress` memakai `group by`, jadi database langsung mengembalikan satu baris per proyek. `count(*) filter (where ...)` menghitung beberapa hal sekaligus dalam satu kueri.

### Left join agar proyek kosong tetap muncul

`inner join` hanya mengembalikan proyek yang punya issue. `left join` tetap mengembalikan proyek kosong, dengan kolom issue berisi `null`.

Karena itu jumlahnya memakai `count(issues.id)`, yang melewati `null`. `count(*)` akan menghitung baris kosong itu sebagai satu issue.

Syarat "belum dihapus" ditulis di bagian join, bukan di `where`. Jika ditaruh di `where`, proyek yang semua issuenya sudah dihapus ikut hilang.

### Nol persen berbeda dengan belum ada data

Proyek tanpa issue akan membuat pembagian dengan nol, yang hasilnya `NaN` di JavaScript. `progressPercent` mengembalikan `null`, dan web menampilkan "Belum ada issue".

Persentase dibulatkan ke bawah, agar 199 dari 200 tidak tampil sebagai 100%.

### Satu aturan akses di satu tempat

Daftar proyek, pencarian, dashboard, dan Issue saya sama-sama harus menyembunyikan proyek yang tidak diikuti Member. Sebelumnya aturan itu ditulis ulang di setiap kueri. Jika satu tempat lupa diperbarui, data bisa bocor.

Sekarang aturannya ada di `visible-projects.ts`, dan keempat kueri memakainya.

### "Hari ini" bergantung pada tempat

Saat di Jakarta sudah tanggal 24, server yang memakai UTC bisa masih tanggal 23. `issue-due-date.ts` menghitung tanggal memakai zona waktu workspace. Filter "Terlambat" dan dashboard memakai aturan yang sama, jadi angkanya tidak akan berbeda.

### Memuat ulang data yang saling terkait

Mengubah penanggung jawab di panel juga mengubah angka di sidebar. `useRefreshIssues` memuat ulang data proyek dan ringkasannya sekaligus, dan dipakai setiap kali issue atau sprint berubah.

## Batas yang diketahui

- Proyek yang diarsipkan tidak dihitung dan tugasnya tidak muncul di Issue saya.
- Perubahan dari orang lain baru terlihat setelah halaman dibuka lagi atau jendelanya kembali aktif.
- Daftar tugas yang sudah selesai belum dibagi per halaman.
