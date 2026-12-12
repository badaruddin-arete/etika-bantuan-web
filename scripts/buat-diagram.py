"""Membangkitkan diagram PNG 240 DPI di folder docs/.

Pemakaian:

    python -m pip install matplotlib
    python scripts/buat-diagram.py

Angka pada matriks perbandingan dibaca dari fikstur paritas, yaitu keluaran
mesin etika-bantuan-api untuk lima kasus bawaan antarmuka.

Lisensi keluaran: CC BY 4.0.
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.offsetbox import AnnotationBbox, HPacker, TextArea  # noqa: E402
from matplotlib.patches import FancyArrowPatch, Rectangle  # noqa: E402

AKAR = Path(__file__).resolve().parents[1]
DOCS = AKAR / "docs"
DPI = 240

# Palet Observatorium Grafis & Audit Publik.
LATAR = "#F7F8FA"
PANEL = "#ECEEF2"
TINTA = "#111827"
TINTA_SEKUNDER = "#4B5563"
GARIS = "#CBD2D9"
KANT = "#1E3A5F"
BENTHAM = "#B45309"
BIAS = "#B91C1C"

plt.rcParams.update(
    {
        "font.family": ["Segoe UI", "DejaVu Sans"],
        "text.color": TINTA,
        "figure.facecolor": LATAR,
        "savefig.facecolor": LATAR,
        "axes.facecolor": LATAR,
        "axes.edgecolor": GARIS,
        "axes.labelcolor": TINTA_SEKUNDER,
        "xtick.color": TINTA_SEKUNDER,
        "ytick.color": TINTA,
    }
)


def simpan(gambar, nama: str) -> None:
    DOCS.mkdir(exist_ok=True)
    gambar.savefig(DOCS / nama, dpi=DPI, metadata={"Software": None})
    plt.close(gambar)
    print(f"docs/{nama}")


def kepala(gambar, judul: str, sub: str) -> None:
    gambar.text(0.035, 0.955, judul, fontsize=17, fontweight="bold", va="top")
    gambar.text(0.035, 0.905, sub, fontsize=10, color=TINTA_SEKUNDER, va="top")


def arsitektur() -> None:
    gambar = plt.figure(figsize=(13.5, 9))
    ax = gambar.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 135)
    ax.set_ylim(0, 90)
    ax.axis("off")
    kepala(
        gambar,
        "Arsitektur Antarmuka Audit Dua Mode",
        "Pagar etika diperiksa sebelum perhitungan; ketiga rute membaca keadaan audit yang sama.",
    )

    def kotak(x, y, w, h, judul, isi, aksen=TINTA, latar=PANEL):
        ax.add_patch(Rectangle((x, y), w, h, facecolor=latar, edgecolor=GARIS, linewidth=1))
        ax.add_patch(Rectangle((x, y + h - 0.6), w, 0.6, facecolor=aksen, edgecolor="none"))
        ax.text(x + 1.4, y + h - 2.6, judul, fontsize=10.5, fontweight="bold", va="top", color=aksen)
        ax.text(
            x + 1.4, y + h - 6.0, isi, fontsize=8.8, va="top", color=TINTA_SEKUNDER, linespacing=1.55
        )

    def panah(dari, ke, warna=TINTA):
        ax.add_patch(
            FancyArrowPatch(
                dari, ke, arrowstyle="-|>", mutation_scale=11, color=warna, linewidth=1.1,
                shrinkA=0, shrinkB=0,
            )
        )

    kotak(
        45, 65, 45, 14, "Masukan pengguna",
        "Parameter kebijakan, anggaran total,\ndan data pemohon fiktif",
    )

    kotak(
        5, 39, 56, 19, "Mode Simulasi Klien (bawaan)",
        "Pagar etika: bobot_ml × 100 < ambang_kuota\n"
        "Veto Kant → skor Bentham + ML (60:40)\n"
        "Skor bias heuristik → alokasi bertingkat\n"
        "Deterministik; tanpa panggilan jaringan",
        aksen=BENTHAM,
    )
    kotak(
        74, 39, 56, 19, "Mode Live — etika-bantuan-api (FastAPI)",
        "Pagar etika startup: konfigurasi tidak sah\nmenggagalkan server sebelum melayani\n"
        "GET /konfigurasi · GET /health\nPOST /analisis-batch pada 127.0.0.1:8000",
        aksen=KANT,
    )
    kotak(
        35, 23, 65, 10.5, "Hasil audit",
        "Ringkasan, peringatan, alokasi, dasar keputusan, level bias", latar=LATAR,
    )

    rute = [
        (5, "/  Audit Batch", "Alokasi, pendanaan, dan\npenjelasan setiap keputusan", TINTA),
        (49, "/perbandingan", "Peringkat Bentham tanpa veto\nterhadap peringkat veto Kant", KANT),
        (93, "/riwayat", "Riwayat lokal peramban\n(localStorage, maksimal 20)", TINTA),
    ]
    for x, judul, isi, aksen in rute:
        kotak(x, 3, 37, 13.5, judul, isi, aksen=aksen)

    panah((56, 65), (38, 58), BENTHAM)
    panah((79, 65), (97, 58), KANT)
    panah((33, 39), (52, 33.5), BENTHAM)
    panah((102, 39), (83, 33.5), KANT)
    for x in (23.5, 67.5, 111.5):
        ax.plot([67.5, 67.5, x], [23, 20, 20], color=TINTA, linewidth=1.1)
        panah((x, 20), (x, 16.5))

    ax.text(132, 0.9, "CC BY 4.0 · M. Badaruddin", fontsize=7.5, ha="right", color=TINTA_SEKUNDER)
    simpan(gambar, "arsitektur-antarmuka-audit.png")


def matriks() -> None:
    fikstur = json.loads(
        (AKAR / "src" / "test" / "fixtures" / "paritas-mesin.json").read_text(encoding="utf-8")
    )
    s = next(x for x in fikstur["skenario"] if x["nama"] == "lima kasus antarmuka")
    pemohon = s["permintaan"]["pemohon"]
    ambang = s["kebijakan"]["ambang_kuota"]
    akhir = {a["indeks_input"]: a for a in s["batch"]["alokasi"]}
    bentham = sorted(
        range(len(pemohon)),
        key=lambda i: (-akhir[i]["skor_gabungan"], pemohon[i]["pendapatan_bulanan"], i),
    )
    peringkat_bentham = {i: n for n, i in enumerate(bentham, start=1)}
    urutan = sorted(akhir, key=lambda i: akhir[i]["peringkat"])
    bias = [s["analisis"][i]["skor_potensi_bias"] for i in urutan]
    y = list(range(len(urutan)))

    gambar = plt.figure(figsize=(13.5, 8))
    kepala(
        gambar,
        "Matriks Perbandingan Etika: Bentham terhadap Veto Kant",
        "Lima skenario studi kasus; anggaran Rp4.000.000 untuk dua penerima. "
        "Urutan baris mengikuti prioritas akhir dengan veto.",
    )

    def panel(kiri, lebar, judul):
        ax = gambar.add_axes([kiri, 0.13, lebar, 0.66])
        ax.set_ylim(len(urutan) - 0.5, -0.5)
        ax.set_title(judul, fontsize=11, fontweight="bold", loc="left", pad=12)
        for sisi in ("top", "right", "left"):
            ax.spines[sisi].set_visible(False)
        ax.tick_params(length=0, labelsize=9)
        ax.set_yticks(y)
        for i in y:
            ax.axhline(i + 0.5, color=GARIS, linewidth=0.8, zorder=0)
        return ax

    # Panel 1: skor utilitarian terhadap ambang.
    ax = panel(0.215, 0.24, "Skor utilitarian Bentham + ML")
    skor = [akhir[i]["skor_gabungan"] for i in urutan]
    ax.barh(y, skor, height=0.46, color=BENTHAM, zorder=2)
    ax.axvline(ambang, color=TINTA, linewidth=1, linestyle=(0, (4, 3)), zorder=3)
    ax.text(ambang + 0.8, len(urutan) - 0.56, f"ambang {ambang:g}", fontsize=8, va="bottom")
    ax.set_xlim(0, 72)
    for i, nilai in zip(y, skor):
        ax.text(nilai + 1.2, i, f"{nilai:.1f}", va="center", fontsize=9)
    ax.set_yticklabels([pemohon[i]["nama"].replace(" (", "\n(") for i in urutan])

    # Panel 2: perpindahan peringkat, satu baris untuk satu pemohon.
    ax = panel(0.50, 0.22, "Peringkat: Bentham → veto Kant")
    ax.set_xlim(0.5, len(urutan) + 0.5)
    ax.set_xticks(range(1, len(urutan) + 1))
    ax.set_yticklabels([])
    for baris, i in zip(y, urutan):
        a, b = peringkat_bentham[i], akhir[i]["peringkat"]
        wajib = akhir[i]["wajib_kant"]
        if a != b:
            ax.annotate(
                "",
                xy=(b, baris),
                xytext=(a, baris),
                arrowprops={
                    "arrowstyle": "-|>",
                    "color": KANT if wajib else TINTA_SEKUNDER,
                    "linewidth": 2.6 if wajib else 1.2,
                    "shrinkA": 6,
                    "shrinkB": 6,
                },
            )
        ax.plot([a], [baris], "s", markersize=13, markerfacecolor=LATAR,
                markeredgecolor=BENTHAM, markeredgewidth=2, zorder=3)
        ax.plot([b], [baris], "s", markersize=7, color=KANT, zorder=4)
        selisih = a - b
        teks = "tetap" if selisih == 0 else f"naik {selisih}" if selisih > 0 else f"turun {-selisih}"
        ax.text((a + b) / 2, baris - 0.2, teks, ha="center", va="bottom", fontsize=8.5)

    # Panel 3: indikator skor bias.
    ax = panel(0.765, 0.20, "Skor potensi bias")
    nilai_bias = [b["skor"] for b in bias]
    warna = [
        BIAS if b["level"] == "TINGGI" else TINTA if b["level"] == "SEDANG" else GARIS for b in bias
    ]
    ax.barh(y, nilai_bias, height=0.46, color=warna, zorder=2)
    ax.set_xlim(0, 1)
    ax.set_yticklabels([])
    for i, b in zip(y, bias):
        ax.text(b["skor"] + 0.025, i, f"{b['skor']:.2f}  {b['level']}", va="center", fontsize=9)

    status = {
        "DITERIMA": "diterima",
        "TIDAK_LAYAK": "tidak layak",
        "ANGGARAN_HABIS": "anggaran habis",
    }
    # Warna status: navy untuk wajib Kant, tembaga untuk Bentham, vermilion untuk ditolak.
    potongan = [TextArea("Status akhir —", textprops={"fontsize": 9, "color": TINTA})]
    for i in urutan:
        a = akhir[i]
        warna = BIAS if a["status_alokasi"] != "DITERIMA" else KANT if a["wajib_kant"] else BENTHAM
        teks = f"{pemohon[i]['nama'].split(' (')[0]}: {status[a['status_alokasi']]}"
        potongan.append(TextArea(teks, textprops={"fontsize": 9, "color": warna, "fontweight": "bold"}))
    gambar.add_artist(
        AnnotationBbox(
            HPacker(children=potongan, sep=14, pad=0, align="baseline"),
            (0.035, 0.066),
            xycoords="figure fraction",
            box_alignment=(0, 0.5),
            frameon=False,
            pad=0,
        )
    )
    gambar.text(
        0.035,
        0.025,
        "Kotak tembaga: peringkat Bentham tanpa veto; kotak navy: peringkat akhir; panah navy: "
        "pemohon yang dilindungi veto Kant. Skor bias heuristik; kebijakan ilustratif.",
        fontsize=8.5,
        color=TINTA_SEKUNDER,
    )
    gambar.text(0.965, 0.025, "CC BY 4.0 · M. Badaruddin", fontsize=7.5, ha="right", color=TINTA_SEKUNDER)
    simpan(gambar, "matriks-perbandingan-etika.png")


if __name__ == "__main__":
    arsitektur()
    matriks()
