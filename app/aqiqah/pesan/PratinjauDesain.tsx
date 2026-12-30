"use client";
import { useState } from "react";
import { Gelasio, Lobster, Nunito } from "next/font/google";
import { fotoDesain } from "../katalog";
import { ortuCetak, tanggalPanjang, teksAnakKe } from "../sunnah";
import type { DataAqiqah } from "../sunnah";

// Pratinjau hangtag, stiker, sertifikat & stiker dus dengan data anak yang diisi di form.
// Latar: public/katalog-aqiqah/<desain>-<laki|perempuan>-kosong.webp (desain asli tanpa nama, tanggal & orang tua);
// tulisannya digambar di atasnya memakai koordinat gambar asli, lalu mengecil / turun baris sendiri bila panjang.

const fSerif = Gelasio({ subsets: ["latin"], weight: "700", style: "italic", preload: false });
const fHias = Lobster({ subsets: ["latin"], weight: "400", preload: false });
const fTebal = Nunito({ subsets: ["latin"], weight: "800", preload: false });

export type JenisDesain = "hangtag" | "stiker" | "sertifikat" | "stiker-dus";
/** x, y = titik tengah; w, h = ruang yang tersedia; maks = ukuran huruf terbesar */
type Tulisan = { isi: string; x: number; y: number; w: number; h: number; maks: number; font: string; warna: string; tepi?: string; tebal?: number };

