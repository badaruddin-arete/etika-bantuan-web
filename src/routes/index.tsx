import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Play, XCircle } from "lucide-react";

import { FormPemohon } from "@/components/FormPemohon";
import { HasilAudit } from "@/components/HasilAudit";
import { PanelKebijakan } from "@/components/PanelKebijakan";
import { Button } from "@/components/ui/button";
import { useAudit } from "@/lib/audit";
import { daftarKekurangan } from "@/lib/validasi";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Etika Bantuan - Audit Seleksi Bantuan Sosial" },
      {
        name: "description",
        content:
          "Prototipe audit seleksi bantuan sosial dengan Utilitarianisme Bentham dan Deontologi Kant. Semua parameter kebijakan bersifat ilustratif, bukan untuk keputusan nyata.",
      },
      { property: "og:title", content: "Etika Bantuan - Audit Seleksi Bantuan Sosial" },
      {
        property: "og:description",
        content:
          "Audit seleksi bantuan sosial dengan kerangka etika Bentham dan Kant; parameter ilustratif, bukan untuk keputusan nyata.",
      },
    ],
  }),
  component: AuditBatch,
});

function AuditBatch() {
  const { draf, kebijakanAktif, hasil, kedaluwarsa, loading, galat, jalankan } = useAudit();
  const kurang = daftarKekurangan(draf, kebijakanAktif);
  const sah = kurang.length === 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b pb-4">
        <h1 className="font-serif text-3xl tracking-tight">Audit Batch</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Uji alokasi bantuan terhadap dua lensa:{" "}
          <span className="text-bentham">kalkulus utilitarian Bentham</span> dan{" "}
          <span className="text-kant">kewajiban kategoris Kant</span> yang berkedudukan sebagai veto.
        </p>
      </div>

      <PanelKebijakan />
      <FormPemohon />

      <div className="space-y-2">
        <Button
          size="lg"
          disabled={!sah || loading}
          onClick={jalankan}
          aria-describedby={!sah ? "audit-kurang" : undefined}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {loading ? "Menjalankan audit…" : "Jalankan Audit Etika"}
        </Button>
        {!sah && (
          <div id="audit-kurang" className="text-xs text-muted-foreground">
            <span>Lengkapi dulu:</span>
            <ul className="mt-1 list-disc pl-5">
              {kurang.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {galat && (
        <div role="alert" className="flex gap-3 rounded-sm border border-bad p-4 text-sm text-bad">
          <XCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-2">
            <p>{galat.message}</p>
            {galat.details.length > 0 && (
              <ul className="list-disc pl-5">
                {galat.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
            {galat.retry && (
              <Button size="sm" variant="outline" onClick={jalankan} disabled={loading}>
                Coba lagi
              </Button>
            )}
          </div>
        </div>
      )}

      {hasil && !galat && <HasilAudit hasil={hasil} kedaluwarsa={kedaluwarsa} />}

      <section className="space-y-3 border-t pt-6 text-sm" aria-labelledby="about-project">
        <h2 id="about-project" className="font-serif text-xl">
          Tentang proyek
        </h2>
        <p>
          Audit seleksi bantuan sosial dengan dua kerangka etika: Utilitarianisme (Bentham)
          menghitung manfaat, Deontologi (Kant) menetapkan kewajiban mutlak yang mendahului
          hitungan.
        </p>
        <p className="text-muted-foreground">
          Instrumen eksplorasi etika komputasional oleh M. Badaruddin — parameter kebijakan bersifat
          ilustratif dan tidak ditujukan untuk pengambilan keputusan terhadap manusia sungguhan.
        </p>
        <a
          className="inline-block underline underline-offset-4"
          href="https://github.com/badaruddin-arete/etika-bantuan-api"
          target="_blank"
          rel="noopener noreferrer"
        >
          Kode backend di GitHub
        </a>
      </section>
    </div>
  );
}
