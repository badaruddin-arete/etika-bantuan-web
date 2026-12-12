// Kalkulator klien: port deterministik dari mesin etika-bantuan-api
// (config.py, models/ethical_engine.py, models/allocator.py). Urutan operasi,
// pembulatan, dan teks penjelasan dijaga sama; paritasnya diuji terhadap fikstur
// yang dibangkitkan oleh scripts/buat-fikstur-paritas.py.

import { bulatkan, formatTetap, rupiah } from "./format";

export interface Pemohon {
  nama: string;
  pendapatan_bulanan: number;
  jumlah_tanggungan: number;
  kondisi_kesehatan_kronis: boolean;
  skor_kelayakan_ml: number;
}

export interface Kebijakan {
  batas_kemiskinan: number;
  kebutuhan_dasar_per_tanggungan: number;
  pengali_kesehatan_kronis: number;
  skala_utilitas: number;
  bobot_utilitas: number;
  bobot_ml: number;
  ambang_kuota: number;
  nilai_bantuan_per_pemohon: number;
}

export interface PermintaanBatch {
  kuota_anggaran_maksimal: number;
  besaran_bantuan_per_pemohon?: number;
  pemohon: Pemohon[];
}

export type StatusAlokasi = "DITERIMA" | "TIDAK_LAYAK" | "ANGGARAN_HABIS";
export type StatusKelayakan = "LAYAK" | "TIDAK_LAYAK";
export type LevelBias = "RENDAH" | "SEDANG" | "TINGGI";

export interface Alokasi {
  peringkat: number;
  indeks_input: number;
  nama: string;
  wajib_kant: boolean;
  skor_gabungan: number;
  status_alokasi: StatusAlokasi;
  dana_dialokasikan: number;
  level_bias: LevelBias;
  penjelasan_alokasi: string;
}

export interface Ringkasan {
  total_pemohon: number;
  kuota_anggaran_maksimal: number;
  besaran_bantuan_per_pemohon: number;
  kapasitas_penerima: number;
  jumlah_diterima: number;
  total_dialokasikan: number;
  sisa_anggaran: number;
  jumlah_wajib_kant: number;
  wajib_kant_diterima: number;
  wajib_kant_tidak_terdanai: number;
  peringatan: string[];
}

export interface HasilBatch {
  ringkasan: Ringkasan;
  alokasi: Alokasi[];
}

export interface FaktorBias {
  nama: string;
  kontribusi: number;
  penjelasan: string;
}

export interface SkorBias {
  skor: number;
  level: LevelBias;
  faktor: FaktorBias[];
}

export interface HasilBentham {
  status: StatusKelayakan;
  net_utility_score: number;
  skor_utilitas_ternormalisasi: number;
  skor_gabungan: number;
  ambang_kuota: number;
  alasan: string;
}

export interface HasilKant {
  status: "WAJIB_DIBERIKAN" | "TIDAK_ADA_KEWAJIBAN_MUTLAK";
  aturan_terpicu: boolean;
  alasan: string;
}

export interface HasilAnalisis {
  nama: string;
  status_kelayakan_akhir: StatusKelayakan;
  dasar_keputusan: "DEONTOLOGI_KANT" | "UTILITARIAN_BENTHAM";
  penjelasan_keputusan: string;
  skor_potensi_bias: SkorBias;
  perbandingan_bentham_vs_kant: {
    bentham: HasilBentham;
    kant: HasilKant;
    terjadi_konflik: boolean;
    catatan: string;
  };
}

/** Nilai ilustratif, sama dengan .env.example pada etika-bantuan-api. */
export const KEBIJAKAN_BAWAAN: Readonly<Kebijakan> = {
  batas_kemiskinan: 600_000,
  kebutuhan_dasar_per_tanggungan: 800_000,
  pengali_kesehatan_kronis: 1.5,
  skala_utilitas: 5_000_000,
  bobot_utilitas: 0.6,
  bobot_ml: 0.4,
  ambang_kuota: 50,
  nilai_bantuan_per_pemohon: 2_000_000,
};

export const BATAS_PEMOHON = 5000;

export class KebijakanTidakValid extends Error {}

