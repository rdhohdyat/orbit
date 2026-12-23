import { describe, expect, it } from 'vitest';
import { placeCard } from './board-position.js';

const column = [
  { id: 'a', position: 1000 },
  { id: 'b', position: 2000 },
  { id: 'c', position: 3000 },
];

function place(beforeIssueId: string | null, afterIssueId: string | null, cards = column) {
  return placeCard(cards, { beforeIssueId, afterIssueId });
}

describe('placeCard', () => {
  it.each([
    { name: 'kolom kosong', before: null, after: null, cards: [], position: 1000 },
    { name: 'tanpa tetangga', before: null, after: null, cards: column, position: 4000 },
    { name: 'paling atas', before: null, after: 'a', cards: column, position: 0 },
    { name: 'di antara dua kartu', before: 'a', after: 'b', cards: column, position: 1500 },
    { name: 'paling bawah', before: 'c', after: null, cards: column, position: 4000 },
    // Saat papan difilter, kartu yang tersembunyi bisa berada di antaranya.
    {
      name: 'tepat di bawah tetangga atas',
      before: 'a',
      after: 'c',
      cards: column,
      position: 1500,
    },
  ])('$name', ({ before, after, cards, position }) => {
    expect(place(before, after, cards)).toEqual({ position, renumbered: [] });
  });

  it('memberi nomor ulang saat tidak ada celah lagi', () => {
    const tight = [
      { id: 'a', position: 1 },
      { id: 'b', position: 1.0001 },
      { id: 'c', position: 2 },
    ];
    expect(place('a', 'b', tight)).toEqual({
      position: 2000,
      renumbered: [
        { id: 'a', position: 1000 },
        { id: 'b', position: 3000 },
        { id: 'c', position: 4000 },
      ],
    });
  });

  it('menolak tetangga yang sudah pindah atau berganti urutan', () => {
    expect(place('hilang', null)).toBeUndefined();
    expect(place(null, 'hilang')).toBeUndefined();
    expect(place('b', 'a')).toBeUndefined();
  });
});
