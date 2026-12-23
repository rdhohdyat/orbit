/** Tanggal tanpa jam dibaca sebagai UTC agar tidak bergeser sehari. */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('id', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(date),
  );
}

/** Bagian yang sama tidak diulang, misalnya "10–23 Jun 2026". */
export function formatDateRange(start: string, end: string): string {
  return new Intl.DateTimeFormat('id', { dateStyle: 'medium', timeZone: 'UTC' }).formatRange(
    new Date(start),
    new Date(end),
  );
}

export function formatDateTime(dateTime: string, timezone: string): string {
  return new Intl.DateTimeFormat('id', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timezone,
  }).format(new Date(dateTime));
}

/** "Hari ini" mengikuti zona waktu workspace, sama seperti di API. */
export function isPastDate(date: string, timezone: string): boolean {
  // Format en-CA menghasilkan 2026-12-31, sehingga bisa dibandingkan sebagai teks.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  return date < today;
}

export function isPast(dateTime: string): boolean {
  return new Date(dateTime).getTime() < Date.now();
}