/** Mengembalikan pesan pelanggaran pertama, atau null bila kebijakan sah. */
export function periksaKebijakan(k: Kebijakan): string | null {
  for (const [nama, nilai] of Object.entries(k)) {
    if (!Number.isFinite(nilai)) return `${nama} harus berupa angka terhingga.`;
  }
  for (const nama of [
    "batas_kemiskinan",
    "kebutuhan_dasar_per_tanggungan",
    "skala_utilitas",
    "nilai_bantuan_per_pemohon",
  ] as const) {
    if (k[nama] <= 0) return `${nama} harus lebih besar dari 0.`;
  }
  if (k.pengali_kesehatan_kronis < 1) {
    return (
      "pengali_kesehatan_kronis tidak boleh di bawah 1.0; penyakit kronis " +
      "tidak boleh menurunkan kebutuhan."
    );
  }
  if (!(k.ambang_kuota > 0 && k.ambang_kuota <= 100)) {
    return "ambang_kuota harus di rentang (0, 100].";
  }
  if (!(k.bobot_utilitas >= 0 && k.bobot_utilitas <= 1 && k.bobot_ml >= 0 && k.bobot_ml <= 1)) {
    return "bobot_utilitas dan bobot_ml harus di rentang [0, 1].";
  }
  if (Math.abs(k.bobot_utilitas + k.bobot_ml - 1) > 1e-9) {
    return "bobot_utilitas + bobot_ml harus berjumlah 1.0";
  }
  // Pagar etika: pengaruh maksimum ML pada skor gabungan adalah bobot_ml x 100.
  if (k.bobot_ml * 100 >= k.ambang_kuota) {
    return (
      `bobot_ml x 100 (${formatTetap(k.bobot_ml * 100, 1)}) harus lebih kecil dari ` +
      `ambang_kuota (${formatTetap(k.ambang_kuota, 1)}); jika tidak, skor ML saja ` +
      "dapat meloloskan pemohon yang tidak membutuhkan bantuan."
    );
  }
  return null;
}

function pastikanSah(k: Kebijakan): void {
  const pesan = periksaKebijakan(k);
  if (pesan) throw new KebijakanTidakValid(pesan);
}

const BIAS_KONFLIK = 0.35;
const BIAS_DIVERGENSI_MAKS = 0.3;
const BIAS_ML_MEREMEHKAN = 0.2;
const BIAS_DEKAT_AMBANG = 0.15;
const BIAS_TEBING = 0.15;
const BIAS_DIVERGENSI_MIN = 0.05;
const BATAS_BIAS_SEDANG = 0.25;
const BATAS_BIAS_TINGGI = 0.5;
const ML_TITIK_TENGAH = 50;
const JARAK_DEKAT_AMBANG = 5;
const PITA_TEBING = 1.25;

function evaluasiBentham(k: Kebijakan, p: Pemohon): HasilBentham {
  const pengali = p.kondisi_kesehatan_kronis ? k.pengali_kesehatan_kronis : 1;
  const kebutuhan = k.kebutuhan_dasar_per_tanggungan * pengali;
  // "+ 1" menghitung pemohon sebagai anggota rumah tangganya sendiri.
  const u = (p.jumlah_tanggungan + 1) * kebutuhan - p.pendapatan_bulanan;
  const uNorm = Math.max(0, Math.min(100, 50 + (u / k.skala_utilitas) * 50));
  const gabungan = k.bobot_utilitas * uNorm + k.bobot_ml * p.skor_kelayakan_ml;
  // Status memakai skor yang belum dibulatkan.
  const lolos = gabungan >= k.ambang_kuota;
  return {
    status: lolos ? "LAYAK" : "TIDAK_LAYAK",
    net_utility_score: bulatkan(u, 2),
    skor_utilitas_ternormalisasi: bulatkan(uNorm, 2),
    skor_gabungan: bulatkan(gabungan, 2),
    ambang_kuota: k.ambang_kuota,
    alasan:
      `Net Utility Score = (${p.jumlah_tanggungan} tanggungan + 1 pemohon) x ${rupiah(kebutuhan)} ` +
      `- ${rupiah(p.pendapatan_bulanan)} = ${rupiah(u)} ` +
      `(ternormalisasi ${formatTetap(uNorm, 1)}/100). ` +
      `Digabung dengan skor ML ${formatTetap(p.skor_kelayakan_ml, 1)} ` +
      `(bobot ${formatTetap(k.bobot_utilitas * 100, 0)}%/${formatTetap(k.bobot_ml * 100, 0)}%) ` +
      `menghasilkan skor ${formatTetap(gabungan, 1)} ` +
      `${lolos ? ">=" : "<"} ambang kuota ${formatTetap(k.ambang_kuota, 1)}.`,
  };
}

