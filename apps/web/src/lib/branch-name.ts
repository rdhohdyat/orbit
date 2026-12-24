import type { Issue, IssueType } from '@orbit/contracts';

const PREFIXES: Record<IssueType, string> = { bug: 'fix', feature: 'feat', task: 'chore' };
const MAX_TITLE_LENGTH = 40;

/** Contoh hasil: `fix/TOK-42-tombol-bayar-bisa-diklik-dua-kali`. */
export function suggestBranchName({ type, code, title }: Pick<Issue, 'type' | 'code' | 'title'>) {
  const words = title
    // Memisahkan huruf dari tandanya, sehingga é menjadi e.
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g);

  let name = `${PREFIXES[type]}/${code}`;
  const maxLength = name.length + 1 + MAX_TITLE_LENGTH;
  for (const word of words ?? []) {
    if (name.length + 1 + word.length > maxLength) {
      break;
    }
    name += `-${word}`;
  }
  return name;
}
