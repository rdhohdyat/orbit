export interface PositionedCard {
  id: string;
  position: number;
}

interface Neighbors {
  beforeIssueId: string | null;
  afterIssueId: string | null;
}

interface Placement {
  position: number;
  /** Kartu lain yang posisinya ikut berubah. Biasanya kosong. */
  renumbered: PositionedCard[];
}

const STEP = 1000;
const MIN_GAP = 0.001;

/** Posisi untuk kartu yang ditaruh paling bawah. */
export function bottomPosition(column: PositionedCard[]): number {
  return (column.at(-1)?.position ?? 0) + STEP;
}

/**
 * Menghitung posisi kartu di antara tetangganya, supaya kartu lain tidak perlu
 * diubah. `column` berisi kartu lain di kolom tujuan, dari atas ke bawah.
 * Mengembalikan undefined jika susunan yang dilihat pengguna sudah berubah.
 */
export function placeCard(column: PositionedCard[], neighbors: Neighbors): Placement | undefined {
  const index = findInsertIndex(column, neighbors);
  if (index === undefined) {
    return undefined;
  }

  const above = column[index - 1]?.position;
  const below = column[index]?.position;
  if (above === undefined && below === undefined) {
    return { position: STEP, renumbered: [] };
  }
  if (above === undefined) {
    return { position: Number(below) - STEP, renumbered: [] };
  }
  if (below === undefined) {
    return { position: bottomPosition(column), renumbered: [] };
  }
  if (below - above >= MIN_GAP) {
    return { position: (above + below) / 2, renumbered: [] };
  }

  // Tidak ada celah lagi. Beri nomor ulang sambil menyisakan tempat kartu ini.
  return {
    position: (index + 1) * STEP,
    renumbered: column.map((card, cardIndex) => ({
      id: card.id,
      position: (cardIndex < index ? cardIndex + 1 : cardIndex + 2) * STEP,
    })),
  };
}

function findInsertIndex(
  column: PositionedCard[],
  { beforeIssueId, afterIssueId }: Neighbors,
): number | undefined {
  const beforeIndex = column.findIndex((card) => card.id === beforeIssueId);
  const afterIndex = column.findIndex((card) => card.id === afterIssueId);
  const isBeforeMissing = beforeIssueId !== null && beforeIndex === -1;
  const isAfterMissing = afterIssueId !== null && afterIndex === -1;
  if (isBeforeMissing || isAfterMissing) {
    return undefined;
  }

  if (beforeIssueId !== null) {
    const isOrderChanged = afterIssueId !== null && beforeIndex >= afterIndex;
    return isOrderChanged ? undefined : beforeIndex + 1;
  }
  return afterIssueId === null ? column.length : afterIndex;
}
