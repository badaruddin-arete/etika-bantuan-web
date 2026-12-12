import { CheckCircle2, CircleSlash, XCircle } from "lucide-react";

import type { LevelBias, StatusAlokasi } from "@/lib/api";

const DASAR = "inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-2 py-0.5 text-xs";

// Diterima memakai warna lensa yang meloloskan; penolakan selalu vermilion.
const STATUS: Record<StatusAlokasi, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
  DITERIMA: {
    label: "DITERIMA",
    cls: "text-background",
    Icon: CheckCircle2,
  },
  TIDAK_LAYAK: {
    label: "TIDAK LAYAK",
    cls: "border-bad bg-bad-tint text-bad",
    Icon: XCircle,
  },
  ANGGARAN_HABIS: {
    label: "ANGGARAN HABIS",
    cls: "border-dashed border-bad bg-background text-bad",
    Icon: CircleSlash,
  },
};

const BIAS: Record<LevelBias, string> = {
  RENDAH: "border-border bg-background text-muted-foreground",
  SEDANG: "border-foreground bg-background text-foreground",
  TINGGI: "border-bad bg-bad text-background",
};

export function LencanaStatus({ status, kant }: { status: StatusAlokasi; kant: boolean }) {
  const s = STATUS[status];
  const lensa =
    status !== "DITERIMA" ? "" : kant ? "border-kant bg-kant" : "border-bentham bg-bentham";
  return (
    <span className={`${DASAR} font-medium ${s.cls} ${lensa}`}>
      <s.Icon aria-hidden className="h-3.5 w-3.5" />
      {s.label}
    </span>
  );
}

export const LencanaBias = ({ level }: { level: LevelBias }) => (
  <span className={`${DASAR} num ${BIAS[level]}`}>{level}</span>
);

export const LencanaDasar = ({ kant }: { kant: boolean }) => (
  <span
    className={`${DASAR} ${kant ? "border-kant bg-kant-tint text-kant" : "border-bentham bg-background text-bentham"}`}
  >
    {kant ? "Kewajiban Kant" : "Skor Bentham"}
  </span>
);

/** Batang skor 0-100 dengan garis tegak penanda ambang kuota. */
export function BatangSkor({
  skor,
  kant,
  ambang,
}: {
  skor: number;
  kant: boolean;
  ambang: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-1.5 w-24 bg-border" aria-hidden>
        <div
          className={`h-full ${kant ? "bg-kant" : "bg-bentham"}`}
          style={{ width: `${Math.min(100, skor)}%` }}
        />
        <div className="absolute -top-1 h-3.5 w-px bg-foreground" style={{ left: `${ambang}%` }} />
      </div>
      <span className={`num text-xs font-medium ${kant ? "text-kant" : "text-bentham"}`}>
        {skor.toFixed(1)}
      </span>
    </div>
  );
}
