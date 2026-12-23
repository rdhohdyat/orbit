/**
 * Mencari nomor issue di dalam teks, misalnya 42 dari `fix/TOK-42-tombol`.
 * Hanya kunci proyek yang diminta yang dikenali, dengan huruf besar-kecil yang
 * sama persis. Kode yang disebut dua kali dihitung satu kali.
 */
export function findIssueNumbers(text: string, projectKey: string): number[] {
  // Kode tidak boleh menempel pada huruf atau angka lain, seperti XTOK-42.
  const code = new RegExp(`(?<![\\p{L}\\d])${projectKey}-([1-9]\\d{0,8})(?![\\p{L}\\d])`, 'gu');
  return [...new Set([...text.matchAll(code)].map((match) => Number(match[1])))];
}
