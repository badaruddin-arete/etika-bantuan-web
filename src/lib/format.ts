// Pembulatan dan format angka yang setara dengan Python (`round`, `format`),
// sehingga skor serta teks penjelasan identik dengan keluaran etika-bantuan-api.

/**
 * Setara `format(x, ".<digit>f")`. `toFixed` sudah membulatkan nilai biner secara
 * tepat, kecuali pada kasus seri: Python memilih digit genap, JavaScript memilih
 * yang lebih besar. Nilai biner hanya dapat seri bila x = ganjil / 2^(digit + 1).
 */
export function formatTetap(x: number, digit: number): string {
  if (Math.abs((x * 2 ** (digit + 1)) % 2) !== 1) return x.toFixed(digit);
  const skala = 10 ** digit;
  const bawah = Math.floor(x * skala);
  return ((bawah % 2 === 0 ? bawah : bawah + 1) / skala).toFixed(digit);
}

/** Setara `round(x, digit)`. */
export const bulatkan = (x: number, digit: number): number => Number(formatTetap(x, digit));

/** Setara `models/formatting.rupiah` pada mesin rujukan. */
export function rupiah(nilai: number): string {
  const angka = formatTetap(Math.abs(nilai), 0).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${nilai < 0 ? "-" : ""}Rp${angka}`;
}
