/** Pola untuk ILIKE. Tanda % dan _ dari pengguna dicari sebagai teks biasa. */
export function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}
