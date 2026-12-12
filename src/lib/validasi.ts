import type { Draf } from "./audit";
import type { Kebijakan, Pemohon } from "./api";
import { BATAS_PEMOHON, periksaKebijakan } from "./mesin";

export type Kolom = keyof Pemohon;

const LABEL_KOLOM: Record<Kolom, string> = {
  nama: "nama",
  pendapatan_bulanan: "pendapatan",
  jumlah_tanggungan: "tanggungan",
  kondisi_kesehatan_kronis: "kronis",
  skor_kelayakan_ml: "skor ML",
};

/** Batas nilai yang sama dengan skema PemohonInput pada etika-bantuan-api. */
export function galatBaris(p: Pemohon): Partial<Record<Kolom, string>> {
  const e: Partial<Record<Kolom, string>> = {};
  const nama = p.nama.trim();
  if (!nama) e.nama = "Nama wajib diisi";
  else if ([...nama].length > 100) e.nama = "Maksimal 100 karakter";
  if (!Number.isFinite(p.pendapatan_bulanan) || p.pendapatan_bulanan < 0) {
    e.pendapatan_bulanan = "Harus ≥ 0";
  }
  if (!Number.isInteger(p.jumlah_tanggungan) || p.jumlah_tanggungan < 0) {
    e.jumlah_tanggungan = "Bilangan bulat ≥ 0";
  }
  if (
    !Number.isFinite(p.skor_kelayakan_ml) ||
    p.skor_kelayakan_ml < 0 ||
    p.skor_kelayakan_ml > 100
  ) {
    e.skor_kelayakan_ml = "0–100";
  }
  return e;
}

/** Daftar hal yang masih menghalangi audit; kosong berarti siap dijalankan. */
export function daftarKekurangan(draf: Draf, kebijakan: Kebijakan | null): string[] {
  const hasil: string[] = [];
  if (!kebijakan) hasil.push("Parameter server belum termuat");
  else if (periksaKebijakan(kebijakan)) hasil.push("Kebijakan: pagar etika atau rentang dilanggar");
  if (!(draf.kuota > 0)) hasil.push("Anggaran: anggaran total harus > 0");
  if (draf.besaran !== "" && !(draf.besaran > 0)) hasil.push("Anggaran: besaran bantuan harus > 0");
  if (draf.rows.length === 0) hasil.push("Tambahkan minimal satu pemohon");
  if (draf.rows.length > BATAS_PEMOHON) hasil.push(`Maksimal ${BATAS_PEMOHON} pemohon`);
  draf.rows.forEach((r, i) => {
    const kolom = Object.keys(galatBaris(r)) as Kolom[];
    if (kolom.length) hasil.push(`Baris ${i + 1}: ${kolom.map((k) => LABEL_KOLOM[k]).join(", ")}`);
  });
  return hasil;
}
