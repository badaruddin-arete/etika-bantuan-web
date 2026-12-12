import { beforeEach, describe, expect, it } from "vitest";

import { KASUS_UJI } from "@/lib/api";
import { alokasikan, KEBIJAKAN_BAWAAN } from "@/lib/mesin";
import {
  BATAS_RIWAYAT,
  KUNCI_RIWAYAT,
  muatRiwayat,
  simpanRiwayat,
  tambahEntri,
  type EntriRiwayat,
} from "@/lib/riwayat";

const entri = (id: string): EntriRiwayat => ({
  id,
  waktu: "2026-12-12T00:00:00.000Z",
  mode: "demo",
  kebijakan: KEBIJAKAN_BAWAAN,
  kuota: 4_000_000,
  besaran: 2_000_000,
  pemohon: KASUS_UJI,
  hasil: alokasikan(KEBIJAKAN_BAWAAN, { kuota_anggaran_maksimal: 4_000_000, pemohon: KASUS_UJI }),
});

beforeEach(() => localStorage.clear());

describe("Riwayat audit lokal", () => {
  it("menyimpan dan memuat kembali entri", () => {
    simpanRiwayat([entri("a")]);
    expect(muatRiwayat()).toEqual([entri("a")]);
  });

  it("menaruh entri terbaru di depan dan membatasi jumlahnya", () => {
    let daftar: EntriRiwayat[] = [];
    for (let i = 0; i <= BATAS_RIWAYAT; i++) daftar = tambahEntri(daftar, entri(String(i)));
    expect(daftar).toHaveLength(BATAS_RIWAYAT);
    expect(daftar[0]!.id).toBe(String(BATAS_RIWAYAT));
  });

  it("mengabaikan data rusak", () => {
    localStorage.setItem(KUNCI_RIWAYAT, "{bukan json");
    expect(muatRiwayat()).toEqual([]);
    localStorage.setItem(KUNCI_RIWAYAT, JSON.stringify([{ id: 1 }, entri("b")]));
    expect(muatRiwayat().map((x) => x.id)).toEqual(["b"]);
  });
});
