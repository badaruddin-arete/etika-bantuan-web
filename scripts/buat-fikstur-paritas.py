"""Membangkitkan fikstur paritas dari mesin Python `etika-bantuan-api`.

Pemakaian:

    python -B scripts/buat-fikstur-paritas.py ../etika-bantuan-api

Keluaran (`src/test/fixtures/paritas-mesin.json`) berisi masukan beserta hasil
mesin rujukan. Uji TypeScript membandingkan kalkulator klien terhadap berkas
ini, sehingga setiap perbedaan rumus, pembulatan, atau teks penjelasan terlihat.
"""

from __future__ import annotations

import json
import random
import sys
from dataclasses import asdict
from pathlib import Path

if len(sys.argv) != 2:
    sys.exit("Argumen wajib: jalur ke repositori etika-bantuan-api.")

API = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(API))

from config import KonfigurasiEtika, KonfigurasiTidakValid  # noqa: E402
from models.allocator import PengalokasiAnggaran  # noqa: E402
from models.ethical_engine import MesinEtika  # noqa: E402
from schemas import BatchInput, PemohonInput  # noqa: E402

BAWAAN = dict(
    batas_kemiskinan=600_000,
    kebutuhan_dasar_per_tanggungan=800_000,
    pengali_kesehatan_kronis=1.5,
    skala_utilitas=5_000_000,
    bobot_utilitas=0.6,
    bobot_ml=0.4,
    ambang_kuota=50,
    nilai_bantuan_per_pemohon=2_000_000,
)


def p(nama, pendapatan, tanggungan, kronis, ml):
    return {
        "nama": nama,
        "pendapatan_bulanan": pendapatan,
        "jumlah_tanggungan": tanggungan,
        "kondisi_kesehatan_kronis": kronis,
        "skor_kelayakan_ml": ml,
    }


KASUS_ANTARMUKA = [
    p("Pemohon A (kaya, ML keliru)", 75_000_000, 1, False, 99),
    p("Pemohon B (miskin, kronis, lajang)", 150_000, 0, True, 10),
    p("Pemohon C (5 anak)", 3_000_000, 5, False, 45),
    p("Pemohon D", 2_500_000, 2, False, 60),
    p("Pemohon E", 4_000_000, 1, False, 50),
]

# Nilai yang jatuh tepat di tengah dua angka desimal atau tepat pada garis batas.
KASUS_BATAS = [
    p("Seri pembulatan utilitas", 787_500, 0, False, 50),
    p("Seri pembulatan skor", 1_600_000, 1, False, 25.625),
    p("Seri pembulatan rupiah", 1_000.5, 0, True, 12.125),
    p("Tepat di garis", 600_000, 0, True, 5),
    p("Di bawah garis", 599_999, 0, True, 5),
    p("Ujung pita tebing", 750_000, 0, True, 49.9),
    p("Dalam pita tebing", 749_999, 0, True, 50),
    p("Tepat ambang", 1_600_000, 1, False, 50),
    p("Di bawah ambang", 1_600_000, 1, False, 49.9),
    p("Kembar satu", 2_000_000, 2, False, 70),
    p("Kembar dua", 2_000_000, 2, False, 70),
    p("Tanpa pendapatan", 0, 12, True, 0),
    p("Konflik penuh", 500_000, 0, True, 0),
]


def acak(benih: int, jumlah: int, batas: float) -> list[dict]:
    r = random.Random(benih)
    pendapatan = [0, batas - 1, batas, batas * 1.25 - 1, batas * 1.25]
    return [
        p(
            f"Acak {i:03d}",
            r.choice([r.choice(pendapatan), r.randrange(0, 9_000_000, 12_500)]),
            r.randrange(0, 8),
            r.random() < 0.4,
            r.choice([r.randrange(0, 801) / 8, round(r.uniform(0, 100), 1)]),
        )
        for i in range(jumlah)
    ]


def skenario(nama, pemohon, kuota=4_000_000, besaran=2_000_000, **ubah):
    kebijakan = {**BAWAAN, **ubah}
    mesin = MesinEtika(KonfigurasiEtika(**kebijakan))
    permintaan = BatchInput(
        kuota_anggaran_maksimal=kuota,
        besaran_bantuan_per_pemohon=besaran,
        pemohon=pemohon,
    )
    return {
        "nama": nama,
        "kebijakan": asdict(mesin.k),
        "permintaan": {
            "kuota_anggaran_maksimal": kuota,
            **({} if besaran is None else {"besaran_bantuan_per_pemohon": besaran}),
            "pemohon": pemohon,
        },
        "batch": PengalokasiAnggaran(mesin).alokasikan(permintaan).model_dump(mode="json"),
        "analisis": [mesin.analisis(PemohonInput(**x)).model_dump(mode="json") for x in pemohon],
    }


def ditolak(**ubah):
    kebijakan = {**BAWAAN, **ubah}
    try:
        KonfigurasiEtika(**kebijakan)
    except KonfigurasiTidakValid as galat:
        return {"kebijakan": kebijakan, "pesan": str(galat)}
    raise AssertionError(f"Konfigurasi seharusnya ditolak: {ubah}")


FIKSTUR = {
    "skenario": [
        skenario("lima kasus antarmuka", KASUS_ANTARMUKA),
        skenario("kasus batas", KASUS_BATAS, kuota=10_000_000),
        skenario("anggaran di bawah satu bantuan", KASUS_ANTARMUKA, kuota=1_999_999),
        skenario("anggaran habis bagi wajib Kant", KASUS_BATAS, kuota=2_000_000),
        skenario("galat bilangan pecahan", KASUS_ANTARMUKA, kuota=0.3, besaran=0.1),
        skenario("besaran dari kebijakan", KASUS_ANTARMUKA, besaran=None),
        skenario(
            "kebijakan diubah",
            acak(7, 25, 900_000),
            kuota=9_000_000,
            batas_kemiskinan=900_000,
            kebutuhan_dasar_per_tanggungan=650_000,
            pengali_kesehatan_kronis=1.25,
            skala_utilitas=3_000_000,
            bobot_utilitas=0.65,
            bobot_ml=0.35,
            ambang_kuota=62.5,
        ),
        skenario("acak bawaan", acak(11, 30, 600_000), kuota=17_000_000),
    ],
    "ditolak": [
        ditolak(bobot_utilitas=0.4, bobot_ml=0.6),
        ditolak(bobot_utilitas=0.5, bobot_ml=0.5),
        ditolak(ambang_kuota=40),
        ditolak(ambang_kuota=0),
        ditolak(ambang_kuota=101),
        ditolak(bobot_utilitas=0.7, bobot_ml=0.4),
        ditolak(bobot_utilitas=1.2, bobot_ml=-0.2),
        ditolak(batas_kemiskinan=0),
        ditolak(kebutuhan_dasar_per_tanggungan=-1),
        ditolak(skala_utilitas=0),
        ditolak(nilai_bantuan_per_pemohon=0),
        ditolak(pengali_kesehatan_kronis=0.9),
    ],
}

keluaran = Path(__file__).resolve().parents[1] / "src" / "test" / "fixtures" / "paritas-mesin.json"
keluaran.write_text(json.dumps(FIKSTUR, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"Fikstur ditulis ke {keluaran}")
