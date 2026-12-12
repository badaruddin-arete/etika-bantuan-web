import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { FlaskConical, Plus, Trash2 } from "lucide-react";

import { RupiahInput } from "@/components/AngkaInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { KASUS_UJI, type Pemohon } from "@/lib/api";
import { barisKosong, jadikanBaris, useAudit, type Baris } from "@/lib/audit";
import { galatBaris, type Kolom } from "@/lib/validasi";

const kelasGalat = (err?: string) =>
  err ? "border-destructive focus-visible:ring-destructive" : "";

export function FormPemohon() {
  const { draf, ubahDraf } = useAudit();
  const rows = draf.rows;
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const fokusId = useRef<number | null>(null);

  useEffect(() => {
    if (fokusId.current == null) return;
    const el = document.querySelector<HTMLInputElement>(`[data-row-name="${fokusId.current}"]`);
    fokusId.current = null;
    el?.focus();
  }, [rows]);

  const sentuh = (key: string) => setTouched((s) => (s.has(key) ? s : new Set(s).add(key)));
  const ubah = (id: number, patch: Partial<Pemohon>) =>
    ubahDraf((d) => ({ rows: d.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const hapus = (id: number) => ubahDraf((d) => ({ rows: d.rows.filter((r) => r.id !== id) }));

  const tambah = () => {
    const baru = barisKosong();
    fokusId.current = baru.id;
    ubahDraf((d) => ({ rows: [...d.rows, baru] }));
  };

  const saatTombol = (idx: number) => (ev: KeyboardEvent) => {
    if (
      ev.key === "Enter" &&
      idx === rows.length - 1 &&
      (ev.target as HTMLElement).tagName === "INPUT"
    ) {
      ev.preventDefault();
      tambah();
    }
  };

  const isianBaris = (r: Baris, i: number) => {
    const e = galatBaris(r);
    const k = (f: Kolom) => `${r.id}.${f}`;
    const err = (f: Kolom) => (touched.has(k(f)) ? e[f] : undefined);
    const pesan = (f: Kolom) => err(f) && <p className="mt-1 text-xs text-bad">{err(f)}</p>;
    return {
      nama: (
        <>
          <Input
            data-row-name={r.id}
            value={r.nama}
            className={`bg-background ${kelasGalat(err("nama"))}`}
            aria-invalid={!!err("nama")}
            aria-label={`Nama pemohon baris ${i + 1}`}
            onBlur={() => sentuh(k("nama"))}
            onChange={(ev) => ubah(r.id, { nama: ev.target.value })}
            placeholder="Nama pemohon"
          />
          {pesan("nama")}
        </>
      ),
      pendapatan: (
        <>
          <RupiahInput
            value={r.pendapatan_bulanan}
            className={kelasGalat(err("pendapatan_bulanan"))}
            aria-label={`Pendapatan bulanan baris ${i + 1}`}
            aria-invalid={!!err("pendapatan_bulanan")}
            onBlur={() => sentuh(k("pendapatan_bulanan"))}
            onValue={(v) => ubah(r.id, { pendapatan_bulanan: v === "" ? 0 : v })}
          />
          {pesan("pendapatan_bulanan")}
        </>
      ),
      tanggungan: (
        <>
          <Input
            type="number"
            min={0}
            step={1}
            className={`num bg-background ${kelasGalat(err("jumlah_tanggungan"))}`}
            value={r.jumlah_tanggungan}
            aria-label={`Jumlah tanggungan baris ${i + 1}`}
            aria-invalid={!!err("jumlah_tanggungan")}
            onBlur={() => sentuh(k("jumlah_tanggungan"))}
            onChange={(ev) => ubah(r.id, { jumlah_tanggungan: Number(ev.target.value) })}
          />
          {pesan("jumlah_tanggungan")}
        </>
      ),
      kronis: (
        <Switch
          checked={r.kondisi_kesehatan_kronis}
          aria-label={`Kondisi kesehatan kronis baris ${i + 1}`}
          onCheckedChange={(v) => ubah(r.id, { kondisi_kesehatan_kronis: v })}
        />
      ),
      skor: (
        <>
          <div className="flex items-center gap-2">
            <Slider
              min={0}
              max={100}
              step={1}
              value={[r.skor_kelayakan_ml || 0]}
              className="flex-1"
              aria-label={`Skor kelayakan ML baris ${i + 1}`}
              onValueChange={([v]) => ubah(r.id, { skor_kelayakan_ml: v ?? 0 })}
            />
            <Input
              type="number"
              min={0}
              max={100}
              className={`num w-16 bg-background px-2 ${kelasGalat(err("skor_kelayakan_ml"))}`}
              aria-label={`Skor kelayakan ML angka baris ${i + 1}`}
              aria-invalid={!!err("skor_kelayakan_ml")}
              onBlur={() => sentuh(k("skor_kelayakan_ml"))}
              value={r.skor_kelayakan_ml}
              onChange={(ev) => ubah(r.id, { skor_kelayakan_ml: Number(ev.target.value) })}
            />
          </div>
          {pesan("skor_kelayakan_ml")}
        </>
      ),
      hapus: (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Hapus pemohon baris ${i + 1}`}
          onClick={() => hapus(r.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      ),
    };
  };

  const label = (teks: string) => <span className="text-xs text-muted-foreground">{teks}</span>;

  return (
    <section className="rounded-md border border-t-2 border-t-bentham bg-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b p-4 sm:flex sm:justify-between">
        <h2 className="text-sm font-medium">
          Pemohon <span className="num text-muted-foreground">({rows.length})</span>
        </h2>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            size="sm"
            onClick={() => ubahDraf({ rows: jadikanBaris(KASUS_UJI) })}
          >
            <FlaskConical className="h-4 w-4" />
            Muat 5 kasus uji
          </Button>
          <Button variant="outline" size="sm" onClick={tambah}>
            <Plus className="h-4 w-4" />
            Tambah pemohon
          </Button>
        </div>
      </div>

      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full min-w-[860px] table-fixed text-sm" aria-label="Data pemohon">
          <colgroup>
            <col className="w-64" />
            <col className="w-40" />
            <col className="w-24" />
            <col className="w-16" />
            <col className="w-52" />
            <col className="w-12" />
          </colgroup>
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="p-2 pl-4 font-normal">Nama</th>
              <th className="p-2 font-normal">Pendapatan bulanan</th>
              <th className="p-2 font-normal">Tanggungan</th>
              <th className="p-2 font-normal">Kronis</th>
              <th className="p-2 font-normal">Skor kelayakan ML</th>
              <th className="p-2">
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const f = isianBaris(r, i);
              return (
                <tr key={r.id} className="border-b align-top last:border-0" onKeyDown={saatTombol(i)}>
                  <td className="p-2 pl-4">{f.nama}</td>
                  <td className="p-2">{f.pendapatan}</td>
                  <td className="p-2">{f.tanggungan}</td>
                  <td className="p-2 pt-4">{f.kronis}</td>
                  <td className="p-2">{f.skor}</td>
                  <td className="p-2 pr-3">{f.hapus}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-muted-foreground">
                  Belum ada pemohon.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ul className="divide-y md:hidden">
        {rows.map((r, i) => {
          const f = isianBaris(r, i);
          return (
            <li key={r.id} className="space-y-3 p-4" onKeyDown={saatTombol(i)}>
              <div className="flex items-center justify-between">
                <span className="num text-xs text-muted-foreground">Baris {i + 1}</span>
                {f.hapus}
              </div>
              <div className="space-y-1 text-sm">
                {label("Nama")}
                {f.nama}
              </div>
              <div className="space-y-1 text-sm">
                {label("Pendapatan bulanan")}
                {f.pendapatan}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1 text-sm">
                  {label("Tanggungan")}
                  {f.tanggungan}
                </div>
                <div className="space-y-1 text-sm">
                  <span className="block text-xs text-muted-foreground">Kronis</span>
                  <div className="pt-2">{f.kronis}</div>
                </div>
              </div>
              <div className="space-y-1 text-sm">
                {label("Skor kelayakan ML")}
                {f.skor}
              </div>
            </li>
          );
        })}
        {rows.length === 0 && (
          <li className="p-6 text-center text-sm text-muted-foreground">Belum ada pemohon.</li>
        )}
      </ul>
    </section>
  );
}
