# 005 · Vitest, bukan Jest

**Masalah.** Rencana awal di ORBIT.md memakai Jest. Namun, proyek baru NestJS 12 memakai modul ESM.

**Pilihan.** Vitest untuk tes unit dan integrasi. Playwright tetap dipakai untuk tes browser.

**Alasan.** Vitest adalah bawaan NestJS 12 dan mendukung ESM tanpa pengaturan tambahan. Dukungan ESM di Jest masih memerlukan opsi eksperimental Node.js.

**Konsekuensi.** Cara menulis tes hampir sama (`describe`, `it`, `expect`), tetapi `jest.fn()` menjadi `vi.fn()`. Impor berkas TypeScript di API memakai akhiran `.js`, karena itulah nama berkas setelah dibangun.
