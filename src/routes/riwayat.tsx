import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { LencanaDasar, LencanaStatus } from "@/components/Lencana";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/api";
import { useAudit } from "@/lib/audit";
import type { EntriRiwayat } from "@/lib/riwayat";

const KETERANGAN = "Riwayat audit etika yang tersimpan di peramban ini.";

export const Route = createFileRoute("/riwayat")({
  head: () => ({
    meta: [
      { title: "Riwayat Audit — Etika Bantuan" },
      { name: "description", content: KETERANGAN },
      { property: "og:title", content: "Riwayat Audit — Etika Bantuan" },
      { property: "og:description", content: KETERANGAN },
    ],
  }),
  component: Riwayat,
});

const waktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "medium" });
const tampilWaktu = (iso: string) => {
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? iso : waktu.format(t);
};

function Entri({ entri }: { entri: EntriRiwayat }) {
  const { muatEntri, hapusEntri } = useAudit();
  const navigate = useNavigate();
  const [rinci, setRinci] = useState(false);
  const r = entri.hasil.ringkasan;
  const k = entri.kebijakan;

  return (
    <article className="rounded-sm border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-card p-3">
        <h2 className="num text-sm font-medium">{tampilWaktu(entri.waktu)}</h2>
        <span className="rounded-sm border bg-background px-2 py-0.5 text-xs text-muted-foreground">
          {entri.mode === "demo" ? "Simulasi klien" : "Server lokal"}
        </span>
      </div>
      <div className="space-y-3 p-3 text-sm">
        <p className="num">
          {r.total_pemohon} pemohon · diterima {r.jumlah_diterima}/{r.kapasitas_penerima} ·{" "}
          {formatRupiah(r.total_dialokasikan)} dari {formatRupiah(r.kuota_anggaran_maksimal)} · wajib
          Kant terdanai {r.wajib_kant_diterima}/{r.jumlah_wajib_kant}
        </p>
        {k && (
          <p className="num text-xs text-muted-foreground">
            Batas kemiskinan {formatRupiah(k.batas_kemiskinan)} · kebutuhan dasar{" "}
            {formatRupiah(k.kebutuhan_dasar_per_tanggungan)} · bobot ML {k.bobot_ml} · ambang{" "}
            {k.ambang_kuota}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => {
              muatEntri(entri);
              void navigate({ to: "/" });
            }}
          >
            Muat ke formulir
          </Button>
          <Button size="sm" variant="outline" aria-expanded={rinci} onClick={() => setRinci(!rinci)}>
            Rincian
          </Button>
          <Button size="sm" variant="outline" onClick={() => hapusEntri(entri.id)}>
            Hapus
          </Button>
        </div>
        {rinci && (
          <ol className="divide-y border-t">
            {entri.hasil.alokasi.map((a) => (
              <li key={a.indeks_input} className="flex flex-wrap items-center gap-2 py-2">
                <span className="num w-8 text-muted-foreground">{a.peringkat}.</span>
                <span className="min-w-40 flex-1 break-words">{a.nama}</span>
                <LencanaDasar kant={a.wajib_kant} />
                <LencanaStatus status={a.status_alokasi} kant={a.wajib_kant} />
                <span
                  className={`num w-12 text-right ${a.wajib_kant ? "text-kant" : "text-bentham"}`}
                >
                  {a.skor_gabungan.toFixed(1)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </article>
  );
}

function Riwayat() {
  const { riwayat, hapusRiwayat } = useAudit();
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b pb-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Riwayat Audit</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {KETERANGAN} Data tidak dikirim ke server mana pun; maksimal 20 audit terakhir.
          </p>
        </div>
        {riwayat.length > 0 && (
          <Button size="sm" variant="outline" onClick={hapusRiwayat}>
            Hapus semua
          </Button>
        )}
      </div>
      {riwayat.length === 0 ? (
        <p className="rounded-sm border p-4 text-sm text-muted-foreground">
          Belum ada audit tersimpan.
        </p>
      ) : (
        riwayat.map((e) => <Entri key={e.id} entri={e} />)
      )}
    </div>
  );
}