const lebarHuruf = (c: string) => (/[ilI.,'’|()\-: jtf]/.test(c) ? 0.36 : /[mwMW&]/.test(c) ? 0.98 : /[A-Z]/.test(c) ? 0.76 : 0.58);
const lebar = (t: string) => [...t].reduce((s, c) => s + lebarHuruf(c), 0);

/** Bagi kata ke n baris sehingga baris terpanjang sependek mungkin */
function bagi(kata: string[], n: number): string[] {
  if (n <= 1 || kata.length <= 1) return [kata.join(" ")];
  let hasil: string[] = [], terbaik = Infinity;
  for (let i = 1; i <= kata.length - n + 1; i++) {
    const coba = [kata.slice(0, i).join(" "), ...bagi(kata.slice(i), n - 1)];
    const p = Math.max(...coba.map(lebar));
    if (p < terbaik) { terbaik = p; hasil = coba; }
  }
  return hasil;
}

function pas(t: Tulisan) {
  const kata = t.isi.trim().split(/\s+/).slice(0, 16);
  let hasil = { baris: [t.isi], ukuran: 0 };
  for (let n = 1; n <= Math.min(4, kata.length); n++) {
    const baris = bagi(kata, n);
    const ukuran = Math.min(t.maks, t.w / Math.max(...baris.map(lebar)), t.h / (n * 1.15));
    if (ukuran > hasil.ukuran + 0.5) hasil = { baris, ukuran };
  }
  return hasil;
}

function Teks({ t }: { t: Tulisan }) {
  const { baris, ukuran } = pas(t);
  return (
    <text textAnchor="middle" fontSize={ukuran} fill={t.warna} stroke={t.tepi} strokeWidth={t.tepi ? (t.tebal ?? 6) : undefined} strokeLinejoin="round" paintOrder="stroke" textRendering="geometricPrecision" style={{ fontFamily: t.font }}>
      {baris.map((b, i) => <tspan key={i} x={t.x} y={t.y + (i - (baris.length - 1) / 2) * ukuran * 1.15 + ukuran * 0.34}>{b}</tspan>)}
    </text>
  );
}

const UKURAN: Record<JenisDesain, [number, number]> = { hangtag: [1400, 774], stiker: [800, 1186], sertifikat: [900, 1115], "stiker-dus": [1600, 519] };

function tulisan(jenis: JenisDesain, a: DataAqiqah, tanggalAcara: string): Tulisan[] {
  const L = a.jenisKelamin === "L";
  const serif = fSerif.style.fontFamily, hias = fHias.style.fontFamily, tebal = fTebal.style.fontFamily;
  const nama = a.namaAnak.trim(), ortu = ortuCetak(a);
  const ke = teksAnakKe(a.jenisKelamin, a.anakKe).replace(" ke-", " Ke-");
  const lahir = tanggalPanjang(a.tanggalLahir), tgl = lahir.split(", ")[1], jam = "Jam " + a.jamLahir.replace(":", ".");
  const kurung = ke ? `(${ke})` : "";
  if (jenis === "hangtag") {
    const n = L ? { warna: "#5B3020", tepi: "#ffffff", tebal: 9 } : { warna: "#F28CA2", tepi: "#3B2226", tebal: 7 };
    const k = L ? { warna: "#F3E4D3", tepi: "#5B3427", tebal: 7 } : { warna: "#F28CA2", tepi: "#2E2023", tebal: 8 };
    const w = L ? "#6B4334" : "#DB6C83";
    return [
      { isi: nama, x: 348, y: L ? 368 : 382, w: L ? 290 : 265, h: L ? 230 : 135, maks: L ? 66 : 46, font: serif, ...n },
      { isi: kurung, x: 348, y: L ? 528 : 475, w: 220, h: 40, maks: L ? 32 : 26, font: hias, ...k },
      { isi: tgl, x: 348, y: L ? 583 : 527, w: 215, h: 40, maks: 30, font: hias, warna: w },
      { isi: jam, x: 348, y: L ? 616 : 560, w: 160, h: 40, maks: 30, font: hias, warna: w },
      { isi: ortu, x: 1052, y: L ? 555 : 510, w: L ? 335 : 360, h: L ? 78 : 76, maks: 36, font: serif, ...n },
    ];
  }
  if (jenis === "stiker") {
    const w = L ? "#B8673B" : "#C76A8A", tepi = "#ffffff";
    return [
      { isi: nama, x: 400, y: 438, w: 680, h: 80, maks: 58, font: tebal, warna: w, tepi, tebal: 7 },
      { isi: kurung, x: 400, y: 504, w: 300, h: 40, maks: 32, font: tebal, warna: w, tepi },
      { isi: L ? `${tgl}, ${jam}` : `Lahir: ${lahir} | ${jam}`, x: 400, y: L ? 560 : 556, w: 560, h: 40, maks: 25, font: tebal, warna: L ? "#6E6E70" : w, tepi, tebal: 5 },
      { isi: ortu, x: 400, y: L ? 858 : 874, w: 440, h: 62, maks: 42, font: tebal, warna: w, tepi },
    ];
  }
  if (jenis === "sertifikat") {
    const w = "#2B2A29";
    return [
      { isi: `Alhamdulillah pada hari ini, ${tanggalPanjang(tanggalAcara).split(", ")[1]} telah terlaksana sunnah aqiqah`, x: 450, y: 350, w: 690, h: 22, maks: 18, font: tebal, warna: w },
      { isi: `${L ? "putra" : "putri"} dari ${ortu} yang bernama:`, x: 450, y: 375, w: 690, h: 22, maks: 18, font: tebal, warna: w },
      { isi: nama, x: 450, y: 478, w: 690, h: 84, maks: 60, font: serif, warna: w },
      { isi: `Lahir: ${tgl}, ${jam}`, x: 450, y: 561, w: 600, h: 40, maks: 21, font: tebal, warna: w },
    ];
  }
  const w = L ? "#5A3A31" : "#6B3A3F", tepi = "#ffffff";
  return [
    { isi: nama, x: 744, y: L ? 361 : 371, w: 500, h: 62, maks: 40, font: serif, warna: L ? "#46304A" : "#8E4A66", tepi, tebal: 8 },
    { isi: kurung, x: 744, y: L ? 410 : 428, w: 220, h: 40, maks: 24, font: hias, warna: w, tepi, tebal: 5 },
    { isi: tgl, x: 744, y: L ? 449 : 459, w: 260, h: 40, maks: L ? 28 : 26, font: hias, warna: w, tepi, tebal: 5 },
    { isi: jam, x: 744, y: L ? 484 : 490, w: 200, h: 40, maks: L ? 28 : 26, font: hias, warna: w, tepi, tebal: 5 },
  ];
}

type Data = { anak: DataAqiqah; tanggalAcara: string };

/** sisi (khusus hangtag): 0 = depan, 1 = belakang */
function Gambar({ jenis, sisi, anak, tanggalAcara, judul }: Data & { jenis: JenisDesain; sisi?: 0 | 1; judul: string }) {
  const [w, h] = UKURAN[jenis];
  const kotak = sisi === undefined ? `0 0 ${w} ${h}` : sisi === 0 ? "60 20 578 730" : "764 20 578 730";
  return (
    <svg viewBox={kotak} role="img" aria-label={judul} className="block w-full h-auto">
      <image href={fotoDesain(jenis, anak.jenisKelamin).replace(".webp", "-kosong.webp")} width={w} height={h} preserveAspectRatio="none" />
      {jenis === "sertifikat" && <path d={anak.jenisKelamin === "L" ? "M100 524H803" : "M112 520H788"} stroke="#CBA662" strokeWidth={2} />}
      {tulisan(jenis, anak, tanggalAcara).filter((t) => t.isi).map((t, i) => <Teks key={i} t={t} />)}
    </svg>
  );
}

type Kartu = { kunci: string; jenis: JenisDesain; sisi?: 0 | 1; judul: string; ket: string; lebar?: boolean };
const KARTU: Kartu[] = [
  { kunci: "hangtag-depan", jenis: "hangtag", sisi: 0, judul: "Hangtag depan", ket: "Digantung di setiap kotak" },
  { kunci: "hangtag-belakang", jenis: "hangtag", sisi: 1, judul: "Hangtag belakang", ket: "Doa & nama orang tua" },
  { kunci: "stiker", jenis: "stiker", judul: "Stiker tutup", ket: "Ditempel di tutup setiap kotak" },
  { kunci: "sertifikat", jenis: "sertifikat", judul: "Sertifikat aqiqah", ket: "Atas nama ananda" },
  { kunci: "stiker-dus", jenis: "stiker-dus", judul: "Stiker dus", ket: "Ditempel di dus pesanan", lebar: true },
];

/** Kartu-kartu pratinjau; hanya desain yang memang didapat dari paket yang dipilih. Ketuk untuk memperbesar. */
export default function PratinjauDesain({ hangtag, stiker, ...data }: Data & { hangtag: boolean; stiker: boolean }) {
  const [buka, setBuka] = useState<Kartu | null>(null);
  const daftar = KARTU.filter((k) => (k.jenis !== "hangtag" || hangtag) && (k.jenis !== "stiker" || stiker));
  // Kartu kecil terakhir yang tidak punya pasangan (jumlah kartu kecil ganjil) dibuat selebar baris
  const kecil = daftar.filter((k) => !k.lebar);
  const sendiri = (k: Kartu) => kecil.length % 2 === 1 && k === kecil[kecil.length - 1];
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {daftar.map((k) => (
          <button key={k.kunci} type="button" data-desain={k.kunci} onClick={() => setBuka(k)} aria-label={`Perbesar ${k.judul}`} className={`flex flex-col rounded-2xl border border-[#EADFCB] bg-white overflow-hidden text-left ${k.lebar || sendiri(k) ? "col-span-2" : ""}`}>
            <span className={`w-full flex-1 flex items-center bg-[#FAF6EE] ${k.lebar ? "" : "p-2"}`}><span className={`block w-full ${sendiri(k) ? "max-w-[300px] mx-auto" : ""}`}><Gambar {...data} jenis={k.jenis} sisi={k.sisi} judul={k.judul} /></span></span>
            <span className="block px-3 py-2.5 border-t border-[#F1E7D6]">
              <span className="block text-sm font-bold text-[#3D2810]">{k.judul}</span>
              <span className="block text-xs text-[#8B7355]">{k.ket}</span>
            </span>
          </button>
        ))}
      </div>
      {buka && (
        <div className="fixed inset-0 z-[60] bg-black/80 flex flex-col items-center justify-center p-4" onClick={() => setBuka(null)}>
          <div role="dialog" aria-modal="true" aria-label={buka.judul} className="w-full max-w-3xl max-h-full flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white pb-3">
              <p className="font-bold">{buka.judul}</p>
              <button type="button" autoFocus onClick={() => setBuka(null)} aria-label="Tutup" className="w-10 h-10 rounded-full bg-white/15">✕</button>
            </div>
            <div className="overflow-auto rounded-xl bg-white">
              <div className={buka.lebar ? "min-w-[720px]" : "mx-auto max-w-[560px]"}><Gambar {...data} jenis={buka.jenis} sisi={buka.sisi} judul={buka.judul} /></div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
