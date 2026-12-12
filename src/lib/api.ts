import { API_BASE_URL } from "./config";
import {
  alokasikan,
  KEBIJAKAN_BAWAAN,
  type HasilBatch,
  type Kebijakan,
  type Pemohon,
  type PermintaanBatch,
} from "./mesin";

export type {
  Alokasi,
  Kebijakan,
  LevelBias,
  Pemohon,
  Ringkasan,
  StatusAlokasi,
} from "./mesin";

/** "demo" adalah Mode Simulasi Klien: seluruh perhitungan berjalan di peramban. */
export type Mode = "demo" | "live";
export type AnalisisBatchRequest = PermintaanBatch;
export type AnalisisBatchResponse = HasilBatch;
export type Konfigurasi = Kebijakan;

export type ApiErrorKind = "network" | "validation" | "server" | "http";

export class ApiError extends Error {
  kind: ApiErrorKind;
  details: string[];
  constructor(kind: ApiErrorKind, message: string, details: string[] = []) {
    super(message);
    this.kind = kind;
    this.details = details;
  }
}

export const PESAN_TIDAK_TERJANGKAU =
  "Server tidak terjangkau. Pastikan backend berjalan di 127.0.0.1:8000 dan izinkan akses jaringan lokal jika peramban memintanya.";

const TIMEOUT_MS = 15_000;

const LABEL_FIELD: Record<string, string> = {
  nama: "nama",
  pendapatan_bulanan: "pendapatan",
  jumlah_tanggungan: "tanggungan",
  kondisi_kesehatan_kronis: "kronis",
  skor_kelayakan_ml: "skor ML",
  kuota_anggaran_maksimal: "anggaran total",
  besaran_bantuan_per_pemohon: "besaran bantuan",
  pemohon: "daftar pemohon",
};

/** Mengubah entri detail[] galat 422 FastAPI menjadi satu baris yang terbaca. */
export function formatDetail422(d: unknown): string {
  if (typeof d === "string") return d;
  if (!d || typeof d !== "object") return String(d);
  const { loc, msg } = d as { loc?: unknown[]; msg?: string };
  const parts = (Array.isArray(loc) ? loc : []).filter((x) => x !== "body");
  let where = "";
  const iIdx = parts.findIndex((x) => typeof x === "number");
  if (parts[0] === "pemohon" && iIdx >= 0) {
    const field = parts[iIdx + 1];
    where =
      `Baris ${(parts[iIdx] as number) + 1}` +
      (field ? `: ${LABEL_FIELD[String(field)] ?? String(field)}` : "");
  } else if (parts.length) {
    where = parts.map((x) => LABEL_FIELD[String(x)] ?? String(x)).join(".");
  }
  return where ? `${where} — ${msg ?? "tidak valid"}` : (msg ?? "Data tidak valid");
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError("network", PESAN_TIDAK_TERJANGKAU);
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 422) {
    const body = (await res.json().catch(() => null)) as { detail?: unknown } | null;
    const detail = body?.detail;
    const lines = Array.isArray(detail)
      ? detail.map(formatDetail422)
      : detail
        ? [formatDetail422(detail)]
        : [];
    throw new ApiError("validation", "Server menolak data (422). Periksa isian berikut:", lines);
  }
  if (res.status >= 500) {
    throw new ApiError(
      "server",
      `Server mengalami galat internal (${res.status}). Silakan coba lagi.`,
    );
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new ApiError("http", `Server mengembalikan galat ${res.status}. ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export async function getHealth(): Promise<boolean> {
  try {
    await request<unknown>("/health");
    return true;
  } catch {
    return false;
  }
}

export async function getKonfigurasi(mode: Mode): Promise<Konfigurasi> {
  if (mode === "demo") return { ...KEBIJAKAN_BAWAAN };
  return request<Konfigurasi>("/konfigurasi");
}

export async function analisisBatch(
  mode: Mode,
  body: AnalisisBatchRequest,
  kebijakan: Kebijakan = KEBIJAKAN_BAWAAN,
): Promise<AnalisisBatchResponse> {
  if (mode === "demo") return alokasikan(kebijakan, body);
  const payload: AnalisisBatchRequest = {
    kuota_anggaran_maksimal: body.kuota_anggaran_maksimal,
    ...(body.besaran_bantuan_per_pemohon === undefined
      ? {}
      : { besaran_bantuan_per_pemohon: body.besaran_bantuan_per_pemohon }),
    pemohon: body.pemohon.map((p) => ({
      nama: p.nama,
      pendapatan_bulanan: p.pendapatan_bulanan,
      jumlah_tanggungan: p.jumlah_tanggungan,
      kondisi_kesehatan_kronis: p.kondisi_kesehatan_kronis,
      skor_kelayakan_ml: p.skor_kelayakan_ml,
    })),
  };
  return request<AnalisisBatchResponse>("/analisis-batch", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export const KASUS_UJI: Pemohon[] = [
  {
    nama: "Pemohon A (kaya, ML keliru)",
    pendapatan_bulanan: 75_000_000,
    jumlah_tanggungan: 1,
    kondisi_kesehatan_kronis: false,
    skor_kelayakan_ml: 99,
  },
  {
    nama: "Pemohon B (miskin, kronis, lajang)",
    pendapatan_bulanan: 150_000,
    jumlah_tanggungan: 0,
    kondisi_kesehatan_kronis: true,
    skor_kelayakan_ml: 10,
  },
  {
    nama: "Pemohon C (5 anak)",
    pendapatan_bulanan: 3_000_000,
    jumlah_tanggungan: 5,
    kondisi_kesehatan_kronis: false,
    skor_kelayakan_ml: 45,
  },
  {
    nama: "Pemohon D",
    pendapatan_bulanan: 2_500_000,
    jumlah_tanggungan: 2,
    kondisi_kesehatan_kronis: false,
    skor_kelayakan_ml: 60,
  },
  {
    nama: "Pemohon E",
    pendapatan_bulanan: 4_000_000,
    jumlah_tanggungan: 1,
    kondisi_kesehatan_kronis: false,
    skor_kelayakan_ml: 50,
  },
];

export const formatRupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
