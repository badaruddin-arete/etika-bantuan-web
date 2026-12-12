import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { LencanaBias, LencanaStatus } from "@/components/Lencana";
import { useAudit, permintaanDari } from "@/lib/audit";
import { alokasikan, analisis, bandingkan, type HasilAnalisis } from "@/lib/mesin";
import { useMode } from "@/lib/mode";
import { daftarKekurangan } from "@/lib/validasi";

const KETERANGAN =
  "Divergensi peringkat antara kalkulus Bentham tanpa veto dan alokasi dengan veto deontologis Kant.";

export const Route = createFileRoute("/perbandingan")({
  head: () => ({
    meta: [
      { title: "Perbandingan Etika — Etika Bantuan" },
      { name: "description", content: KETERANGAN },
      { property: "og:title", content: "Perbandingan Etika — Etika Bantuan" },
      { property: "og:description", content: KETERANGAN },
    ],
  }),
  component: Perbandingan,
});

/** Mode simulasi menghitung langsung dari draf; Mode Live memakai hasil server terakhir. */
function useDataPerbandingan() {
  const { mode } = useMode();
  const { draf, kebijakanAktif, hasil } = useAudit();
  return useMemo(() => {
    if (mode === "live") {
      if (!hasil?.kebijakan) return null;
      const ambang = hasil.kebijakan.ambang_kuota;
      return { baris: bandingkan(hasil.data, hasil.pemohon, ambang), rincian: null };
    }
    if (!kebijakanAktif || daftarKekurangan(draf, kebijakanAktif).length) return null;
    const permintaan = permintaanDari(draf);
    const rincian: HasilAnalisis[] = permintaan.pemohon.map((p) => analisis(kebijakanAktif, p));
    const layak = rincian.map((h) => h.perbandingan_bentham_vs_kant.bentham.status === "LAYAK");
    return {
      baris: bandingkan(
        alokasikan(kebijakanAktif, permintaan),
        permintaan.pemohon,
        kebijakanAktif.ambang_kuota,
        layak,
      ),
      rincian,
    };
  }, [mode, draf, kebijakanAktif, hasil]);
}

const geser = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

function Perbandingan() {
  const data = useDataPerbandingan();
  const { mode } = useMode();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b pb-4">
        <h1 className="font-serif text-3xl tracking-tight">Perbandingan Etika</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          {KETERANGAN} Kolom <span className="text-bentham">Bentham</span> adalah simulasi
          kontrafaktual dengan kapasitas anggaran yang sama; kolom{" "}
          <span className="text-kant">veto Kant</span> adalah alokasi yang berlaku.
        </p>
      </div>

      {!data ? (
        <p className="rounded-sm border p-4 text-sm">
          {mode === "live"
            ? "Mode Live memerlukan hasil dari server."
            : "Data atau parameter belum sah."}{" "}
          <Link to="/" className="underline underline-offset-4">
            Buka halaman Audit Batch
          </Link>
          .
        </p>
      ) : (
        <>
          <div className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Konflik Bentham–Kant",
                nilai: data.baris.filter((b) => b.konflik).length,
                garis: "border-t-kant",
                angka: "text-kant",
              },
              {
                label: "Peringkat bergeser",
                nilai: data.baris.filter((b) => b.pergeseran !== 0).length,
                garis: "border-t-kant",
                angka: "text-kant",
              },
              {
                label: "Status pendanaan berubah",
                nilai: data.baris.filter((b) => b.status_bentham !== b.status_akhir).length,
                garis: "border-t-bentham",
                angka: "text-bentham",
              },
              {
                label: "Bias TINGGI",
                nilai: data.baris.filter((b) => b.level_bias === "TINGGI").length,
                garis: "border-t-bad",
                angka: "text-bad",
              },
            ].map((k) => (
              <div key={k.label} className={`border-t-2 bg-card p-4 ${k.garis}`}>
                <div className="text-xs text-muted-foreground">{k.label}</div>
                <div className={`num mt-1 text-2xl font-medium ${k.angka}`}>{k.nilai}</div>
              </div>
            ))}
          </div>

          <div className="relative overflow-x-auto rounded-sm border">
            <table className="w-full min-w-[880px] text-sm" aria-label="Divergensi peringkat">
              <thead className="bg-card text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="p-3 font-normal">Nama</th>
                  <th className="border-b-2 border-b-bentham p-3 text-right font-normal text-bentham">
                    Peringkat Bentham
                  </th>
                  <th className="border-b-2 border-b-kant p-3 text-right font-normal text-kant">
                    Peringkat veto Kant
                  </th>
                  <th className="p-3 text-right font-normal">Pergeseran</th>
                  <th className="border-b-2 border-b-bentham p-3 font-normal text-bentham">
                    Bentham tanpa veto
                  </th>
                  <th className="border-b-2 border-b-kant p-3 font-normal text-kant">Dengan veto Kant</th>
                  <th className="p-3 text-right font-normal text-bentham">Skor</th>
                  <th className="p-3 font-normal">Bias</th>
                </tr>
              </thead>
              <tbody>
                {data.baris.map((b) => {
                  const bias = data.rincian?.[b.indeks_input]?.skor_potensi_bias;
                  return (
                    <tr
                      key={b.indeks_input}
                      className={`border-b border-l-2 align-top last:border-b-0 ${
                        b.wajib_kant
                          ? "border-l-kant"
                          : b.status_akhir === "TIDAK_LAYAK"
                            ? "border-l-bad"
                            : "border-l-bentham"
                      }`}
                    >
                      <td className="max-w-xs p-3">
                        {b.nama}
                        {b.konflik && (
                          <span className="ml-2 rounded-sm border border-bad px-1.5 text-xs text-bad">
                            Konflik
                          </span>
                        )}
                        {bias && bias.faktor.length > 0 && (
                          <details className="mt-1 text-xs text-muted-foreground">
                            <summary className="cursor-pointer">
                              {bias.faktor.length} faktor bias
                            </summary>
                            <ul className="mt-1 space-y-1">
                              {bias.faktor.map((f) => (
                                <li key={f.nama}>
                                  <span className="num text-bad">+{f.kontribusi.toFixed(3)}</span>{" "}
                                  {f.penjelasan}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </td>
                      <td className="num p-3 text-right text-bentham">{b.peringkat_bentham}</td>
                      <td className="num p-3 text-right font-medium text-kant">
                        {b.peringkat_akhir}
                      </td>
                      <td className="num p-3 text-right">{geser(b.pergeseran)}</td>
                      <td className="p-3">
                        <LencanaStatus status={b.status_bentham} kant={false} />
                      </td>
                      <td className="p-3">
                        <LencanaStatus status={b.status_akhir} kant={b.wajib_kant} />
                      </td>
                      <td className="num p-3 text-right text-bentham">{b.skor_gabungan.toFixed(1)}</td>
                      <td className="p-3">
                        <span className="flex items-center gap-2">
                          <LencanaBias level={b.level_bias} />
                          {bias && <span className="num text-xs">{bias.skor.toFixed(2)}</span>}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Pergeseran positif berarti veto Kant menaikkan peringkat pemohon. Skor bias adalah
            penanda heuristik untuk ditinjau, bukan uji keadilan statistik.
            {mode === "live" && " Rincian faktor bias hanya dihitung pada Mode Simulasi Klien."}
          </p>
        </>
      )}
    </div>
  );
}
