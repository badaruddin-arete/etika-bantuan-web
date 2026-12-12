import { useId } from "react";
import { SlidersHorizontal } from "lucide-react";

import { AngkaInput, RupiahInput } from "@/components/AngkaInput";
import { Button } from "@/components/ui/button";
import type { Kebijakan } from "@/lib/api";
import { useAudit } from "@/lib/audit";
import { KEBIJAKAN_BAWAAN, periksaKebijakan } from "@/lib/mesin";
import { useMode } from "@/lib/mode";

const desimal = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

type KunciKebijakan = keyof Kebijakan;

const PARAMETER: { kunci: KunciKebijakan; label: string; rupiah?: boolean; langkah?: number }[] = [
  { kunci: "batas_kemiskinan", label: "Batas kemiskinan", rupiah: true },
  { kunci: "kebutuhan_dasar_per_tanggungan", label: "Kebutuhan dasar per tanggungan", rupiah: true },
  { kunci: "pengali_kesehatan_kronis", label: "Pengali kesehatan kronis", langkah: 0.1 },
  { kunci: "skala_utilitas", label: "Skala utilitas", rupiah: true },
  { kunci: "bobot_ml", label: "Bobot ML", langkah: 0.05 },
  { kunci: "ambang_kuota", label: "Ambang kuota", langkah: 0.5 },
];

export function PanelKebijakan() {
  const id = useId();
  const { mode } = useMode();
  const { draf, ubahDraf, kebijakanAktif } = useAudit();
  const terkunci = mode === "live";
  const pelanggaran = kebijakanAktif ? periksaKebijakan(kebijakanAktif) : null;

  const ubah = (kunci: KunciKebijakan, nilai: number) =>
    ubahDraf((d) => ({
      kebijakan: {
        ...d.kebijakan,
        [kunci]: nilai,
        // Kedua bobot harus berjumlah 1; bobot utilitas selalu diturunkan.
        ...(kunci === "bobot_ml" ? { bobot_utilitas: Number((1 - nilai).toFixed(12)) } : {}),
      },
    }));

  const besaranEfektif =
    draf.besaran === "" ? (kebijakanAktif?.nilai_bantuan_per_pemohon ?? 0) : draf.besaran;
  const kapasitas =
    besaranEfektif > 0 ? Math.max(0, Math.floor(draf.kuota / besaranEfektif + 1e-9)) : 0;

  return (
    <section
      className="rounded-md border border-t-2 border-t-kant bg-card"
      aria-labelledby={`${id}-judul`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <h2 id={`${id}-judul`} className="flex items-center gap-2 text-sm font-medium">
          <SlidersHorizontal aria-hidden className="h-4 w-4 text-kant" />
          Parameter kebijakan dan anggaran
        </h2>
        {terkunci ? (
          <span className="text-xs text-muted-foreground">
            Parameter ditetapkan server; hanya anggaran yang dapat diubah.
          </span>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => ubahDraf({ kebijakan: { ...KEBIJAKAN_BAWAAN } })}
          >
            Kembalikan nilai bawaan
          </Button>
        )}
      </div>

      <div className="grid items-end gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5 text-sm">
          <label htmlFor={`${id}-kuota`} className="block text-muted-foreground">
            Anggaran total
          </label>
          <RupiahInput
            id={`${id}-kuota`}
            value={draf.kuota}
            aria-invalid={!(draf.kuota > 0)}
            onValue={(v) => ubahDraf({ kuota: v === "" ? 0 : v })}
          />
        </div>
        <div className="space-y-1.5 text-sm">
          <label htmlFor={`${id}-besaran`} className="block text-muted-foreground">
            Besaran bantuan per pemohon
          </label>
          <RupiahInput
            id={`${id}-besaran`}
            value={draf.besaran}
            allowEmpty
            onValue={(v) => ubahDraf({ besaran: v })}
          />
        </div>
        {PARAMETER.map((p) => {
          const nilai = kebijakanAktif?.[p.kunci] ?? Number.NaN;
          const sifat = { id: `${id}-${p.kunci}`, disabled: terkunci };
          return (
            <div key={p.kunci} className="space-y-1.5 text-sm">
              <label htmlFor={sifat.id} className="block text-muted-foreground">
                {p.label}
              </label>
              {p.rupiah ? (
                <RupiahInput {...sifat} value={nilai} onValue={(v) => ubah(p.kunci, Number(v))} />
              ) : (
                <AngkaInput
                  {...sifat}
                  step={p.langkah}
                  value={nilai}
                  onValue={(v) => ubah(p.kunci, v)}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="grid gap-3 border-t p-4 sm:grid-cols-[auto_1fr]">
        <div className="rounded-sm border bg-background px-4 py-3">
          <div className="text-xs text-muted-foreground">Kapasitas penerima</div>
          <div className="num text-2xl font-medium">{kapasitas}</div>
        </div>
        <div
          className={`rounded-sm border px-4 py-3 text-sm ${
            !kebijakanAktif
              ? "bg-background"
              : pelanggaran
                ? "border-bad bg-bad-tint text-bad"
                : "border-kant-garis bg-kant-tint text-kant"
          }`}
        >
          <div className="text-xs font-medium">Pagar etika</div>
          {!kebijakanAktif ? (
            <p>Memuat parameter server…</p>
          ) : pelanggaran ? (
            <p role="alert">
              {pelanggaran}
            </p>
          ) : (
            <p className="num">
              Terpenuhi: bobot_ml × 100 = {desimal.format(kebijakanAktif.bobot_ml * 100)} &lt;
              ambang {desimal.format(kebijakanAktif.ambang_kuota)}. Skor ML saja tidak dapat
              meloloskan pemohon. Bobot utilitas:{" "}
              {desimal.format(kebijakanAktif.bobot_utilitas)}.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
