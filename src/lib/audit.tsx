// Keadaan audit yang dibagikan oleh ketiga rute: draf masukan, hasil terakhir,
// dan riwayat.

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import {
  analisisBatch,
  ApiError,
  getKonfigurasi,
  KASUS_UJI,
  type AnalisisBatchRequest,
  type AnalisisBatchResponse,
  type Kebijakan,
  type Mode,
  type Pemohon,
} from "./api";
import { alokasikan, analisis, KEBIJAKAN_BAWAAN, type HasilAnalisis } from "./mesin";
import { useMode } from "./mode";
import { muatRiwayat, simpanRiwayat, tambahEntri, type EntriRiwayat } from "./riwayat";

export type Baris = Pemohon & { id: number };

let idBaris = 1;
export const barisKosong = (): Baris => ({
  id: idBaris++,
  nama: "",
  pendapatan_bulanan: 0,
  jumlah_tanggungan: 0,
  kondisi_kesehatan_kronis: false,
  skor_kelayakan_ml: 50,
});
export const jadikanBaris = (daftar: Pemohon[]): Baris[] =>
  daftar.map((p) => ({ ...p, id: idBaris++ }));
export const tanpaId = (rows: Baris[]): Pemohon[] => rows.map(({ id: _id, ...p }) => p);

export interface Draf {
  rows: Baris[];
  kuota: number;
  besaran: number | "";
  kebijakan: Kebijakan;
}

export interface HasilTersimpan {
  data: AnalisisBatchResponse;
  mode: Mode;
  kebijakan: Kebijakan | null;
  pemohon: Pemohon[];
  /** Rincian per pemohon; hanya tersedia pada Mode Simulasi Klien. */
  analisis: HasilAnalisis[] | null;
  sidik: string;
}

export interface Galat {
  message: string;
  details: string[];
  retry: boolean;
}

const jadikanGalat = (e: unknown, cadangan: string): Galat =>
  e instanceof ApiError
    ? { message: e.message, details: e.details, retry: e.kind === "server" }
    : { message: cadangan, details: [], retry: false };

export function permintaanDari(draf: Draf): AnalisisBatchRequest {
  return {
    kuota_anggaran_maksimal: draf.kuota,
    ...(draf.besaran === "" ? {} : { besaran_bantuan_per_pemohon: draf.besaran }),
    pemohon: tanpaId(draf.rows),
  };
}

const sidikDari = (draf: Draf, mode: Mode, kebijakan: Kebijakan | null): string =>
  JSON.stringify([mode, permintaanDari(draf), kebijakan]);

function useAuditState() {
  const { mode, fallbackToDemo } = useMode();
  const modeKini = useRef(mode);
  modeKini.current = mode;

  const [draf, setDraf] = useState<Draf>(() => ({
    rows: jadikanBaris(KASUS_UJI),
    kuota: 4_000_000,
    besaran: KEBIJAKAN_BAWAAN.nilai_bantuan_per_pemohon,
    kebijakan: { ...KEBIJAKAN_BAWAAN },
  }));
  const [kebijakanServer, setKebijakanServer] = useState<Kebijakan | null>(null);
  const [hasil, setHasil] = useState<HasilTersimpan | null>(null);
  const [loading, setLoading] = useState(false);
  const [galat, setGalat] = useState<Galat | null>(null);
  const [riwayat, setRiwayat] = useState<EntriRiwayat[]>(muatRiwayat);

  const ubahDraf = (ubahan: Partial<Draf> | ((d: Draf) => Partial<Draf>)) =>
    setDraf((d) => ({ ...d, ...(typeof ubahan === "function" ? ubahan(d) : ubahan) }));

  useEffect(() => {
    setGalat(null);
    setKebijakanServer(null);
    if (mode !== "live") return;
    let aktif = true;
    getKonfigurasi(mode)
      .then((k) => {
        if (!aktif) return;
        setKebijakanServer(k);
        ubahDraf({ besaran: k.nilai_bantuan_per_pemohon });
      })
      .catch((e) => {
        if (!aktif) return;
        if (e instanceof ApiError && e.kind === "network") fallbackToDemo();
        else setGalat(jadikanGalat(e, "Gagal memuat konfigurasi."));
      });
    return () => {
      aktif = false;
    };
  }, [mode]);

  const kebijakanAktif = mode === "live" ? kebijakanServer : draf.kebijakan;

  function catat(baru: HasilTersimpan) {
    setHasil(baru);
    const entri: EntriRiwayat = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      waktu: new Date().toISOString(),
      mode: baru.mode,
      kebijakan: baru.kebijakan,
      kuota: draf.kuota,
      besaran: draf.besaran,
      pemohon: baru.pemohon,
      hasil: baru.data,
    };
    setRiwayat((lama) => {
      const daftar = tambahEntri(lama, entri);
      simpanRiwayat(daftar);
      return daftar;
    });
  }

  function jalankan() {
    const permintaan = permintaanDari(draf);
    const dasar = {
      mode,
      kebijakan: kebijakanAktif,
      pemohon: permintaan.pemohon,
      sidik: sidikDari(draf, mode, kebijakanAktif),
    };
    const gagal = (e: unknown) => {
      if (modeKini.current !== mode) return;
      setHasil(null);
      if (mode === "live" && e instanceof ApiError && e.kind === "network") fallbackToDemo();
      else setGalat(jadikanGalat(e, "Terjadi galat tak terduga."));
    };
    setGalat(null);

    // Simulasi klien bersifat sinkron dan deterministik.
    if (mode === "demo") {
      try {
        catat({
          ...dasar,
          data: alokasikan(draf.kebijakan, permintaan),
          analisis: permintaan.pemohon.map((p) => analisis(draf.kebijakan, p)),
        });
      } catch (e) {
        gagal(e);
      }
      return;
    }

    setLoading(true);
    analisisBatch(mode, permintaan)
      .then((data) => {
        // Respons yang tiba setelah mode berganti diabaikan.
        if (modeKini.current === mode) catat({ ...dasar, data, analisis: null });
      })
      .catch(gagal)
      .finally(() => setLoading(false));
  }

  function muatEntri(entri: EntriRiwayat) {
    ubahDraf((d) => ({
      rows: jadikanBaris(entri.pemohon),
      kuota: entri.kuota,
      besaran: entri.besaran,
      kebijakan: entri.kebijakan ? { ...entri.kebijakan } : d.kebijakan,
    }));
    setHasil(null);
  }

  function gantiRiwayat(daftar: EntriRiwayat[]) {
    setRiwayat(daftar);
    simpanRiwayat(daftar);
  }

  const hasilTampil = hasil && hasil.mode === mode ? hasil : null;

  return {
    draf,
    ubahDraf,
    kebijakanAktif,
    hasil: hasilTampil,
    kedaluwarsa: !!hasilTampil && hasilTampil.sidik !== sidikDari(draf, mode, kebijakanAktif),
    loading,
    galat,
    jalankan,
    riwayat,
    muatEntri,
    hapusEntri: (id: string) => gantiRiwayat(riwayat.filter((x) => x.id !== id)),
    hapusRiwayat: () => gantiRiwayat([]),
  };
}

const Ctx = createContext<ReturnType<typeof useAuditState> | null>(null);

export function AuditProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useAuditState()}>{children}</Ctx.Provider>;
}

export function useAudit() {
  const nilai = useContext(Ctx);
  if (!nilai) throw new Error("useAudit hanya dapat dipakai di dalam AuditProvider.");
  return nilai;
}
