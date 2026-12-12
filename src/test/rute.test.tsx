import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Fragment } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Cangkang dokumen (<html>, <head>) tidak diperlukan di jsdom.
beforeAll(() => {
  const probe = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  (probe.routeTree.options as { shellComponent?: unknown }).shellComponent = Fragment;
});

const fetchPalsu = vi.fn();
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", fetchPalsu);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  fetchPalsu.mockReset();
});

async function buka(jalur: string, judul: string) {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [jalur] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1, name: judul });
  return router;
}

const jalankan = () => fireEvent.click(screen.getByRole("button", { name: "Jalankan Audit Etika" }));
const tabelHasil = () => screen.getByRole("table", { name: "Hasil alokasi" });
const barisHasil = (nama: RegExp) => within(tabelHasil()).getByRole("row", { name: nama });
const isi = (label: string, nilai: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value: nilai } });

describe("Rute /", () => {
  it("mengaudit lima kasus bawaan tanpa memanggil jaringan", async () => {
    await buka("/", "Audit Batch");
    jalankan();
    expect(barisHasil(/Pemohon B/)).toHaveTextContent("Kewajiban Kant");
    expect(barisHasil(/Pemohon B/)).toHaveTextContent("40.3");
    expect(barisHasil(/Pemohon D/)).toHaveTextContent("ANGGARAN HABIS");
    expect(fetchPalsu).not.toHaveBeenCalled();
  });

  it("menghitung ulang setelah batas kemiskinan diubah", async () => {
    await buka("/", "Audit Batch");
    jalankan();
    isi("Batas kemiskinan", "100000");
    expect(screen.getByText(/telah berubah sejak audit terakhir/)).toBeInTheDocument();
    jalankan();
    expect(barisHasil(/Pemohon B/)).toHaveTextContent("Skor Bentham");
    expect(barisHasil(/Pemohon B/)).toHaveTextContent("TIDAK LAYAK");
  });

  it("menolak kebijakan yang melanggar pagar etika", async () => {
    await buka("/", "Audit Batch");
    isi("Bobot ML", "0.6");
    expect(screen.getByRole("alert")).toHaveTextContent("bobot_ml x 100 (60.0)");
    expect(screen.getByRole("button", { name: "Jalankan Audit Etika" })).toBeDisabled();
  });

  it("mengaudit pemohon yang ditambahkan dan disunting", async () => {
    await buka("/", "Audit Batch");
    fireEvent.click(screen.getByRole("button", { name: "Tambah pemohon" }));
    fireEvent.change(screen.getAllByLabelText("Nama pemohon baris 6")[0]!, {
      target: { value: "Pemohon baru" },
    });
    isi("Anggaran total", "20000000");
    jalankan();
    expect(barisHasil(/Pemohon baru/)).toBeInTheDocument();
  });
});

describe("Rute /perbandingan", () => {
  it("memperlihatkan divergensi peringkat Bentham dan veto Kant", async () => {
    await buka("/perbandingan", "Perbandingan Etika");
    const tabel = screen.getByRole("table", { name: "Divergensi peringkat" });
    const b = within(tabel).getByRole("row", { name: /Pemohon B/ });
    expect(b).toHaveTextContent("+2");
    expect(b).toHaveTextContent("Konflik");
    expect(fetchPalsu).not.toHaveBeenCalled();
  });
});

describe("Rute /riwayat", () => {
  it("menampilkan keadaan kosong", async () => {
    await buka("/riwayat", "Riwayat Audit");
    expect(screen.getByText(/Belum ada audit tersimpan/)).toBeInTheDocument();
  });

  it("menyimpan audit, memuatnya kembali, lalu menghapusnya", async () => {
    const router = await buka("/", "Audit Batch");
    isi("Anggaran total", "6000000");
    jalankan();
    await router.navigate({ to: "/riwayat" });
    await screen.findByRole("heading", { level: 1, name: "Riwayat Audit" });
    expect(screen.getByRole("article")).toHaveTextContent("5 pemohon");

    fireEvent.click(screen.getByRole("button", { name: "Muat ke formulir" }));
    await screen.findByRole("heading", { level: 1, name: "Audit Batch" });
    expect(screen.getByLabelText("Anggaran total")).toHaveValue("6.000.000");

    await router.navigate({ to: "/riwayat" });
    fireEvent.click(await screen.findByRole("button", { name: "Hapus" }));
    expect(screen.getByText(/Belum ada audit tersimpan/)).toBeInTheDocument();
  });
});

describe("Jalur tidak dikenal", () => {
  it("menampilkan halaman tidak ditemukan berbahasa Indonesia", async () => {
    await buka("/tidak-ada", "404");
    expect(screen.getByText("Halaman tidak ditemukan")).toBeInTheDocument();
  });
});