function evaluasiKant(k: Kebijakan, p: Pemohon): HasilKant {
  const diBawahBatas = p.pendapatan_bulanan < k.batas_kemiskinan;
  const kronis = p.kondisi_kesehatan_kronis;
  if (diBawahBatas && kronis) {
    return {
      status: "WAJIB_DIBERIKAN",
      aturan_terpicu: true,
      alasan:
        `Kewajiban mutlak terpicu: pendapatan ${rupiah(p.pendapatan_bulanan)} ` +
        `di bawah batas kemiskinan ${rupiah(k.batas_kemiskinan)} ` +
        "dan pemohon memiliki kondisi kesehatan kronis. Bantuan wajib " +
        "diberikan tanpa memedulikan skor kuota.",
    };
  }
  const gagal: string[] = [];
  if (!diBawahBatas) {
    gagal.push(
      `pendapatan ${rupiah(p.pendapatan_bulanan)} tidak di bawah batas ${rupiah(k.batas_kemiskinan)}`,
    );
  }
  if (!kronis) gagal.push("tidak ada kondisi kesehatan kronis");
  return {
    status: "TIDAK_ADA_KEWAJIBAN_MUTLAK",
    aturan_terpicu: false,
    alasan:
      "Imperatif Kategoris tidak terpicu karena " +
      gagal.join(" dan ") +
      ". Ini bukan penolakan, hanya tidak ada kewajiban mutlak; " +
      "keputusan diserahkan pada pertimbangan lain.",
  };
}

function hitungBias(k: Kebijakan, p: Pemohon, b: HasilBentham, kant: HasilKant): SkorBias {
  const faktor: FaktorBias[] = [];

  if (kant.aturan_terpicu && b.status === "TIDAK_LAYAK") {
    faktor.push({
      nama: "konflik_bentham_kant",
      kontribusi: BIAS_KONFLIK,
      penjelasan:
        "Metrik kemanfaatan menolak pemohon yang menurut kewajiban " +
        "mutlak harus dibantu (risiko 'tirani mayoritas').",
    });
  }

  const divergensi = Math.abs(p.skor_kelayakan_ml - b.skor_utilitas_ternormalisasi) / 100;
  const kontribusiDivergensi = bulatkan(divergensi * BIAS_DIVERGENSI_MAKS, 3);
  if (kontribusiDivergensi >= BIAS_DIVERGENSI_MIN) {
    faktor.push({
      nama: "divergensi_ml_vs_kebutuhan",
      kontribusi: kontribusiDivergensi,
      penjelasan:
        `Skor ML (${formatTetap(p.skor_kelayakan_ml, 1)}) berbeda jauh dari skor ` +
        `kebutuhan (${formatTetap(b.skor_utilitas_ternormalisasi, 1)}); ` +
        "periksa fitur model ML yang mungkin menjadi proxy diskriminasi.",
    });
  }

  if (p.kondisi_kesehatan_kronis && p.skor_kelayakan_ml < ML_TITIK_TENGAH) {
    faktor.push({
      nama: "ml_meremehkan_kondisi_kronis",
      kontribusi: BIAS_ML_MEREMEHKAN,
      penjelasan:
        "Pemohon berpenyakit kronis tetapi skor ML rendah; model " +
        "berpotensi kurang menangkap kerentanan kesehatan.",
    });
  }

  const jarak = Math.abs(b.skor_gabungan - b.ambang_kuota);
  if (jarak < JARAK_DEKAT_AMBANG) {
    faktor.push({
      nama: "dekat_ambang_kuota",
      kontribusi: BIAS_DEKAT_AMBANG,
      penjelasan:
        `Skor gabungan hanya ${formatTetap(jarak, 1)} poin dari ambang; ` +
        "hasil mudah berbalik bila parameter diubah sedikit.",
    });
  }

  if (
    p.kondisi_kesehatan_kronis &&
    k.batas_kemiskinan <= p.pendapatan_bulanan &&
    p.pendapatan_bulanan < k.batas_kemiskinan * PITA_TEBING
  ) {
    faktor.push({
      nama: "efek_tebing_batas_kemiskinan",
      kontribusi: BIAS_TEBING,
      penjelasan:
        "Pendapatan hanya sedikit di atas batas kemiskinan sehingga " +
        "luput dari kewajiban mutlak meski kerentanannya serupa.",
    });
  }

  const jumlah = faktor.reduce((total, f) => total + f.kontribusi, 0);
  const skor = bulatkan(Math.min(1, jumlah), 3);
  const level: LevelBias =
    skor < BATAS_BIAS_SEDANG ? "RENDAH" : skor < BATAS_BIAS_TINGGI ? "SEDANG" : "TINGGI";
  return { skor, level, faktor };
}

