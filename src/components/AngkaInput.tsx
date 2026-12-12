import { useEffect, useState, type ComponentProps } from "react";

import { Input } from "@/components/ui/input";

type Sisa = Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type">;

const idFmt = new Intl.NumberFormat("id-ID");

/** Isian Rupiah dengan pemisah ribuan id-ID; nilai yang diteruskan berupa angka. */
export function RupiahInput({
  value,
  onValue,
  allowEmpty,
  className,
  ...rest
}: {
  value: number | "";
  onValue: (v: number | "") => void;
  allowEmpty?: boolean;
} & Sisa) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
      >
        Rp
      </span>
      <Input
        {...rest}
        type="text"
        inputMode="numeric"
        className={`num bg-background pl-9 ${className ?? ""}`}
        value={value === "" || !Number.isFinite(value) ? "" : idFmt.format(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          onValue(digits === "" ? (allowEmpty ? "" : 0) : Number(digits));
        }}
      />
    </div>
  );
}

const tampil = (n: number) => (Number.isFinite(n) ? String(n) : "");

/** Isian desimal; teks antara (mis. kosong saat mengetik) tidak ditimpa. */
export function AngkaInput({
  value,
  onValue,
  className,
  ...rest
}: { value: number; onValue: (v: number) => void } & Sisa) {
  const [teks, setTeks] = useState(() => tampil(value));
  useEffect(() => {
    setTeks((lama) => (lama !== "" && Number(lama) === value ? lama : tampil(value)));
  }, [value]);
  return (
    <Input
      {...rest}
      type="number"
      className={`num bg-background ${className ?? ""}`}
      value={teks}
      onChange={(e) => {
        setTeks(e.target.value);
        onValue(e.target.value === "" ? Number.NaN : Number(e.target.value));
      }}
    />
  );
}
