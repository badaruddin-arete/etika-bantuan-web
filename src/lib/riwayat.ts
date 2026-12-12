// Riwayat audit disimpan hanya di peramban pengguna (localStorage).

import type { AnalisisBatchResponse, Kebijakan, Mode, Pemohon } from "./api";

export const KUNCI_RIWAYAT = "etika-bantuan:riwayat:v1";
export const BATAS_RIWAYAT = 20;

export interface EntriRiwayat {
  id: string;
  waktu: string;
  mode: Mode;
  kebijakan: Kebijakan | null;
  kuota: number;
  besaran: number | "";
  pemohon: Pemohon[];
  hasil: AnalisisBatchResponse;
}

function sah(x: unknown): x is EntriRiwayat {
  const e = x as Partial<EntriRiwayat> | null;
  return (
    !!e &&
    typeof e.id === "string" &&
    typeof e.waktu === "string" &&
    (e.mode === "demo" || e.mode === "live") &&
    typeof e.kebijakan === "object" &&
    typeof e.kuota === "number" &&
    Array.isArray(e.pemohon) &&
    !!e.hasil &&
    Array.isArray(e.hasil.alokasi) &&
    !!e.hasil.ringkasan
  );
}

export function muatRiwayat(): EntriRiwayat[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KUNCI_RIWAYAT) ?? "[]");
    return Array.isArray(data) ? data.filter(sah).slice(0, BATAS_RIWAYAT) : [];
  } catch {
    return [];
  }
}

export function simpanRiwayat(daftar: EntriRiwayat[]): void {
  try {
    localStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(daftar));
  } catch {
    // Penyimpanan penuh atau diblokir: riwayat hanya bertahan selama sesi.
  }
}

export const tambahEntri = (daftar: EntriRiwayat[], entri: EntriRiwayat): EntriRiwayat[] =>
  [entri, ...daftar].slice(0, BATAS_RIWAYAT);