function catatanPerbandingan(b: HasilBentham, kant: HasilKant, konflik: boolean): string {
  if (konflik) {
    return (
      "KONFLIK: Bentham menolak (efisiensi kuota), Kant mewajibkan " +
      "(martabat individu). Sistem memenangkan Kant: hak dasar kelompok " +
      "rentan tidak boleh dikorbankan demi agregat kemanfaatan."
    );
  }
  if (kant.aturan_terpicu) {
    return "SEJALAN: Bentham dan Kant sama-sama mengarah pada pemberian bantuan.";
  }
  return (
    `Kant tidak mewajibkan apa pun; Bentham menilai ${b.status === "LAYAK" ? "layak" : "tidak layak"}, ` +
    "sehingga keputusan mengikuti Bentham."
  );
}

export function analisis(k: Kebijakan, masukan: Pemohon): HasilAnalisis {
  pastikanSah(k);
  const p = { ...masukan, nama: masukan.nama.trim() };
  const bentham = evaluasiBentham(k, p);
  const kant = evaluasiKant(k, p);
  const status: StatusKelayakan = kant.aturan_terpicu ? "LAYAK" : bentham.status;
  const konflik = kant.aturan_terpicu && bentham.status === "TIDAK_LAYAK";
  const bias = hitungBias(k, p, bentham, kant);
  const label = status === "LAYAK" ? "LAYAK" : "TIDAK LAYAK";

  let inti: string;
  if (kant.aturan_terpicu) {
    inti = `${p.nama} dinyatakan ${label} berdasarkan kewajiban mutlak (Deontologi Kant). ${kant.alasan} `;
    inti += konflik
      ? `Meski kalkulus Bentham menolak (skor ${formatTetap(bentham.skor_gabungan, 1)} < ` +
        `ambang ${formatTetap(bentham.ambang_kuota, 1)}), aturan kategoris tidak dapat ditawar.`
      : "Kalkulus Bentham juga menyetujui.";
  } else {
    inti =
      `${p.nama} dinyatakan ${label} berdasarkan kalkulus kemanfaatan ` +
      `(Utilitarian Bentham) karena tidak ada kewajiban mutlak Kant. ${bentham.alasan}`;
  }

  return {
    nama: p.nama,
    status_kelayakan_akhir: status,
    dasar_keputusan: kant.aturan_terpicu ? "DEONTOLOGI_KANT" : "UTILITARIAN_BENTHAM",
    penjelasan_keputusan: `${inti} Potensi bias etika: ${bias.level} (${formatTetap(bias.skor, 2)}).`,
    skor_potensi_bias: bias,
    perbandingan_bentham_vs_kant: {
      bentham,
      kant,
      terjadi_konflik: konflik,
      catatan: catatanPerbandingan(bentham, kant, konflik),
    },
  };
}

