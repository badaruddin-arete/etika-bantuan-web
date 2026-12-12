import { describe, expect, it } from "vitest";

import { bulatkan, formatTetap, rupiah } from "@/lib/format";
import {
  alokasikan,
  analisis,
  bandingkan,
  KEBIJAKAN_BAWAAN,
  KebijakanTidakValid,
  periksaKebijakan,
  type Kebijakan,
  type PermintaanBatch,
} from "@/lib/mesin";

import fikstur from "./fixtures/paritas-mesin.json";

describe("Paritas dengan mesin etika-bantuan-api", () => {
  for (const s of fikstur.skenario) {
    const kebijakan = s.kebijakan as Kebijakan;
    const permintaan = s.permintaan as PermintaanBatch;

    it(`alokasi batch identik: ${s.nama}`, () => {
      expect(alokasikan(kebijakan, permintaan)).toEqual(s.batch);
    });

    it(`analisis per pemohon identik: ${s.nama}`, () => {
      expect(permintaan.pemohon.map((p) => analisis(kebijakan, p))).toEqual(s.analisis);
    });
  }
});

describe("Pagar etika dan validasi kebijakan", () => {
  it("menerima kebijakan bawaan", () => {
    expect(periksaKebijakan(KEBIJAKAN_BAWAAN)).toBeNull();
  });

  for (const d of fikstur.ditolak) {
    it(`menolak dengan pesan yang sama: ${d.pesan.slice(0, 60)}`, () => {
      expect(periksaKebijakan(d.kebijakan)).toBe(d.pesan);
    });
  }

  it("menolak nilai yang bukan angka terhingga", () => {
    expect(periksaKebijakan({ ...KEBIJAKAN_BAWAAN, ambang_kuota: Number.NaN })).toMatch(
      /ambang_kuota harus berupa angka terhingga/,
    );
  });

  it("menghentikan perhitungan bila pagar etika dilanggar", () => {
    const kebijakan = { ...KEBIJAKAN_BAWAAN, bobot_ml: 0.6, bobot_utilitas: 0.4 };
    expect(() => alokasikan(kebijakan, { kuota_anggaran_maksimal: 1, pemohon: [] })).toThrow(
      KebijakanTidakValid,
    );
  });
});

describe("Pembulatan mengikuti Python", () => {
  it("membulatkan nilai seri ke digit genap", () => {
    expect(bulatkan(0.125, 2)).toBe(0.12);
    expect(bulatkan(0.375, 2)).toBe(0.38);
    expect(formatTetap(40.25, 1)).toBe("40.2");
    expect(formatTetap(2.5, 0)).toBe("2");
    expect(rupiah(1000.5)).toBe("Rp1.000");
    expect(rupiah(-1_234_567)).toBe("-Rp1.234.567");
  });
});

describe("Perbandingan Bentham tanpa veto terhadap veto Kant", () => {
  const skenario = fikstur.skenario[0]!;
  const permintaan = skenario.permintaan as PermintaanBatch;

  it("memperlihatkan pergeseran peringkat akibat veto", () => {
    const batch = alokasikan(KEBIJAKAN_BAWAAN, permintaan);
    const baris = bandingkan(batch, permintaan.pemohon, KEBIJAKAN_BAWAAN.ambang_kuota);
    const b = baris.find((x) => x.nama.startsWith("Pemohon B"))!;
    expect(b.peringkat_bentham).toBe(3);
    expect(b.peringkat_akhir).toBe(1);
    expect(b.status_bentham).toBe("TIDAK_LAYAK");
    expect(b.status_akhir).toBe("DITERIMA");
    expect(b.konflik).toBe(true);
    const d = baris.find((x) => x.nama === "Pemohon D")!;
    expect(d.status_bentham).toBe("DITERIMA");
    expect(d.status_akhir).toBe("ANGGARAN_HABIS");
  });
});
