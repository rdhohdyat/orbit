# Sprint 3 · Akun GitHub dan repositori

Baca [Akun](sprint-1-akun.md) lebih dulu, terutama bagian sesi dan token. Untuk mencobanya, siapkan [GitHub App](../github-app.md).

## Perjalanan menautkan akun

1. Pengguna menekan **Tautkan akun GitHub**. Web memanggil `POST /api/github/authorize`.
2. `github-accounts.service.ts` membuat `state` acak, menyimpannya untuk sesi itu, lalu mengembalikan alamat izin GitHub.
3. Browser membuka GitHub. Pengguna memberi izin di sana, jadi Orbit tidak pernah melihat password GitHub.
4. GitHub mengembalikan browser ke `/api/github/callback` dengan `state` dan `code`.
5. Service memeriksa `state`, menukar `code` dengan token, lalu menyimpan token itu dalam bentuk terenkripsi.
6. Browser kembali ke halaman Orbit yang tadi dibuka.

Alur ini disebut OAuth.

## Konsep baru

### `state` mencegah tautan yang bukan dimulai pengguna

Tanpa `state`, penyerang bisa mengirim tautan callback berisi `code` miliknya. Korban yang mengekliknya akan bertaut ke akun GitHub penyerang tanpa sadar.

Karena itu `state` terikat pada sesi, berlaku 10 menit, dan dihapus begitu dibaca. Membaca dan menghapus dilakukan dalam satu perintah SQL, sehingga dua permintaan bersamaan tidak bisa memakai nilai yang sama.

### Hash dan enkripsi punya tugas berbeda

|                   | Hash                             | Enkripsi                          |
| ----------------- | -------------------------------- | --------------------------------- |
| Bisa dikembalikan | Tidak                            | Bisa, dengan kunci                |
| Dipakai untuk     | Token sesi dan token email       | Token GitHub                      |
| Alasannya         | Orbit cukup mencocokkan nilainya | Orbit harus mengirimnya ke GitHub |

`token-cipher.ts` memakai AES-256-GCM. IV acak membuat dua token yang sama terlihat berbeda di database, dan tag membuat nilai yang diubah langsung ketahuan.

### Token yang hanya bisa dipakai sekali

Token akses GitHub berlaku 8 jam. Penggantinya diminta dengan refresh token, yang hanya bisa dipakai satu kali.

Jika dua permintaan memperbarui token bersamaan, permintaan kedua memakai refresh token yang sudah hangus dan tautan akun bisa hilang. `github-tokens.service.ts` mengunci barisnya dengan `for update`. Permintaan kedua menunggu, membaca ulang, lalu memakai hasil permintaan pertama.

### Data dari browser tidak dipercaya

Browser mengirim `installationId` dan `repositoryId`. Siapa pun bisa mengubah angkanya, jadi server meminta lagi daftar repositori dari GitHub dan mencocokkannya. Pengguna juga harus menjadi admin repositori itu.

### Dua izin yang berlaku bersama

Menjadi anggota proyek di Orbit tidak berarti boleh melihat repositorinya. `github-access.service.ts` bertanya ke GitHub memakai token **pengguna**. Token milik aplikasi hanya membuktikan bahwa aplikasinya punya akses.

Jika ditolak, API tidak mengirim nama repositorinya sama sekali. Menyembunyikannya di tampilan saja tidak cukup, karena isi balasan API bisa dibaca siapa pun lewat browser.

Hasilnya disimpan 60 detik agar GitHub tidak ditanya setiap saat.

### Menguji tanpa layanan asli

Semua percakapan dengan GitHub ada di `github.client.ts`. Tes menggantinya dengan `FakeGithub`, yang menyimpan akun dan repositori di memori. Tes jadi cepat, bisa dijalankan tanpa internet, dan bisa meniru gangguan.

Klien aslinya diuji terpisah di `github.client.spec.ts` dengan mengganti `fetch`.

## Batas yang diketahui

- Data dari repositori diterima lewat [webhook](sprint-3-webhook.md). Tampilannya dijelaskan di [Panel Development](sprint-3-development.md).
- Izin yang dicabut di GitHub baru berlaku di Orbit setelah paling lama 60 detik.
- Memutuskan akun menghapus token dari Orbit. Izinnya di GitHub tetap ada dan bisa dicabut di pengaturan GitHub.
