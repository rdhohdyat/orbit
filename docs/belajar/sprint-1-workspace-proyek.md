# Sprint 1 · Workspace dan proyek

Baca [Akun dan sesi](sprint-1-akun.md) lebih dulu. Di sana dijelaskan **siapa** penggunanya. Di sini dijelaskan **apa yang boleh** ia lakukan.

## Perjalanan saat membuat proyek

1. `create-project-dialog.tsx` memeriksa isian dan mengirim `POST /api/workspaces/:workspaceId/projects`.
2. `SessionGuard` mengenali pengguna dari cookie.
3. `projects.controller.ts` memeriksa bahwa ID berupa UUID dan isiannya sah.
4. `projects.service.ts` meminta `AccessService` membaca peran pengguna di workspace itu.
5. `assertAllowed(canManageProjects(role))` menolak Member.
6. `projects.repository.ts` menyimpan proyek.

## Konsep baru

### Memisahkan data tiap workspace

Semua workspace memakai tabel yang sama, jadi setiap kueri harus menyaring `workspaceId`. Kesalahan yang umum adalah mencari proyek hanya dari `projectId`. Orang yang mengetahui ID itu bisa membaca data tim lain.

Ada tiga lapis pengaman:

1. `AccessService` memeriksa keanggotaan di setiap permintaan. Karena peran tidak disimpan di sesi, pencabutan akses langsung berlaku.
2. Kueri di repository menyaring `workspaceId` dan `projectId` bersama-sama.
3. Database menolak anggota proyek yang berasal dari workspace lain lewat _composite foreign key_ di `schema/projects.ts`.

### 404 dan 403

| Keadaan                       | Jawaban | Alasan                                          |
| ----------------------------- | ------- | ----------------------------------------------- |
| Bukan anggota workspace       | 404     | Keberadaan workspace tidak boleh diketahui      |
| Member membuka proyek lain    | 404     | Keberadaan proyek tidak boleh diketahui         |
| Member mencoba membuat proyek | 403     | Ia sudah tahu workspace-nya, hanya tidak berhak |

### Izin sebagai fungsi biasa

`packages/contracts/src/permissions.ts` berisi fungsi seperti `canManageProjects(role)`. API memakainya untuk menolak tindakan, sedangkan web memakainya untuk menyembunyikan tombol. Menyembunyikan tombol hanya soal kenyamanan. Pengamannya tetap API.

### Aturan yang dijaga database

- **Satu Owner per workspace:** unique index parsial hanya mencatat baris dengan peran `owner`.
- **Kunci proyek unik per workspace:** dua permintaan bersamaan dengan kunci `TOK` tidak bisa sama-sama berhasil. Karena itu kode langsung mencoba menyimpan dan membaca hasilnya, bukan memeriksa dulu.
- **Tenggat tidak sebelum tanggal mulai:** dijaga oleh `CHECK`.

### Membuat workspace dalam transaksi

Workspace tanpa Owner tidak bisa dikelola siapa pun. Karena itu workspace dan Owner disimpan dalam satu transaksi. Tes U-02 sengaja menggagalkan penyimpanan Owner, lalu memastikan workspace-nya ikut batal.

### Cache dan URL di web

- **Kunci cache memuat ID workspace.** Lihat `workspaceKey` di `lib/workspaces.ts`. Tanpa ID, data dua workspace bisa tertukar.
- **Pencarian disimpan di URL.** Hasilnya tetap sama setelah halaman dimuat ulang, dan tautannya bisa dibagikan.
- **`QueryState` menyembunyikan data lama saat akses dicabut,** tetapi mempertahankannya saat jaringan terganggu.

## Coba sendiri

1. Jalankan `pnpm db:seed`, lalu masuk sebagai `rani@orbit.test` dan `budi@orbit.test` di dua browser. Bandingkan menunya.
2. Sebagai Rani, buka Aplikasi Kasir dan salin alamatnya. Buka alamat itu sebagai Budi.
3. Sebagai Rani, keluarkan Budi dari Toko Online. Muat ulang browser Budi.
4. Di `projects.repository.ts`, hapus sementara `eq(projects.workspaceId, workspaceId)` dari `inWorkspace`, lalu jalankan `pnpm test`. Tesnya mungkin tetap lulus karena `AccessService` sudah menolak lebih dulu. Itulah gunanya pengaman berlapis. Kembalikan setelah selesai.

## Untuk proyek baru

Yang bisa langsung ditiru: `modules/access` sebagai satu pintu pemeriksaan akses, fungsi izin yang dipakai bersama, dan tes yang mencoba membaca data milik workspace lain.
