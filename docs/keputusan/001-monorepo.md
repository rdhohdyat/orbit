# 001 · Monorepo dengan pnpm

**Masalah.** Web dan API harus sepakat tentang bentuk data. Jika kodenya terpisah repo, perubahan di satu sisi mudah terlewat di sisi lain.

**Pilihan.** Satu repo dengan pnpm workspaces. `packages/contracts` berisi skema Zod yang dipakai web dan API.

**Alasan.** Satu perubahan bisa mencakup API, web, dan kontraknya sekaligus. Jika tidak cocok, pemeriksaan tipe langsung gagal.

**Konsekuensi.** `packages/contracts` harus dibangun sebelum aplikasi lain. Script di root sudah mengurusnya.