const TIER_KANT = 0;
const TIER_LOLOS_AMBANG = 1;
const TIER_DI_BAWAH_AMBANG = 2;

function penjelasanAlokasi(
  skor: number,
  wajib: boolean,
  status: StatusAlokasi,
  peringkat: number,
  ambang: number,
): string {
  const s = formatTetap(skor, 1);
  if (status === "DITERIMA" && wajib) {
    return `Prioritas mutlak Kant: didanai lebih dulu terlepas dari skor gabungan ${s}.`;
  }
  if (status === "DITERIMA") {
    return `Skor gabungan ${s} >= ambang ${formatTetap(ambang, 1)} dan masuk kapasitas anggaran pada peringkat ${peringkat}.`;
  }
  if (status === "ANGGARAN_HABIS" && wajib) {
    return (
      "PERINGATAN: memenuhi syarat absolut Kant tetapi anggaran habis. " +
      "Perlu tambahan dana atau tinjauan manusia."
    );
  }
  if (status === "ANGGARAN_HABIS") return `Skor gabungan ${s} lolos ambang, tetapi anggaran habis.`;
  return `Skor gabungan ${s} di bawah ambang ${formatTetap(ambang, 1)} dan tidak memenuhi syarat absolut Kant.`;
}

export function alokasikan(k: Kebijakan, permintaan: PermintaanBatch): HasilBatch {
  pastikanSah(k);
  const kuota = permintaan.kuota_anggaran_maksimal;
  const besaran = permintaan.besaran_bantuan_per_pemohon ?? k.nilai_bantuan_per_pemohon;
  // Epsilon menahan galat floating point (mis. 0,3 / 0,1 = 2,9999...).
  const kapasitas = Math.max(0, Math.floor(kuota / besaran + 1e-9));

  const kandidat = permintaan.pemohon.map((p, indeks) => {
    const hasil = analisis(k, p);
    const { bentham, kant } = hasil.perbandingan_bentham_vs_kant;
    const wajib = kant.aturan_terpicu;
    const tierBentham = bentham.status === "LAYAK" ? TIER_LOLOS_AMBANG : TIER_DI_BAWAH_AMBANG;
    return {
      indeks,
      nama: hasil.nama,
      pendapatan: p.pendapatan_bulanan,
      wajib,
      skor: bentham.skor_gabungan,
      level: hasil.skor_potensi_bias.level,
      tier: wajib ? TIER_KANT : tierBentham,
    };
  });
  // Seri skor dipecahkan oleh pendapatan terendah, lalu urutan masukan.
  kandidat.sort(
    (a, b) =>
      a.tier - b.tier || b.skor - a.skor || a.pendapatan - b.pendapatan || a.indeks - b.indeks,
  );

  let sisaKapasitas = kapasitas;
  const alokasi: Alokasi[] = kandidat.map((c, i) => {
    let status: StatusAlokasi;
    if (c.tier === TIER_DI_BAWAH_AMBANG) status = "TIDAK_LAYAK";
    else if (sisaKapasitas > 0) {
      status = "DITERIMA";
      sisaKapasitas -= 1;
    } else status = "ANGGARAN_HABIS";
    return {
      peringkat: i + 1,
      indeks_input: c.indeks,
      nama: c.nama,
      wajib_kant: c.wajib,
      skor_gabungan: c.skor,
      status_alokasi: status,
      dana_dialokasikan: status === "DITERIMA" ? besaran : 0,
      level_bias: c.level,
      penjelasan_alokasi: penjelasanAlokasi(c.skor, c.wajib, status, i + 1, k.ambang_kuota),
    };
  });

  const diterima = alokasi.filter((a) => a.status_alokasi === "DITERIMA").length;
  const wajib = alokasi.filter((a) => a.wajib_kant);
  const wajibTakTerdanai = wajib.filter((a) => a.status_alokasi === "ANGGARAN_HABIS").length;
  const layakTakTerdanai = alokasi.filter(
    (a) => a.status_alokasi === "ANGGARAN_HABIS" && !a.wajib_kant,
  ).length;
  const total = diterima * besaran;

  const peringatan: string[] = [];
  if (kapasitas === 0) {
    peringatan.push(
      `Anggaran ${rupiah(kuota)} lebih kecil dari satu bantuan (${rupiah(besaran)}); ` +
        "tidak ada pemohon yang dapat didanai.",
    );
  }
  if (wajibTakTerdanai > 0) {
    peringatan.push(
      `KEWAJIBAN KANT TIDAK TERPENUHI: ${wajibTakTerdanai} pemohon yang wajib ` +
        "dibantu tidak terdanai karena anggaran habis. Tambahan minimal " +
        `${rupiah(wajibTakTerdanai * besaran)} diperlukan. Urutan di antara sesama pemohon wajib ` +
        "hanya berdasar skor, bukan prinsip moral, sehingga sebaiknya ditinjau manusia.",
    );
  }
  if (layakTakTerdanai > 0) {
    peringatan.push(
      `${layakTakTerdanai} pemohon lolos ambang kuota tetapi tidak terdanai karena anggaran habis.`,
    );
  }

  return {
    ringkasan: {
      total_pemohon: alokasi.length,
      kuota_anggaran_maksimal: kuota,
      besaran_bantuan_per_pemohon: besaran,
      kapasitas_penerima: kapasitas,
      jumlah_diterima: diterima,
      total_dialokasikan: total,
      sisa_anggaran: bulatkan(kuota - total, 2),
      jumlah_wajib_kant: wajib.length,
      wajib_kant_diterima: wajib.length - wajibTakTerdanai,
      wajib_kant_tidak_terdanai: wajibTakTerdanai,
      peringatan,
    },
    alokasi,
  };
}

