import { Fragment, useEffect, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";

import { BatangSkor, LencanaBias, LencanaDasar, LencanaStatus } from "@/components/Lencana";
import { Button } from "@/components/ui/button";
import { formatRupiah, type Alokasi } from "@/lib/api";
import type { HasilTersimpan } from "@/lib/audit";
import type { HasilAnalisis } from "@/lib/mesin";

/** Garis tepi baris: navy untuk wajib Kant, vermilion untuk ditolak, tembaga selebihnya. */
const tepiLensa = (a: Alokasi) =>
  a.wajib_kant
    ? "border-l-kant"
    : a.status_alokasi === "TIDAK_LAYAK"
      ? "border-l-bad"
      : "border-l-bentham";

function Rincian({ alokasi, analisis }: { alokasi: Alokasi; analisis?: HasilAnalisis | undefined }) {
  const banding = analisis?.perbandingan_bentham_vs_kant;
  const bias = analisis?.skor_potensi_bias;
  return (
    <div className="space-y-3 text-sm">
      <div>
        <div className="text-xs text-muted-foreground">Penjelasan alokasi</div>
        <p className="mt-1 max-w-3xl font-serif text-base leading-relaxed">
          {alokasi.penjelasan_alokasi}
        </p>
      </div>
      {banding && bias && (
        <>
          <div className="grid gap-px border bg-border lg:grid-cols-2">
            <div className="border-t-2 border-t-kant bg-background p-3">
              <div className="text-xs font-medium text-kant">Uji kewajiban Kant</div>
              <p className="mt-1">{banding.kant.alasan}</p>
            </div>
            <div className="border-t-2 border-t-bentham bg-background p-3">
              <div className="text-xs font-medium text-bentham">Kalkulus Bentham</div>
              <p className="num mt-1">{banding.bentham.alasan}</p>
            </div>
          </div>
          <p className="text-muted-foreground">{banding.catatan}</p>
          <div>
            <div className="num text-xs text-muted-foreground">
              Skor potensi bias {bias.skor.toFixed(2)} ({bias.level})
            </div>
            {bias.faktor.length === 0 ? (
              <p className="mt-1">Tidak ada faktor bias yang terpicu.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {bias.faktor.map((f) => (
                  <li key={f.nama} className="grid grid-cols-[3.5rem_1fr] gap-2">
                    <span className="num text-bad">+{f.kontribusi.toFixed(3)}</span>
                    <span>{f.penjelasan}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function HasilAudit({
  hasil,
  kedaluwarsa,
}: {
  hasil: HasilTersimpan;
  kedaluwarsa: boolean;
}) {
  const { data } = hasil;
  const r = data.ringkasan;
  const ambang = hasil.kebijakan?.ambang_kuota ?? 0;
  const [terbuka, setTerbuka] = useState<Set<number>>(new Set());
  useEffect(() => setTerbuka(new Set()), [hasil]);
  const alihkan = (i: number) =>
    setTerbuka((s) => {
      const n = new Set(s);
      if (!n.delete(i)) n.add(i);
      return n;
    });

  const kartu = [
    { label: "Diterima / kapasitas", nilai: `${r.jumlah_diterima} / ${r.kapasitas_penerima}` },
    { label: "Total dialokasikan", nilai: formatRupiah(r.total_dialokasikan) },
    { label: "Sisa anggaran", nilai: formatRupiah(r.sisa_anggaran) },
    {
      label: "Wajib Kant terdanai",
      nilai: `${r.wajib_kant_diterima} / ${r.jumlah_wajib_kant}`,
      kant: true,
    },
  ];

  return (
    <section className="space-y-4" aria-labelledby="judul-hasil">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="judul-hasil" className="font-serif text-2xl">
          Hasil audit
        </h2>
        <span className="rounded-sm border px-2 py-0.5 text-xs text-muted-foreground">
          {hasil.mode === "demo"
            ? "Simulasi klien — bukan keluaran server"
            : "Keluaran server lokal"}
        </span>
      </div>

      {kedaluwarsa && (
        <p role="status" className="border border-bad bg-background p-3 text-sm text-bad">
          Parameter atau data telah berubah sejak audit terakhir dijalankan. Jalankan ulang untuk
          memperbarui hasil.
        </p>
      )}

      <div className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {kartu.map((c) => (
          <div key={c.label} className={`bg-card p-4 ${c.kant ? "border-l-2 border-l-kant" : ""}`}>
            <div className="text-xs text-muted-foreground">{c.label}</div>
            <div
              className={`num mt-1 text-xl font-medium ${
                !c.kant ? "" : r.wajib_kant_tidak_terdanai > 0 ? "text-bad" : "text-kant"
              }`}
            >
              {c.nilai}
            </div>
          </div>
        ))}
      </div>

      {r.peringatan.map((p) => (
        <div
          key={p}
          role="alert"
          className={`flex gap-3 rounded-sm border bg-background p-4 text-sm ${
            /KEWAJIBAN KANT/.test(p) ? "border-2 border-bad font-medium text-bad" : "border-bad text-bad"
          }`}
        >
          <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          {p}
        </div>
      ))}

      <div className="relative hidden overflow-x-auto rounded-sm border md:block">
        <table className="w-full min-w-[900px] text-sm" aria-label="Hasil alokasi">
          <thead className="bg-card text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="w-8 p-3">
                <span className="sr-only">Rincian</span>
              </th>
              <th className="p-3 font-normal">#</th>
              <th className="p-3 font-normal">Nama</th>
              <th className="p-3 font-normal">Status</th>
              <th className="p-3 font-normal">Dasar</th>
              <th className="p-3 font-normal text-bentham">Skor gabungan</th>
              <th className="p-3 font-normal">Bias</th>
              <th className="p-3 text-right font-normal">Dana</th>
            </tr>
          </thead>
          <tbody>
            {data.alokasi.map((a) => {
              const buka = terbuka.has(a.indeks_input);
              return (
                <Fragment key={a.indeks_input}>
                  <tr
                    className={`cursor-pointer border-b border-l-2 hover:bg-card ${tepiLensa(a)}`}
                    onClick={() => alihkan(a.indeks_input)}
                    tabIndex={0}
                    aria-expanded={buka}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        alihkan(a.indeks_input);
                      }
                    }}
                  >
                    <td className="p-3 text-muted-foreground">
                      {buka ? (
                        <ChevronDown aria-hidden className="h-4 w-4" />
                      ) : (
                        <ChevronRight aria-hidden className="h-4 w-4" />
                      )}
                    </td>
                    <td className="num p-3">{a.peringkat}</td>
                    <td className="p-3">{a.nama}</td>
                    <td className="p-3">
                      <LencanaStatus status={a.status_alokasi} kant={a.wajib_kant} />
                    </td>
                    <td className="p-3">
                      <LencanaDasar kant={a.wajib_kant} />
                    </td>
                    <td className="p-3">
                      <BatangSkor skor={a.skor_gabungan} kant={a.wajib_kant} ambang={ambang} />
                    </td>
                    <td className="p-3">
                      <LencanaBias level={a.level_bias} />
                    </td>
                    <td className="num p-3 text-right">{formatRupiah(a.dana_dialokasikan)}</td>
                  </tr>
                  {buka && (
                    <tr className="border-b">
                      <td />
                      <td colSpan={7} className="p-4">
                        <Rincian alokasi={a} analisis={hasil.analisis?.[a.indeks_input]} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {data.alokasi.map((a) => {
          const buka = terbuka.has(a.indeks_input);
          return (
            <li
              key={a.indeks_input}
              className={`min-w-0 space-y-3 rounded-sm border border-l-2 p-4 ${tepiLensa(a)}`}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <h3 className="min-w-0 break-words text-sm font-medium">
                  <span className="num text-muted-foreground">{a.peringkat}. </span>
                  {a.nama}
                </h3>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Penjelasan alokasi ${a.nama}`}
                  aria-expanded={buka}
                  onClick={() => alihkan(a.indeks_input)}
                >
                  {buka ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
              <LencanaStatus status={a.status_alokasi} kant={a.wajib_kant} />
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-xs">
                <dt className="text-muted-foreground">Dasar</dt>
                <dd>
                  <LencanaDasar kant={a.wajib_kant} />
                </dd>
                <dt className="text-muted-foreground">Skor gabungan</dt>
                <dd>
                  <BatangSkor skor={a.skor_gabungan} kant={a.wajib_kant} ambang={ambang} />
                </dd>
                <dt className="text-muted-foreground">Bias</dt>
                <dd>
                  <LencanaBias level={a.level_bias} />
                </dd>
                <dt className="text-muted-foreground">Dana</dt>
                <dd className="num">{formatRupiah(a.dana_dialokasikan)}</dd>
              </dl>
              {buka && (
                <div className="border-t pt-3">
                  <Rincian alokasi={a} analisis={hasil.analisis?.[a.indeks_input]} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="num text-xs text-muted-foreground">
        Garis tegak pada batang skor menandai ambang kuota ({ambang}).
      </p>
    </section>
  );
}
