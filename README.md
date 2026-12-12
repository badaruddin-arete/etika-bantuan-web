# Etika Bantuan Web

[![tests](https://github.com/badaruddin-arete/etika-bantuan-web/actions/workflows/tests.yml/badge.svg)](https://github.com/badaruddin-arete/etika-bantuan-web/actions/workflows/tests.yml)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25112238.svg)](https://doi.org/10.5281/zenodo.25112238)

**Antarmuka Interaktif (GitHub Pages):** https://badaruddin-arete.github.io/etika-bantuan-web/

**Backend API Pasangan:** https://github.com/badaruddin-arete/etika-bantuan-api (DOI: 10.5281/zenodo.25110546)

**Dokumentasi Kurasi (Notion):** https://salt-pisces-192.notion.site/Etika-Bantuan-Web-Antarmuka-Audit-Komparatif-Veto-Deontologis-Kant-dan-Kalkulus-Utilitarian-Bentham-43495901f67181229424efad158020b3

Antarmuka audit komparatif untuk seleksi bantuan sosial. Setiap keputusan ditampilkan melalui dua kerangka etika, sehingga alasan di balik status, urutan pendanaan, dan indikator bias dapat ditelusuri:

- **Veto deontologis Kant:** pemohon berpendapatan di bawah batas kemiskinan *dan* berpenyakit kronis wajib dibantu. Kewajiban ini mendahului seluruh hitungan skor.
- **Kalkulus utilitarian Bentham:** kebutuhan bersih rumah tangga dinormalkan ke skala 0–100, lalu digabung dengan skor kelayakan ML (bobot bawaan 60:40).

Seluruh parameter kebijakan bersifat **ilustratif**. Instrumen ini ditujukan untuk eksplorasi etika komputasional, bukan untuk pengambilan keputusan terhadap manusia sungguhan.

## Alur data

```mermaid
flowchart LR
    U["Pengguna"] --> F["Formulir pemohon dan parameter kebijakan"]
    F --> M{"Mode"}
    M -- "Simulasi Klien" --> S["Mesin simulasi di peramban"]
    M -- "Live" --> A["POST /analisis-batch pada etika-bantuan-api"]
    S --> H["Hasil alokasi"]
    A --> H
    H --> R1["Audit Batch"]
    H --> R2["Perbandingan Etika"]
    H --> R3["Riwayat Audit"]
```

![Arsitektur antarmuka audit](docs/arsitektur-antarmuka-audit.png)

## Tiga tampilan audit

| Rute | Tampilan | Isi |
|---|---|---|
| `/` | Audit Batch | Pengisian data pemohon, pengaturan kebijakan dan anggaran, hasil alokasi beserta penjelasan dan faktor bias. |
| `/perbandingan` | Perbandingan Etika | Peringkat Bentham tanpa veto disandingkan dengan peringkat setelah veto Kant pada kapasitas anggaran yang sama. |
| `/riwayat` | Riwayat Audit | Daftar audit terdahulu yang dapat dirinci, dimuat kembali ke formulir, atau dihapus. |

## Dua mode

| Mode | Tempat perhitungan | Keterangan |
|---|---|---|
| **Simulasi Klien** (bawaan) | Peramban | Deterministik dan tidak memerlukan server. Data pemohon tidak dikirim ke mana pun. |
| **Live** | `etika-bantuan-api` lokal | Memanggil `POST /analisis-batch` pada `http://127.0.0.1:8000`. |

Pada Mode Live, kebijakan yang berlaku adalah konfigurasi server, bukan isian pada antarmuka. Server dijalankan sesuai petunjuk di repositori [etika-bantuan-api](https://github.com/badaruddin-arete/etika-bantuan-api). Peramban dapat meminta izin akses jaringan lokal saat situs GitHub Pages menghubungi server tersebut.

## Mesin simulasi klien

Mesin di [`src/lib/mesin.ts`](src/lib/mesin.ts) merupakan port dari mesin `etika-bantuan-api`, mencakup urutan operasi, pembulatan, dan teks penjelasan. Paritasnya diuji terhadap fikstur yang dibangkitkan dari mesin Python.

1. **Pagar etika.** Konfigurasi ditolak bila `bobot_ml × 100 >= ambang_kuota`, agar skor ML saja tidak pernah cukup untuk meloloskan pemohon.
2. **Veto Kant.** `pendapatan < batas_kemiskinan` dan kondisi kronis menghasilkan kewajiban mutlak.
3. **Skor Bentham.** `U = (tanggungan + 1) × kebutuhan_dasar × pengali_kesehatan − pendapatan`.
4. **Skor bias heuristik.** Faktor pemicu dijumlahkan menjadi level RENDAH, SEDANG, atau TINGGI.
5. **Alokasi bertingkat.** Urutan pendanaan: wajib Kant, lolos ambang, lalu di bawah ambang (tidak didanai).

| Parameter | Nilai bawaan |
|---|---|
| `batas_kemiskinan` | Rp600.000 |
| `kebutuhan_dasar_per_tanggungan` | Rp800.000 |
| `pengali_kesehatan_kronis` | 1,5 |
| `skala_utilitas` | Rp5.000.000 |
| `bobot_utilitas` / `bobot_ml` | 0,6 / 0,4 |
| `ambang_kuota` | 50 |
| `nilai_bantuan_per_pemohon` | Rp2.000.000 |

![Matriks perbandingan etika pada lima skenario](docs/matriks-perbandingan-etika.png)

## Menjalankan secara lokal

Diperlukan [Bun](https://bun.sh).

```bash
bun install
bun run dev
```

Pemeriksaan:

```bash
bun run test
bun run typecheck
```

Build statis untuk GitHub Pages (sintaks Bash):

```bash
VITE_BASE_PATH=/etika-bantuan-web/ bun run build
```

Hasil build berada di `dist/client`, termasuk `404.html` agar rute tetap terbuka saat halaman dimuat ulang. Penerbitan otomatis dijalankan oleh [`pages.yml`](.github/workflows/pages.yml) pada setiap push ke `main`, dengan sumber GitHub Pages diatur ke **GitHub Actions**.

## Pembangkitan ulang artefak

| Artefak | Perintah |
|---|---|
| Fikstur paritas | `python -B scripts/buat-fikstur-paritas.py ../etika-bantuan-api` |
| `codemeta.json` dari `CITATION.cff` | `node scripts/buat-codemeta.mjs` |
| Diagram pada `docs/` | `python scripts/buat-diagram.py` (memerlukan `matplotlib`) |

Pembangkitan fikstur memerlukan salinan `etika-bantuan-api` beserta dependensi Python-nya.

## Teknologi

React, TypeScript, TanStack Start (mode SPA, berbasis Vite), Tailwind CSS, shadcn/ui, dan Vitest.

## Keterbatasan

- Parameter kebijakan dan lima kasus uji bersifat ilustratif, tidak diturunkan dari data kependudukan.
- Skor bias merupakan heuristik, bukan ukuran keadilan yang tervalidasi.
- Skor kelayakan ML diisi manual; repositori ini tidak memuat model prediktif.
- Tidak ada autentikasi. Riwayat audit hanya tersimpan di penyimpanan lokal peramban (maksimal 20 entri) dan memuat data yang diisikan pada formulir.

## Lisensi

Lisensi ganda:

- Kode sumber: **MIT**, lihat [LICENSE](LICENSE).
- Desain antarmuka, instrumen visualisasi audit, diagram arsitektural, dan dokumentasi: **CC BY 4.0**, lihat [LICENSE-CONTENT](LICENSE-CONTENT).

## Sitasi

Metadata sitasi tersedia pada [CITATION.cff](CITATION.cff) dan [codemeta.json](codemeta.json).

> Badaruddin, M. (2026). *Etika Bantuan Web: Antarmuka Audit Komparatif Veto Deontologis Kant dan Kalkulus Utilitarian Bentham* (Versi 1.0.0) [Perangkat lunak]. https://github.com/badaruddin-arete/etika-bantuan-web

Perangkat lunak pasangan: `etika-bantuan-api`, DOI [10.5281/zenodo.25110546](https://doi.org/10.5281/zenodo.25110546).
