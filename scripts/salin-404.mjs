// GitHub Pages menyajikan 404.html untuk jalur tanpa berkas fisik. Salinan
// cangkang SPA membuat rute klien (/perbandingan, /riwayat) tetap terbuka
// ketika halaman dimuat ulang atau dibuka langsung.
import { copyFileSync, existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const keluaran = (nama) => fileURLToPath(new URL(`../dist/client/${nama}`, import.meta.url));

if (!existsSync(keluaran("index.html"))) {
  console.error("dist/client/index.html tidak ditemukan; pembangkitan cangkang SPA gagal.");
  process.exit(1);
}
copyFileSync(keluaran("index.html"), keluaran("404.html"));
// Tanpa berkas ini Jekyll pada GitHub Pages mengabaikan aset berawalan garis bawah.
writeFileSync(keluaran(".nojekyll"), "");