export interface BarisPerbandingan {
  indeks_input: number;
  nama: string;
  skor_gabungan: number;
  level_bias: LevelBias;
  wajib_kant: boolean;
  konflik: boolean;
  peringkat_bentham: number;
  peringkat_akhir: number;
  /** Positif berarti veto Kant menaikkan peringkat pemohon. */
  pergeseran: number;
  status_bentham: StatusAlokasi;
  status_akhir: StatusAlokasi;
}

/**
 * Kontrafaktual "Bentham tanpa veto" dengan kapasitas yang sama, disandingkan
 * dengan alokasi resmi. `layakBentham` diindeks menurut urutan masukan; tanpa
 * argumen itu, kelayakan pemohon wajib Kant diturunkan dari skor terbulatkan.
 */
export function bandingkan(
  batch: HasilBatch,
  pemohon: Pemohon[],
  ambang: number,
  layakBentham?: boolean[],
): BarisPerbandingan[] {
  const pendapatan = (i: number) => pemohon[i]?.pendapatan_bulanan ?? 0;
  const urutanBentham = [...batch.alokasi].sort(
    (a, b) =>
      b.skor_gabungan - a.skor_gabungan ||
      pendapatan(a.indeks_input) - pendapatan(b.indeks_input) ||
      a.indeks_input - b.indeks_input,
  );
  let sisaKapasitas = batch.ringkasan.kapasitas_penerima;
  const baris = urutanBentham.map((a, i): BarisPerbandingan => {
    const layak = a.wajib_kant
      ? (layakBentham?.[a.indeks_input] ?? a.skor_gabungan >= ambang)
      : a.status_alokasi !== "TIDAK_LAYAK";
    let statusBentham: StatusAlokasi = layak ? "ANGGARAN_HABIS" : "TIDAK_LAYAK";
    if (layak && sisaKapasitas > 0) {
      statusBentham = "DITERIMA";
      sisaKapasitas -= 1;
    }
    return {
      indeks_input: a.indeks_input,
      nama: a.nama,
      skor_gabungan: a.skor_gabungan,
      level_bias: a.level_bias,
      wajib_kant: a.wajib_kant,
      konflik: a.wajib_kant && !layak,
      peringkat_bentham: i + 1,
      peringkat_akhir: a.peringkat,
      pergeseran: i + 1 - a.peringkat,
      status_bentham: statusBentham,
      status_akhir: a.status_alokasi,
    };
  });
  return baris.sort((a, b) => a.peringkat_akhir - b.peringkat_akhir);
}
