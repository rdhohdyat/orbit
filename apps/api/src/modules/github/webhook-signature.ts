import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * GitHub menandatangani setiap pesan dengan rahasia yang hanya diketahui GitHub
 * dan Orbit. `body` harus berupa byte asli: JSON yang diurai lalu disusun lagi
 * bisa berbeda satu spasi saja dan tanda tangannya tidak akan cocok.
 */
export function isValidSignature(body: Buffer, signature: string, secret: string): boolean {
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const actual = Buffer.from(signature);
  // timingSafeEqual hanya menerima panjang yang sama. Lama prosesnya selalu
  // sama, sehingga tanda tangan tidak bisa ditebak huruf demi huruf.
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
