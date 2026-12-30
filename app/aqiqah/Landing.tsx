"use client";
/* eslint-disable @next/next/no-img-element -- gambar katalog di public sudah WebP berukuran pas (srcSet 600/1000 px) */
import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import FloatingWA from "../FloatingWA";
import { siapkanDataPo, todayJakarta } from "../pre-order/dataPo";
import { hitungHariKetujuh, kambingSunnah, tanggalPanjang } from "./sunnah";
import type { JenisKelamin } from "./sunnah";
import { DESAIN, HARGA_MULAI, KATALOG, OUTLET_INFO, OUTLET_LABEL, PACK, PAKET, SLIDE_NASI, WA_CS, fotoDesain, fotoKatalog, outletValid, srcSetKatalog } from "./katalog";
import type { KendaliBuku } from "./KatalogFlipbook";

// Halaman Aqiqah per outlet (/aqiqah?outlet=solo|jogja), alurnya seperti reservasi: dari beranda pilih Aqiqah → pilih outlet →
// halaman ini (katalog Aqiqah 2026, desain hangtag/stiker, panduan sunnah & hitung hari ke-7). Tanpa ?outlet tampil pilihan
// outlet dulu. "Pesan Aqiqah" langsung membuka form outlet itu (/aqiqah/pesan?outlet=…); WA bantuan ke nomor PO outlet.

const KatalogFlipbook = dynamic(() => import("./KatalogFlipbook"), { ssr: false });

const rp = (n: number) => "Rp " + n.toLocaleString("id-ID");
const jt = (n: number) => (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " jt";
const POLA = "url(\"data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M40 10L50 25H30L40 10ZM40 70L30 55H50L40 70ZM10 40L25 30V50L10 40ZM70 40L55 50V30L70 40Z' fill='%23C8973E'/%3E%3Ccircle cx='40' cy='40' r='8' fill='none' stroke='%23C8973E' stroke-width='1'/%3E%3C/svg%3E\")";
const pola = { backgroundImage: POLA, backgroundSize: "80px 80px" };
// Sama dengan pembuka halaman awal: 3 gradasi gelap bergantian + efek zoom pelan
const GRADASI = ["from-[#2a1a0e] via-[#3a2415] to-[#1a0f07]", "from-[#3a2a12] via-[#4a3018] to-[#241608]", "from-[#241a10] via-[#3a2818] to-[#150c05]"];

type Lihat = { src: string; srcSet?: string; judul: string; paket?: boolean };
type Penampil = { daftar: Lihat[]; ke: number } | null;
const geserDaftar = (d: number) => (l: Penampil): Penampil => (l ? { ...l, ke: (l.ke + d + l.daftar.length) % l.daftar.length } : l);
const halamanLihat = KATALOG.map(([f, judul]): Lihat => ({ src: fotoKatalog(f), srcSet: srcSetKatalog(f), judul, paket: f.startsWith("paket-") }));

const P = Object.fromEntries(PAKET.map((p) => [p.id, p]));
const KOLOM = [["Regular", "Lokal / Basmati"], ["Zen", "Beras Lokal"], ["Mumtaz", "Beras Lokal"], ["Laziz", "Beras Basmati"], ["Exclusive", "Beras Basmati"]];
type Sel = string | string[];
const hargaBaris = (i: number): Sel[] => [
  [`Lokal ${jt(P["reguler-lokal"].harga[i])}`, `Basmati ${jt(P["reguler-basmati"].harga[i])}`],
  jt(P.zen.harga[i]), jt(P.mumtaz.harga[i]), jt(P.laziz.harga[i]), jt(P.exclusive.harga[i]),
];
// Regular Lokal & Basmati isinya sama, jadi digabung satu kolom
const BARIS: [string, Sel[]][] = [
  ["Jenis beras", ["Lokal / Basmati", "Lokal", "Lokal", "Basmati", "Basmati"]],
  ["Pilihan nasi", [["Lokal: Kabuli, Kabsah", "Basmati: Mandhi, Kabuli, Kabsah"], "Kabuli, Kabsah", "Kabuli, Kabsah (tumpeng mini)", "Mandhi, Kabuli, Kabsah", "Mandhi, Kabuli, Kabsah"]],
  ["Daging kambing", ["✓", "✓", "✓", "✓", "✓"]],
  ["Acar + Sambal + Garlic Mayo", ["✓", "✓", "Acar + Sambal", "✓", "✓"]],
  ["Emping / Kerupuk Udang", ["–", "✓", "✓", "–", "–"]],
  ["Krengsengan / sambal goreng (pilih salah satu)", ["✓", "✓", "✓", "✓", "✓"]],
  ["Nama bayi & doa aqiqah", ["Stiker", "Hangtag", "Hangtag", "Hangtag", "Hangtag"]],
  ["Stiker dus nama bayi", ["✓", "✓", "✓", "✓", "✓"]],
  ["Air mineral + buah", ["+Rp 10rb", "–", "–", "–", "✓ 330 ml + apel Fuji"]],
  ["Goodie bag + hangtag", ["+Rp 10rb", "–", "–", "–", "–"]],
  ["Kemasan", ["Thinwall", "Exclusive", "Exclusive", "Exclusive", "Exclusive + nampan personal"]],
  ["Alat makan", ["✓", "✓", "✓", "✓", "✓"]],
  ["Harga 50 pack", hargaBaris(0)],
  ["Harga 60 pack", hargaBaris(1)],
  ["Harga 70 pack", hargaBaris(2)],
];

const LANGKAH = [
  ["Isi data anak", "Nama, tanggal & jam lahir, jenis kelamin, nama ayah & ibu. Hari ke-7 dihitung otomatis."],
  ["Pilih jadwal", "Ambil di outlet atau diantar (jam antar pukul 10.00–15.00). Pesan paling lambat H-3."],
  ["Pilih paket", "Pilih paket, jumlah pack & jenis nasi. Sistem mengingatkan jumlah kambing sesuai sunnah."],
  ["Bayar DP / lunas", "DP minimal 50% atau langsung lunas lewat transfer, lalu unggah foto bukti transfer."],
  ["Konfirmasi admin", "Admin mengecek pembayaran dan mengabari lewat WhatsApp. Status pesanan bisa dicek kapan saja."],
];

const judulBagian = (kecil: string, besar: string, gelap = false) => (
  <>
    <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">{kecil}</p>
    <h2 className={`font-serif text-3xl sm:text-4xl font-bold mt-2 ${gelap ? "text-[#F3E3C3]" : "text-[#5C3D1A]"}`}>{besar}</h2>
  </>
);

/** Tautan ke bagian lain halaman ini dengan gulir halus */
function gulirKe(e: MouseEvent, id: string) {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function HalamanAqiqah() {
  const outlet = outletValid(useSearchParams().get("outlet"));
  return outlet ? <Landing key={outlet} outlet={outlet} /> : <PilihOutletAqiqah />;
}

/** Tanpa outlet (link langsung /aqiqah): pilih outlet dulu, tampilannya sama dengan pilihan outlet di beranda */
function PilihOutletAqiqah() {
  const router = useRouter();
  const [gradasiKe, setGradasiKe] = useState(0);
  useEffect(() => {
    router.prefetch("/aqiqah?outlet=solo");
    router.prefetch("/aqiqah?outlet=jogja");
  }, [router]);
  useEffect(() => {
    const t = setTimeout(() => setGradasiKe((k) => (k + 1) % GRADASI.length), 4000);
    return () => clearTimeout(t);
  }, [gradasiKe]);
  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative overflow-hidden bg-[#1a0f07]">
      {GRADASI.map((g, i) => (
        <div key={g} className={`absolute inset-0 bg-gradient-to-br ${g} transition-opacity duration-[2000ms] will-change-transform`}
          style={{ opacity: i === gradasiKe ? 1 : 0, animation: i === gradasiKe ? "kenburns 8s ease-out forwards" : "none" }} />
      ))}
      <div className="absolute inset-0 opacity-[0.22]" style={pola} />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1a0f07]/75 via-[#1a0f07]/10 to-[#1a0f07]/25" />
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#C8973E] to-transparent" />
      <div className="relative text-center max-w-md w-full z-10">
        <Image src="/logo.PNG" alt="Yassalam" width={110} height={110} priority style={{ height: "auto" }} className="mx-auto drop-shadow-2xl animate-fadeInUp" />
        <p className="text-[#C8973E]/40 mt-6 text-sm tracking-[0.5em] animate-fadeInUp" style={{ animationDelay: "0.1s" }}>━━━ ✦ ━━━</p>
        <h1 className="italic text-[#C8973E] mt-5 text-3xl font-serif animate-fadeInUp" style={{ animationDelay: "0.2s" }}>Aqiqah Yassalam</h1>
        <p className="text-gray-400 mt-4 text-sm leading-relaxed animate-fadeInUp">Pilih outlet untuk Aqiqah Anda</p>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 animate-fadeInUp">
          {(["solo", "jogja"] as const).map((o) => (
            <button key={o} onClick={() => router.push(`/aqiqah?outlet=${o}`)} className="py-5 px-2 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold text-sm sm:text-base transition-all active:scale-[0.98] shadow-xl shadow-[#C8973E]/20 tracking-wide">{OUTLET_LABEL[o]}</button>
          ))}
          {/* Outlet baru: tampil sebagai "segera hadir", belum bisa dipilih (sama dengan beranda) */}
          {["Semarang", "Surabaya"].map((kota) => (
            <button key={kota} type="button" disabled aria-disabled="true" className="py-3 px-2 rounded-xl border-2 border-dashed border-[#C8973E]/35 bg-[#C8973E]/5 text-[#C8973E]/55 font-bold text-sm sm:text-base tracking-wide cursor-not-allowed flex flex-col items-center justify-center gap-0.5">
              {kota}
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8973E]/45">Segera hadir</span>
            </button>
          ))}
        </div>
        <Link href="/" className="inline-block mt-5 text-sm text-[#C8973E]/60 hover:text-[#C8973E] transition-colors">← Kembali</Link>
      </div>
    </div>
  );
}

function Landing({ outlet }: { outlet: "solo" | "jogja" }) {
  const router = useRouter();
  const [gradasiKe, setGradasiKe] = useState(0);
  const [lihat, setLihat] = useState<Penampil>(null);
  const [jkDesain, setJkDesain] = useState<JenisKelamin>("L");
  const [nasiKe, setNasiKe] = useState(0);
  const [halBuku, setHalBuku] = useState(0);
  const kendaliBuku = useRef<KendaliBuku | null>(null);
  const baruDigeser = useRef(false);
  const xSentuh = useRef<number | null>(null);

  // Hitung hari ke-7
  const [hTgl, setHTgl] = useState("");
  const [hJam, setHJam] = useState("");
  const [hJk, setHJk] = useState<JenisKelamin | "">("");

  useEffect(() => {
    router.prefetch(`/aqiqah/pesan?outlet=${outlet}`);
    // Paket & aturan outlet ini disiapkan di belakang layar, supaya form langsung tampil saat "Pesan Aqiqah" ditekan
    const t = setTimeout(() => { void siapkanDataPo(outlet); }, 1500);
    return () => clearTimeout(t);
  }, [router, outlet]);
  useEffect(() => {
    const t = setTimeout(() => setGradasiKe((k) => (k + 1) % GRADASI.length), 4000);
    return () => clearTimeout(t);
  }, [gradasiKe]);
  // Slideshow foto hidangan: ganti tiap 4 detik; digeser/diklik → hitungan 4 detik mulai lagi
  useEffect(() => {
    const t = setTimeout(() => setNasiKe((k) => (k + 1) % SLIDE_NASI.length), 4000);
    return () => clearTimeout(t);
  }, [nasiKe]);
  const geserNasi = (d: number) => setNasiKe((k) => (k + d + SLIDE_NASI.length) % SLIDE_NASI.length);

  const geserLihat = (d: number) => setLihat(geserDaftar(d));
  // Penampil gambar besar: panah keyboard & Esc
  const penampilTerbuka = !!lihat;
  useEffect(() => {
    if (!penampilTerbuka) return;
    const tombol = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setLihat(geserDaftar(1));
      if (e.key === "ArrowLeft") setLihat(geserDaftar(-1));
      if (e.key === "Escape") setLihat(null);
    };
    document.addEventListener("keydown", tombol);
    return () => document.removeEventListener("keydown", tombol);
  }, [penampilTerbuka]);
  const bukaKatalog = (f: string) => setLihat({ daftar: halamanLihat, ke: Math.max(0, KATALOG.findIndex(([x]) => x === f)) });
  const bukaDesain = (kunci: string) => {
    const label = jkDesain === "L" ? "Laki-laki" : "Perempuan";
    setLihat({ daftar: DESAIN.map((d) => ({ src: fotoDesain(d.berkas, jkDesain), judul: `${d.judul} · ${label}` })), ke: Math.max(0, DESAIN.findIndex((d) => d.kunci === kunci)) });
  };
  // Halaman kiri bentangan yang terbuka (sampul → halaman 1 katalog)
  const halKiri = Math.floor(halBuku / 2) * 2;
  const labelBuku = halKiri === 0 ? `Sampul · hal. 1 dari ${KATALOG.length}` : `hal. ${halKiri}–${Math.min(halKiri + 1, KATALOG.length)} dari ${KATALOG.length}`;

  function bukaPesan(tambahan?: string) {
    void siapkanDataPo(outlet);
    setLihat(null);
    router.push(`/aqiqah/pesan?outlet=${outlet}${tambahan ?? ""}`);
  }
  const linkWa = (pesan: string) => `https://wa.me/${WA_CS[outlet]}?text=${encodeURIComponent(pesan)}`;

  // Hitung hari ke-7: waktu Maghrib kota outlet ini (sama dengan form)
  const hitung = hTgl && hJam ? hitungHariKetujuh(hTgl, hJam, outlet) : null;
  const hariIni = hTgl ? todayJakarta() : "";
  const belumLahir = !!hTgl && hTgl > hariIni;
  function lanjutDenganData() {
    const q = new URLSearchParams();
    if (hTgl && !belumLahir) q.set("lahir", hTgl);
    if (hJam && !belumLahir) q.set("jam", hJam);
    if (hJk) q.set("jk", hJk);
    const s = q.toString();
    bukaPesan(s ? `&${s}` : undefined);
  }

  const tombolEmas = "bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold";
  const kartuPutih = "bg-white rounded-3xl border border-[#EADFCB] shadow-lg shadow-[#C8973E]/5";
  const termasuk = (isi: ReactNode) => (
    <div className="rounded-2xl bg-[#FDF6EC] border border-[#F1E7D6] px-4 py-3 text-sm">
      <p className="text-[#8B7355]">Termasuk di paket</p>
      {isi}
    </div>
  );
  const latarDesain = jkDesain === "L" ? "bg-[#EAF4FB]" : "bg-[#FCEEF1]";
  const sedangLihat = lihat ? lihat.daftar[lihat.ke] : null;

  return (
    <div className="min-h-screen bg-[#FDF6EC] text-[#3D2810]">
      {/* ===== PEMBUKA (sama dengan halaman awal) ===== */}
      <section className="relative h-[90vh] min-h-[560px] bg-[#1a0f07] flex items-center justify-center overflow-hidden">
        {GRADASI.map((g, i) => (
          <div key={g} className={`absolute inset-0 bg-gradient-to-br ${g} transition-opacity duration-[2000ms] will-change-transform`}
            style={{ opacity: i === gradasiKe ? 1 : 0, animation: i === gradasiKe ? "kenburns 8s ease-out forwards" : "none" }} />
        ))}
        <div className="absolute inset-0 opacity-[0.22]" style={pola} />
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#C8973E] to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a0f07]/45 via-transparent to-[#1a0f07]/10" />
        <Link href="/" className="absolute top-4 left-4 sm:top-6 sm:left-6 z-20 flex items-center gap-2 text-sm font-bold text-[#C8973E] bg-[#1a0f07] border border-[#C8973E]/50 rounded-full px-5 py-3 sm:px-4 sm:py-2 shadow-lg">
          <span aria-hidden>←</span> <span>Beranda</span>
        </Link>
        <div className="relative text-center px-6 max-w-2xl z-10">
          <Image src="/logo.PNG" alt="Yassalam" width={150} height={150} priority style={{ height: "auto" }} className="mx-auto drop-shadow-2xl animate-fadeInUp" />
          <p className="text-[#C8973E]/40 mt-5 text-sm tracking-[0.5em]">━━━ ✦ ━━━</p>
          <h1 className="italic text-[#C8973E] mt-5 text-3xl font-serif">Aqiqah Yassalam</h1>
          <p className="text-[#E9C77E]/90 mt-2 text-sm tracking-wide">Rayakan Aqiqah Istimewa Ala Resto Timur Tengah</p>
          <p className="text-gray-400 mt-4 max-w-md mx-auto text-sm leading-relaxed">Layanan catering aqiqah siap saji dengan hidangan khas timur tengah yang diolah dengan bumbu rempah pilihan serta pemilihan daging kambing kualitas terbaik dari peternakan sendiri.</p>
          <div className="mt-9 grid grid-cols-3 gap-2.5 sm:gap-3 max-w-lg mx-auto">
            <button onClick={() => bukaPesan()} className={`${tombolEmas} px-2 sm:px-4 py-4 rounded-xl text-sm sm:text-base shadow-xl shadow-[#C8973E]/20 whitespace-nowrap active:scale-[0.98] transition`}>Pesan Aqiqah</button>
            <a href="#paket" onClick={(e) => gulirKe(e, "paket")} className="px-2 sm:px-4 py-4 rounded-xl border-2 border-[#C8973E]/40 text-[#C8973E] font-semibold text-sm sm:text-base whitespace-nowrap">Lihat Paket</a>
            <a href="#hitung" onClick={(e) => gulirKe(e, "hitung")} className="px-2 sm:px-4 py-4 rounded-xl border-2 border-[#C8973E]/40 text-[#C8973E] font-semibold text-sm sm:text-base whitespace-nowrap">Hari ke-7</a>
          </div>
          <p className="mt-5 text-xs text-white/45">Yassalam {OUTLET_LABEL[outlet]} · Paket mulai <b className="text-[#E9C77E]">{rp(HARGA_MULAI)}</b> · pesan paling lambat H-3</p>
        </div>
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 animate-bounce z-10" aria-hidden>
          <div className="w-6 h-10 border-2 border-[#C8973E]/30 rounded-full flex justify-center pt-2"><div className="w-1.5 h-3 bg-[#C8973E]/50 rounded-full" /></div>
        </div>
      </section>

      {/* ===== HADITS (sampul katalog) ===== */}
      <section className="relative bg-[#1a0f07] border-t border-[#C8973E]/20 px-6 py-12 text-center">
        <p className="max-w-2xl mx-auto font-serif italic text-[#F3E3C3] text-lg sm:text-xl leading-relaxed">“Semua anak tergadaikan dengan aqiqahnya yang disembelihkan pada hari ketujuh, dicukur rambutnya, dan diberikan nama.”</p>
        <p className="mt-3 text-xs text-[#C8973E] tracking-wide">HR Ahmad 20722, At-Turmudzi 1605 dan dinilai shahih oleh Al-Albani</p>
      </section>

      {/* ===== KEUNGGULAN (katalog hal. 2–3) ===== */}
      <section className="py-16 sm:py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            {judulBagian("Aqiqah Yassalam", "Amanah, Sesuai Syari’at, Berkualitas")}
            <p className="text-[#C8973E]/50 mt-2">━━ ✦ ━━</p>
          </div>
          <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
            {[
              ["🤝", "Amanah", "Dalam memilih dan mengolah hewan aqiqah serta mendistribusikan paket aqiqah dengan tepat."],
              ["☪️", "Sesuai Syari’at", "Mulai dari pemilihan hewan, penyembelihan hingga pengolahan terjamin memenuhi syarat sahnya aqiqah."],
              ["⭐", "Berkualitas", "Terjamin pemilihan hewan aqiqah yang sehat dari peternakan pribadi, masakan lezat diolah dengan bumbu rempah khas Yassalam, daging empuk tidak bau prengus serta desain kemasan istimewa."],
            ].map(([ikon, judul, isi]) => (
              <div key={judul} className="bg-white rounded-3xl p-6 border border-[#C8973E]/15 shadow-lg shadow-[#C8973E]/5">
                <div className="w-12 h-12 rounded-2xl bg-[#FBF0DA] flex items-center justify-center text-2xl" aria-hidden>{ikon}</div>
                <h3 className="font-serif text-xl font-bold text-[#5C3D1A] mt-4">{judul}</h3>
                <p className="text-sm text-[#8B7355] mt-2 leading-relaxed">{isi}</p>
              </div>
            ))}
          </div>
          <ul className="mt-6 bg-white rounded-3xl p-6 sm:p-8 border border-[#C8973E]/15 grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm text-[#5C3D1A]">
            {[
              "Pemotongan sesuai syariat Islam dengan juru sembelih halal profesional",
              "Hewan aqiqah dari peternakan sendiri, terpantau perawatan kesehatan dan pemberian pakan ternak, terjamin sesuai syarat sah aqiqah",
              "Proses memasak amanah dan higienis",
              "Seluruh paket aqiqah menggunakan kambing betina",
              "Bagian kepala dan jeroan diolah sesuai menu yang dipilih (krengsengan atau sambal goreng) & dikemas terpisah",
              "Pengiriman tepat waktu sampai depan rumah",
              "Dokumentasi pemotongan",
              "Desain dan kemasan yang eksklusif",
            ].map((x) => (
              <li key={x} className="flex gap-3"><span className="text-[#1F6B40] font-bold">✓</span>{x}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* ===== PERJALANAN SEJAK 2017 ===== */}
      <section className="relative bg-[#1a0f07] px-4 py-16 sm:py-20 overflow-hidden">
        <div className="absolute inset-0 opacity-[0.07]" style={pola} />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#C8973E]/50 to-transparent" />
        <div className="relative max-w-5xl mx-auto">
          <div className="grid md:grid-cols-[auto_1fr] gap-6 md:gap-12 items-center text-center md:text-left">
            <div>
              <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">Sejak</p>
              <p className="font-serif text-7xl sm:text-8xl font-bold text-[#C8973E] leading-none mt-2">2017</p>
              <p className="text-white/45 text-xs tracking-[0.3em] uppercase mt-3">hingga sekarang</p>
            </div>
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#F3E3C3] leading-snug">Menemani Momen Aqiqah Keluarga Sejak 2017</h2>
              <p className="text-white/70 mt-4 leading-relaxed text-[15px]">Sejak 2017, Aqiqah Yassalam menjadi bagian dari rasa syukur keluarga atas kelahiran buah hatinya. Hampir satu dekade berjalan, kami memegang satu keyakinan yang sama: aqiqah bukan sekadar hidangan, melainkan amanah. Mulai dari memilih hewan yang memenuhi syarat, menyembelih sesuai syariat, hingga mengolahnya menjadi sajian yang layak dibagikan kepada keluarga, tetangga, dan sahabat.</p>
            </div>
          </div>
          <div className="relative mt-12">
          <div aria-hidden className="hidden sm:block absolute top-[22px] left-[16%] right-[16%] h-px bg-gradient-to-r from-[#C8973E]/60 via-[#C8973E]/30 to-[#C8973E]/60" />
          <ol className="grid sm:grid-cols-3 gap-4 sm:gap-6">
            {[
              ["2017", "Awal perjalanan", "Yassalam mulai melayani aqiqah, membawa cita rasa nasi khas Timur Tengah ke perayaan syukuran keluarga."],
              ["Tahun demi tahun", "Amanah yang dijaga", "Hewan sehat dari peternakan sendiri, penyembelihan oleh juru sembelih halal profesional, dan masakan yang diolah dengan amanah dan higienis."],
              ["Sekarang", "Makin mudah dipesan", "Hadir di Solo dan Yogyakarta dengan 6 pilihan paket di Katalog Aqiqah 2026, dan kini bisa dipesan langsung secara online."],
            ].map(([tahun, judul, isi]) => (
              <li key={judul} className="relative text-center">
                <span className="relative inline-flex items-center justify-center h-11 px-5 rounded-full bg-[#C8973E] text-white font-bold text-sm shadow-lg shadow-black/30">{tahun}</span>
                <div className="mt-4 rounded-2xl bg-white/5 border border-[#C8973E]/25 p-5 text-left sm:text-center h-[calc(100%-3.75rem)]">
                  <p className="font-serif text-xl text-[#E9C77E]">{judul}</p>
                  <p className="text-sm text-white/70 mt-1.5 leading-relaxed">{isi}</p>
                </div>
              </li>
            ))}
          </ol>
          </div>
        </div>
      </section>

      {/* ===== PILIHAN PAKET (poster katalog utuh) ===== */}
      <section id="paket" className="py-16 sm:py-20 px-4 bg-white/60 border-y border-[#EADFCB] scroll-mt-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8">
            {judulBagian("Paket Aqiqah", "Pilih Paket Terbaik")}
            <p className="text-[#C8973E]/50 mt-2">━━ ✦ ━━</p>
          </div>
          <div className="max-w-3xl mx-auto mb-8 rounded-2xl bg-[#FBF0DA] border border-[#E9C77E] px-5 py-4 text-sm text-[#7A4A0A] flex flex-wrap gap-x-6 gap-y-1 justify-center text-center">
            <span><b>1 paket = 1 ekor kambing</b></span>
            <span>Sunnah anak laki-laki: <b>2 ekor</b></span>
            <span>Anak perempuan: <b>1 ekor</b></span>
            <span>Pilihan isi: <b>50 / 60 / 70 pack</b></span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {PAKET.map((p) => (
              <div key={p.id} className={`${kartuPutih} overflow-hidden flex flex-col`}>
                <button onClick={() => bukaKatalog(`paket-${p.id}`)} className="relative block bg-[#F6EBD8]" aria-label={`Perbesar poster ${p.nama} ${p.beras}`}>
                  <img src={fotoKatalog(`paket-${p.id}`)} srcSet={srcSetKatalog(`paket-${p.id}`)} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" alt={`${p.nama} ${p.beras}`} width={1000} height={1414} loading="lazy" decoding="async" className="w-full aspect-[1000/1414] object-contain" />
                  <span className="absolute bottom-3 right-3 text-xs font-bold bg-white/95 text-[#5C3D1A] rounded-full px-3 py-1.5 shadow">Perbesar ⤢</span>
                </button>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex flex-wrap gap-1.5">
                    <span className={`text-[11px] font-bold rounded-full px-2.5 py-1 ${p.beras === "Beras Basmati" ? "bg-[#5C3D1A] text-[#E9C77E]" : "bg-[#E6F1EA] text-[#1F6B40]"}`}>{p.beras}</span>
                    {p.badge && <span className="text-[11px] font-bold rounded-full px-2.5 py-1 bg-[#C8973E] text-white">{p.badge}</span>}
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#3D2810] mt-2">{p.nama}</h3>
                  <p className="text-[#A67B2E] font-bold mt-1">mulai {rp(p.harga[0])}</p>
                  <div className="grid grid-cols-3 gap-1.5 mt-3 text-center">
                    {p.harga.map((h, i) => (
                      <div key={i} className="rounded-xl bg-[#FDF6EC] border border-[#F1E7D6] py-2">
                        <p className="text-[11px] text-[#8B7355]">{PACK[i]} pack</p>
                        <p className="text-sm font-bold text-[#5C3D1A]">{jt(h)}</p>
                      </div>
                    ))}
                  </div>
                  <ul className="mt-4 space-y-1.5 text-sm text-[#5C3D1A] flex-1">
                    {p.isi.map((x) => (
                      <li key={x} className="flex gap-2">
                        <span className="text-[#C8973E]">•</span>
                        <span>{x}{/hangtag|stiker/i.test(x) && <> <a href="#hangtag" onClick={(e) => gulirKe(e, "hangtag")} className="text-[#A67B2E] underline text-xs whitespace-nowrap">lihat desain</a></>}</span>
                      </li>
                    ))}
                  </ul>
                  {p.catatan && <p className="mt-3 text-xs text-[#8B7355] bg-[#FDF6EC] rounded-xl px-3 py-2">{p.catatan}</p>}
                  <button onClick={() => bukaPesan()} className={`${tombolEmas} mt-5 h-12 rounded-xl`}>Pilih paket ini</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== BANDINGKAN PAKET ===== */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">Perbandingan</p>
            <h2 className="font-serif text-3xl font-bold text-[#5C3D1A] mt-2">Apa Saja Isinya?</h2>
            <p className="text-xs text-[#8B7355] mt-2 sm:hidden">Geser tabel ke samping →</p>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-[#EADFCB] bg-white">
            <table className="min-w-[760px] w-full text-sm">
              <thead>
                <tr className="bg-[#1a0f07] text-[#E9C77E]">
                  <th className="text-left p-3 font-semibold sticky left-0 bg-[#1a0f07]">Isi</th>
                  {KOLOM.map(([n, b]) => (
                    <th key={n} className="p-3 font-semibold text-center">{n}<br /><span className="text-[11px] font-normal text-white/60">{b}</span></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {BARIS.map(([k, v], i) => (
                  <tr key={k} className={i % 2 ? "bg-[#FDF9F2]" : "bg-white"}>
                    <td className={`p-3 font-semibold text-[#5C3D1A] sticky left-0 ${i % 2 ? "bg-[#FDF9F2]" : "bg-white"}`}>{k}</td>
                    {v.map((x, j) => {
                      const teks = Array.isArray(x) ? x.join(" ") : x;
                      return (
                        <td key={j} className={`p-3 text-center ${teks === "–" ? "text-[#C8B89A]" : teks.startsWith("✓") ? "text-[#1F6B40] font-semibold" : "text-[#5C3D1A]"}`}>
                          {Array.isArray(x) ? x.map((b, n) => <span key={n} className="block">{b}</span>) : x}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ===== HANGTAG, STIKER & SERTIFIKAT ===== */}
      <section id="hangtag" className="py-16 sm:py-20 px-4 bg-white/60 border-y border-[#EADFCB] scroll-mt-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8">
            {judulBagian("Nama Buah Hati di Setiap Kotak", "Hangtag, Stiker & Sertifikat")}
            <p className="text-[#C8973E]/50 mt-2">━━ ✦ ━━</p>
            <p className="text-[#8B7355] mt-3 max-w-2xl mx-auto leading-relaxed">Nama buah hati dan doa aqiqah dicetak khusus untuk setiap pesanan. Desainnya dibedakan: <b className="text-[#3B7BB5]">biru untuk anak laki-laki</b> dan <b className="text-[#C9546F]">merah muda untuk anak perempuan</b>, mengikuti jenis kelamin yang diisi saat memesan.</p>
          </div>

          <div className="flex justify-center mb-8 sticky top-2 z-20">
            <div className="inline-flex p-1.5 rounded-2xl bg-white border border-[#EADFCB] shadow-md gap-1.5" role="tablist" aria-label="Desain untuk">
              {([["L", "Laki-laki", "bg-[#8EC3EA]", "bg-[#3B7BB5]"], ["P", "Perempuan", "bg-[#F2A7B8]", "bg-[#C9546F]"]] as const).map(([k, t, titik, aktif]) => (
                <button key={k} role="tab" aria-selected={jkDesain === k} onClick={() => setJkDesain(k)}
                  className={`flex items-center gap-2 px-5 sm:px-8 py-3 rounded-xl font-bold transition ${jkDesain === k ? `${aktif} text-white` : "text-[#8B7355] hover:bg-[#FDF6EC]"}`}>
                  <span className={`w-3 h-3 rounded-full ${titik} ring-2 ring-white`} />{t}
                </button>
              ))}
            </div>
          </div>

          {/* Hangtag */}
          <div className={`${kartuPutih} overflow-hidden grid lg:grid-cols-5`}>
            <button onClick={() => bukaDesain("hangtag")} className={`${latarDesain} lg:col-span-3 p-4 sm:p-6 flex flex-col items-center justify-center transition-colors`} aria-label="Perbesar desain hangtag">
              <img key={jkDesain} src={fotoDesain("hangtag", jkDesain)} alt={`Hangtag anak ${jkDesain === "L" ? "laki-laki" : "perempuan"}, depan dan belakang`} width={1400} height={774} loading="lazy" decoding="async" className="w-full h-auto rounded-xl" />
              <span className="grid grid-cols-2 w-full mt-2 text-xs font-bold text-[#8B7355] uppercase tracking-widest"><span>Depan</span><span>Belakang</span></span>
            </button>
            <div className="lg:col-span-2 p-6 sm:p-7">
              <p className="text-xs font-bold text-[#C8973E] uppercase tracking-widest">Apa itu hangtag?</p>
              <h3 className="font-serif text-2xl font-bold text-[#3D2810] mt-1">Hangtag Nama Bayi & Doa Aqiqah</h3>
              <p className="text-sm text-[#8B7355] mt-2 leading-relaxed">Kartu kecil berbentuk pakaian bayi yang digantungkan di setiap kotak, cetak bolak-balik.</p>
              <ul className="mt-3 space-y-1.5 text-sm text-[#5C3D1A]">
                <li className="flex gap-2"><span className="text-[#C8973E]">•</span><span><b>Depan:</b> Tasyakuran Aqiqah, nama lengkap anak, anak ke-berapa, tanggal & jam lahir</span></li>
                <li className="flex gap-2"><span className="text-[#C8973E]">•</span><span><b>Belakang:</b> doa untuk ananda dan nama orang tua (&quot;Kami yang berbahagia&quot;)</span></li>
                <li className="flex gap-2"><span className="text-[#C8973E]">•</span><span><b>Bentuk:</b> {jkDesain === "L" ? "baju bayi (jumper) biru muda bergaris emas" : "gaun putih bermotif bunga dengan rok merah muda, di gantungan baju berpita"}</span></li>
              </ul>
              <div className="mt-4">
                {termasuk(<>
                  <p className="font-bold text-[#5C3D1A]">Zen · Mumtaz · Laziz · Exclusive</p>
                  <p className="text-xs text-[#8B7355] mt-1">Paket Regular: bisa ditambah Goodie Bag + Hangtag Rp 10.000</p>
                </>)}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mt-6">
            {/* Stiker thinwall */}
            <div className={`${kartuPutih} overflow-hidden flex flex-col`}>
              <button onClick={() => bukaDesain("stiker")} className={`${latarDesain} p-5 flex items-center justify-center h-80 sm:h-96 transition-colors`} aria-label="Perbesar desain stiker tutup thinwall">
                <img key={jkDesain} src={fotoDesain("stiker", jkDesain)} alt={`Stiker tutup thinwall anak ${jkDesain === "L" ? "laki-laki" : "perempuan"}`} width={800} height={1186} loading="lazy" decoding="async" className="h-full w-auto rounded-lg shadow-md" />
              </button>
              <div className="p-6 flex-1 flex flex-col">
                <h3 className="font-serif text-xl font-bold text-[#3D2810]">Stiker Tutup Thinwall</h3>
                <p className="text-sm text-[#8B7355] mt-2 leading-relaxed">Ditempel di tutup setiap kotak thinwall. Berisi basmalah, ucapan syukur atas kelahiran, nama lengkap & anak ke-berapa, tanggal & jam lahir, doa, nama orang tua, serta logo & alamat Yassalam.</p>
                <p className="text-sm text-[#5C3D1A] mt-2"><b>Desain:</b> {jkDesain === "L" ? "langit biru dengan bulan & balon udara bertulisan \"BOY\"" : "merah muda dengan pita \"Tasyakuran Aqiqah\" dan hiasan \"GIRL\""}</p>
                <div className="mt-auto pt-4 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-[#8B7355]">Termasuk di paket</span>
                  <span className="font-bold text-[#5C3D1A] bg-[#FDF6EC] border border-[#F1E7D6] rounded-full px-3 py-1">Regular (Lokal & Basmati)</span>
                  <button onClick={() => bukaKatalog("katalog-13")} className="text-[#A67B2E] underline text-xs ml-auto">Lihat contoh terpasang ›</button>
                </div>
              </div>
            </div>
            {/* Sertifikat */}
            <div className={`${kartuPutih} overflow-hidden flex flex-col`}>
              <button onClick={() => bukaDesain("sertifikat")} className={`${latarDesain} p-5 flex items-center justify-center h-80 sm:h-96 transition-colors`} aria-label="Perbesar desain sertifikat aqiqah">
                <img key={jkDesain} src={fotoDesain("sertifikat", jkDesain)} alt={`Sertifikat aqiqah anak ${jkDesain === "L" ? "laki-laki" : "perempuan"}`} width={900} height={1115} loading="lazy" decoding="async" className="h-full w-auto rounded-lg shadow-md" />
              </button>
              <div className="p-6 flex-1 flex flex-col">
                <h3 className="font-serif text-xl font-bold text-[#3D2810]">Sertifikat Aqiqah</h3>
                <p className="text-sm text-[#8B7355] mt-2 leading-relaxed">Bukti tertulis bahwa sunnah aqiqah ananda telah dilaksanakan: tanggal pelaksanaan aqiqah, nama orang tua, nama lengkap anak, tanggal & jam lahir, dan doa, lengkap dengan logo Yassalam.</p>
                <p className="text-sm text-[#5C3D1A] mt-2"><b>Desain:</b> {jkDesain === "L" ? "bingkai emas, latar biru muda bermotif balon & \"BOY\"" : "bingkai emas, latar merah muda bermotif \"GIRL\""}</p>
              </div>
            </div>
          </div>

          {/* Stiker dus */}
          <div className={`${kartuPutih} overflow-hidden mt-6`}>
            <button onClick={() => bukaDesain("dus")} className={`${latarDesain} w-full p-4 sm:p-6 block transition-colors`} aria-label="Perbesar desain stiker dus">
              <img key={jkDesain} src={fotoDesain("stiker-dus", jkDesain)} alt={`Stiker dus anak ${jkDesain === "L" ? "laki-laki" : "perempuan"}`} width={1600} height={519} loading="lazy" decoding="async" className="w-full h-auto rounded-lg shadow-md" />
            </button>
            <div className="p-6 grid md:grid-cols-3 gap-4 items-start">
              <div className="md:col-span-2">
                <h3 className="font-serif text-xl font-bold text-[#3D2810]">Stiker Dus</h3>
                <p className="text-sm text-[#8B7355] mt-2 leading-relaxed">Stiker panjang yang ditempel melingkar di dus. Bagian tengah: logo Yassalam, nama lengkap anak, anak ke-berapa, tanggal & jam lahir. Sisi kiri: hadits aqiqah (HR. Ibnu Majah). Sisi kanan: alamat & nomor WhatsApp Yassalam Solo dan Jogja.</p>
                <p className="text-sm text-[#5C3D1A] mt-2"><b>Desain:</b> {jkDesain === "L" ? "putih bermotif bayi, balon udara \"BOY\" & bulan, bingkai biru muda" : "merah muda bermotif bayi, hiasan \"GIRL\" & balok BABY, bingkai merah muda"}</p>
              </div>
              {termasuk(<p className="font-bold text-[#5C3D1A]">Semua paket</p>)}
            </div>
          </div>

          {/* Data yang dicetak */}
          <div className="mt-6 rounded-3xl bg-[#1a0f07] text-white p-6 sm:p-8 relative overflow-hidden">
            <div className="absolute inset-0 opacity-[0.06]" style={pola} />
            <div className="relative grid md:grid-cols-3 gap-6 items-center">
              <div>
                <p className="text-[#C8973E] text-xs tracking-[0.3em] uppercase font-semibold">Yang dicetak</p>
                <h3 className="font-serif text-2xl text-[#F3E3C3] mt-1">Cukup isi di form pemesanan</h3>
                <p className="text-sm text-white/60 mt-2">Data diambil dari form, Anda tidak perlu mengirim ulang lewat chat.</p>
              </div>
              <ul className="md:col-span-2 grid sm:grid-cols-2 gap-2.5 text-sm">
                {[
                  ["Nama lengkap anak", ""], ["Anak ke-berapa", "(mis. Putra Ke-3)"], ["Tanggal & jam lahir", ""],
                  ["Jenis kelamin", "(menentukan warna desain)"], ["Nama orang tua yang dicetak", "(boleh nama panggilan)"],
                ].map(([t, k], i) => (
                  <li key={t} className={`rounded-xl bg-white/5 border border-[#C8973E]/25 px-4 py-3 ${i === 4 ? "sm:col-span-2" : ""}`}>
                    <b className="text-[#E9C77E]">{t}</b>{k && <span className="text-white/50"> {k}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ===== PILIHAN NASI + slideshow foto hidangan ===== */}
      <section className="relative py-16 sm:py-20 px-4 bg-[#1a0f07] text-white overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]" style={pola} />
        <div className="relative max-w-6xl mx-auto grid lg:grid-cols-2 gap-8 items-center">
          <div>
            {judulBagian("Menu Nasi", "Tiga Nasi Khas Timur Tengah", true)}
            <div className="mt-6 space-y-4">
              {[
                ["Nasi Mandhi", "Nasi khas Yaman yang memiliki citarasa gurih dengan rempah yang ringan beraroma smokey (dari proses pengolahan melalui mashuyat/pengasapan). Paduan saffron merah & kuning menjadikan nasi mandhi sangat lezat disantap bersama lahm (kambing) oven beserta kondimen lainnya.", "Beras Basmati: Regular Basmati, Laziz, Exclusive"],
                ["Nasi Kabuli", "Nasi khas peranakan arab ini bercitarasa kaya rempah. Bagi pecinta nasi dengan rempah yang kuat, nasi kabuli solusinya.", "Tersedia di semua paket"],
                ["Nasi Kabsah", "Nasi khas Jazirah Arab ini bercitarasa aneka rempah berpadu pasta tomat menghasilkan rasa yang sangat nikmat & wajib dicoba.", "Tersedia di semua paket"],
              ].map(([n, d, t]) => (
                <div key={n} className="rounded-2xl bg-white/5 border border-[#C8973E]/25 p-5">
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-xl text-[#E9C77E]">{n}</h3>
                    {n === "Nasi Mandhi" && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#C8973E] text-white">Best Seller</span>}
                  </div>
                  <p className="text-sm text-white/75 mt-1.5 leading-relaxed">{d}</p>
                  <p className="text-xs text-[#C8973E] mt-2">{t}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="relative rounded-3xl overflow-hidden shadow-2xl bg-[#2a1a0e] aspect-[1000/1414]"
              onTouchStart={(e) => { xSentuh.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                if (xSentuh.current === null) return;
                const dx = e.changedTouches[0].clientX - xSentuh.current;
                xSentuh.current = null;
                if (Math.abs(dx) > 40) {
                  baruDigeser.current = true;
                  setTimeout(() => { baruDigeser.current = false; }, 400);
                  geserNasi(dx < 0 ? 1 : -1);
                }
              }}>
              {SLIDE_NASI.map(([f, judul], i) => (
                <button key={f} onClick={() => { if (!baruDigeser.current) bukaKatalog(f); }} aria-label={`Perbesar foto ${judul}`} tabIndex={i === nasiKe ? 0 : -1}
                  className={`absolute inset-0 transition-opacity duration-1000 ${i === nasiKe ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                  <img src={fotoKatalog(f)} srcSet={srcSetKatalog(f)} sizes="(min-width: 1024px) 560px, 100vw" alt={judul} width={1000} height={1414} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-3 mt-4">
              <button onClick={() => geserNasi(-1)} aria-label="Foto sebelumnya" className="w-10 h-10 rounded-full border border-[#C8973E]/40 text-[#E9C77E] text-2xl leading-none">‹</button>
              <div className="flex items-center gap-2">
                {SLIDE_NASI.map(([f], i) => (
                  <button key={f} onClick={() => setNasiKe(i)} aria-label={`Foto ${i + 1}`} className={`h-2.5 rounded-full transition-all ${i === nasiKe ? "w-7 bg-[#C8973E]" : "w-2.5 bg-[#C8973E]/30"}`} />
                ))}
              </div>
              <button onClick={() => geserNasi(1)} aria-label="Foto berikutnya" className="w-10 h-10 rounded-full border border-[#C8973E]/40 text-[#E9C77E] text-2xl leading-none">›</button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== BUKU KATALOG (sama dengan buku menu di halaman awal) ===== */}
      <section id="katalog" className="pt-14 pb-10 md:py-20 px-4 bg-[#FDF6EC]">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-6 md:gap-12 items-center">
          <div className="order-2 md:order-1 text-center md:text-left">
            <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">Katalog</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#5C3D1A] mt-3 leading-snug">Katalog Aqiqah Yassalam 2026</h2>
            <p className="text-[#C8973E]/40 mt-4 mb-5">━━ ✦ ━━</p>
            <p className="text-[#8B7355] leading-relaxed text-[15px]">Lihat foto hidangan, kemasan, dan poster setiap paket. Klik halaman atau geser ke samping untuk membalik, satu halaman setiap kali.</p>
          </div>
          <div className="order-1 md:order-2">
            <div className="overflow-hidden bg-[#FDF6EC]">
              <KatalogFlipbook kendaliRef={kendaliBuku} onBalik={setHalBuku} />
            </div>
            <div className="flex items-center justify-center gap-3 mt-1">
              <button onClick={() => kendaliBuku.current?.mundur()} aria-label="Halaman sebelumnya" className="w-11 h-11 rounded-full bg-white border border-[#EADFCB] text-[#5C3D1A] text-2xl leading-none shadow-sm">‹</button>
              <span className="text-xs text-[#8B7355] min-w-[130px] text-center">{labelBuku}</span>
              <button onClick={() => kendaliBuku.current?.maju()} aria-label="Halaman berikutnya" className="w-11 h-11 rounded-full bg-white border border-[#EADFCB] text-[#5C3D1A] text-2xl leading-none shadow-sm">›</button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== PANDUAN SUNNAH + HITUNG HARI KE-7 ===== */}
      <section id="hitung" className="py-16 sm:py-20 px-4 bg-white/60 border-y border-[#EADFCB] scroll-mt-4">
        <div className="max-w-5xl mx-auto grid lg:grid-cols-2 gap-8">
          <div>
            <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">Panduan Sunnah</p>
            <h2 className="font-serif text-3xl font-bold text-[#5C3D1A] mt-2">Kapan & Berapa Ekor?</h2>
            <div className="mt-6 space-y-4">
              <div className="flex gap-4">
                <span className="shrink-0 w-10 h-10 rounded-full bg-[#C8973E] text-white font-bold flex items-center justify-center">7</span>
                <div><p className="font-bold text-[#5C3D1A]">Hari ketujuh setelah kelahiran</p><p className="text-sm text-[#8B7355]">Hari lahir dihitung hari ke-1. Lahir setelah Maghrib dihitung hari berikutnya. Bila sudah lewat, tetap boleh dilaksanakan setelahnya menurut banyak ulama.</p></div>
              </div>
              <div className="flex gap-4">
                <span className="shrink-0 w-10 h-10 rounded-full bg-[#C8973E] text-white font-bold flex items-center justify-center">2</span>
                <div><p className="font-bold text-[#5C3D1A]">Anak laki-laki 2 ekor, perempuan 1 ekor</p><p className="text-sm text-[#8B7355]">“Untuk anak laki-laki dua ekor kambing yang sepadan, dan untuk anak perempuan satu ekor.” (HR. Abu Dawud no. 2834, sahih)</p></div>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-3xl p-6 border border-[#C8973E]/15 shadow-lg shadow-[#C8973E]/5">
            <h3 className="font-bold text-[#5C3D1A] font-serif text-xl">Hitung Hari ke-7</h3>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <label className="text-xs font-bold text-[#C8973E] uppercase tracking-widest">Tanggal lahir
                <input type="date" value={hTgl} onChange={(e) => setHTgl(e.target.value)} className="mt-1.5 w-full px-3 py-3 rounded-xl border-2 border-[#E8DCC8] focus:border-[#C8973E] outline-none bg-[#FEFCF8] text-[#5C3D1A] text-sm font-normal normal-case tracking-normal" />
              </label>
              <label className="text-xs font-bold text-[#C8973E] uppercase tracking-widest">Jam lahir
                <input type="time" value={hJam} onChange={(e) => setHJam(e.target.value)} className="mt-1.5 w-full px-3 py-3 rounded-xl border-2 border-[#E8DCC8] focus:border-[#C8973E] outline-none bg-[#FEFCF8] text-[#5C3D1A] text-sm font-normal normal-case tracking-normal" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              {([["L", "Laki-laki"], ["P", "Perempuan"]] as const).map(([k, t]) => (
                <button key={k} onClick={() => setHJk(k)} aria-pressed={hJk === k} className={`py-3 rounded-xl font-bold border-2 transition-all ${hJk === k ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-[#FEFCF8] border-[#E8DCC8] text-[#5C3D1A]"}`}>{t}</button>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-[#FDF6EC] border border-[#C8973E]/25 p-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm" aria-live="polite">
              <span className="text-[#8B7355]">Hari ke-7</span>
              {belumLahir ? <span className="text-[#A33A2F] font-semibold">tanggal lahir belum terjadi</span>
                : hitung ? <span className="font-bold text-[#5C3D1A]">{tanggalPanjang(hitung.hariKetujuh)}</span>
                : <span className="text-[#B8A88A]">isi tanggal & jam lahir</span>}
              <span className="text-[#8B7355]">Kambing</span>
              {hJk ? <span className="font-bold text-[#5C3D1A]">{kambingSunnah(hJk)} ekor ({kambingSunnah(hJk)} paket)</span> : <span className="text-[#B8A88A]">pilih jenis kelamin</span>}
            </div>
            {hitung && !belumLahir && (
              <div className="text-xs text-[#8B7355] mt-2 space-y-1 leading-relaxed">
                {hitung.setelahMaghrib && <p>Lahir setelah Maghrib (±{hitung.maghrib}), jadi dihitung mulai hari berikutnya.</p>}
                {hitung.dekatMaghrib && <p className="text-[#7A4A0A]">Jam lahir dekat waktu Maghrib, mohon cocokkan dengan jadwal sholat setempat.</p>}
                {hitung.hariKetujuh < hariIni && <p className="text-[#7A4A0A]">Hari ke-7 sudah lewat. Aqiqah tetap boleh dilaksanakan setelahnya menurut banyak ulama, antara lain mazhab Syafi’i.</p>}
              </div>
            )}
            <button onClick={lanjutDenganData} className={`${tombolEmas} mt-4 w-full h-12 rounded-xl`}>Lanjut pesan dengan data ini</button>
          </div>
        </div>
      </section>

      {/* ===== CARA PESAN ===== */}
      <section className="py-16 sm:py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">{judulBagian("Alur Pemesanan", "Pesan Online dalam 5 Langkah")}</div>
          <ol className="grid sm:grid-cols-5 gap-4">
            {LANGKAH.map(([j, t], i) => (
              <li key={j} className="bg-white rounded-3xl p-5 border border-[#C8973E]/15 shadow-lg shadow-[#C8973E]/5">
                <span className="w-9 h-9 rounded-full bg-[#1a0f07] text-[#E9C77E] font-bold flex items-center justify-center">{i + 1}</span>
                <p className="font-bold text-[#5C3D1A] mt-3">{j}</p>
                <p className="text-sm text-[#8B7355] mt-1 leading-relaxed">{t}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ===== TANYA JAWAB ===== */}
      <section className="py-16 sm:py-20 px-4 bg-white/60 border-y border-[#EADFCB]">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">Tanya Jawab</p>
            <h2 className="font-serif text-3xl font-bold text-[#5C3D1A] mt-2">Yang Sering Ditanyakan</h2>
          </div>
          <div className="space-y-3">
            {([
              ["Kapan paling lambat memesan?", "Paling lambat H-3 sebelum tanggal diambil atau diantar. Untuk kebutuhan lebih mendesak, silakan hubungi CS kami."],
              ["Satu paket untuk berapa ekor kambing?", "1 paket = 1 ekor kambing. Sunnahnya anak laki-laki 2 ekor (2 paket) dan anak perempuan 1 ekor (1 paket)."],
              ["Bagaimana kalau hari ke-7 sudah lewat?", "Aqiqah tetap boleh dilaksanakan setelahnya menurut banyak ulama, antara lain mazhab Syafi’i."],
              ["Berapa DP-nya? Boleh langsung lunas?", "DP minimal 50% dari total harga, dibayar lewat transfer saat memesan. Boleh juga langsung bayar lunas."],
              ["Apakah bisa diantar?", "Bisa, diantar tepat waktu sampai depan rumah. Jam antar bisa dipilih antara pukul 10.00–15.00. Ongkos kirim dikonfirmasi admin lewat WhatsApp."],
              ["Apa itu hangtag dan stiker nama bayi?", <>Kartu atau stiker berisi nama buah hati, tanggal lahir, doa, dan nama orang tua yang dipasang di setiap kotak. Warnanya biru untuk anak laki-laki dan merah muda untuk anak perempuan. Contoh desainnya ada di bagian <a href="#hangtag" onClick={(e) => gulirKe(e, "hangtag")} className="underline text-[#A67B2E]">Hangtag, Stiker & Sertifikat</a>.</>],
              ["Apakah ada dokumentasi pemotongan?", "Ada. Setiap pemotongan hewan aqiqah didokumentasikan."],
              ["Kepala dan jeroannya diolah?", "Ya, bagian kepala dan jeroan diolah sesuai menu yang dipilih (krengsengan atau sambal goreng) & dikemas terpisah."],
              ["Bisa pakai tumpeng?", "Bisa, di Mumtaz Package (tumpeng mini). Khusus tumpeng hanya bisa menggunakan beras lokal."],
            ] as [string, ReactNode][]).map(([q, a]) => (
              <details key={q} className="group bg-white rounded-2xl border border-[#EADFCB] px-5 py-4">
                <summary className="flex items-center justify-between gap-4 font-semibold text-[#5C3D1A] cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  {q}<span className="text-[#C8973E] text-xl transition group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="text-sm text-[#8B7355] mt-3 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ===== AJAKAN PESAN + OUTLET ===== */}
      <section id="pesan" className="relative bg-[#1a0f07] px-4 py-16 text-center overflow-hidden">
        <div className="absolute inset-0 opacity-[0.08]" style={pola} />
        <div className="relative max-w-3xl mx-auto">
          <h2 className="font-serif italic text-[#C8973E] text-3xl sm:text-4xl">Siap merayakan aqiqah buah hati?</h2>
          <p className="text-white/70 mt-3 text-sm">Isi data anak, pilih jadwal & paket, lalu bayar DP minimal 50% atau langsung lunas. Admin akan mengonfirmasi lewat WhatsApp.</p>
          <div className="mt-7 grid sm:grid-cols-2 gap-3 max-w-lg mx-auto">
            <button onClick={() => bukaPesan()} className={`${tombolEmas} py-4 rounded-xl`}>Pesan Aqiqah Online</button>
            <a href={linkWa(`Halo Yassalam, saya ingin bertanya tentang Aqiqah di outlet ${OUTLET_LABEL[outlet]}.`)} target="_blank" rel="noopener noreferrer" className="py-4 rounded-xl border-2 border-[#25D366] text-[#25D366] font-bold">Chat CS Aqiqah</a>
          </div>
          <div className="mt-10 max-w-sm mx-auto rounded-2xl border border-[#C8973E]/25 p-5 text-left">
            <p className="text-[#E9C77E] font-bold">{OUTLET_INFO[outlet].nama}</p>
            <p className="text-white/60 text-sm mt-1">WhatsApp Aqiqah: {OUTLET_INFO[outlet].telp}</p>
            <Link href="/aqiqah" className="inline-block mt-3 text-xs text-[#C8973E]/70 hover:text-[#C8973E] underline underline-offset-2">Ganti outlet</Link>
          </div>
        </div>
      </section>
      <footer className="bg-[#1a0f07] border-t border-[#C8973E]/10 py-8 px-4 text-center pb-28 sm:pb-8">
        <p className="text-[#C8973E]/30 text-sm">━━ ✦ ━━</p>
        <p className="text-[#C8973E]/40 text-xs mt-3">© 2026 Yassalam Arabian Resto & Catering · Instagram @yassalamcatering</p>
      </footer>

      {/* ===== BAR BAWAH (HP) ===== */}
      <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden bg-white/95 backdrop-blur border-t border-[#EADFCB]">
        <div className="px-4 py-3 flex items-center gap-3">
          <div><p className="text-xs text-[#8B7355]">Paket mulai</p><p className="font-bold text-[#5C3D1A]">{rp(HARGA_MULAI)}</p></div>
          <button onClick={() => bukaPesan()} className={`${tombolEmas} flex-1 h-12 rounded-xl`}>Pesan Aqiqah</button>
        </div>
      </div>

      {/* Tombol WA bantuan, sama dengan halaman reservasi; nomor CS Pre Order outlet ini */}
      <FloatingWA nomor={WA_CS[outlet]} pesan="Halo Yassalam, saya butuh bantuan Aqiqah" posisi="bottom-24 sm:bottom-6" />

      {/* ===== PENAMPIL GAMBAR BESAR (katalog / desain), geser kiri-kanan ===== */}
      {lihat && sedangLihat && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3" onClick={() => setLihat(null)}>
          <div role="dialog" aria-modal="true" aria-label={sedangLihat.judul} className="relative w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 text-white mb-2 px-1">
              <span className="text-sm opacity-80">{lihat.ke + 1} / {lihat.daftar.length} · {sedangLihat.judul}</span>
              <button onClick={() => setLihat(null)} aria-label="Tutup" className="shrink-0 w-10 h-10 rounded-full bg-white text-[#5C3D1A] font-bold">✕</button>
            </div>
            <div className="relative"
              onTouchStart={(e) => { xSentuh.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                if (xSentuh.current === null) return;
                const dx = e.changedTouches[0].clientX - xSentuh.current;
                xSentuh.current = null;
                if (Math.abs(dx) > 40) geserLihat(dx < 0 ? 1 : -1);
              }}>
              <img key={sedangLihat.src} src={sedangLihat.src} srcSet={sedangLihat.srcSet} sizes="(min-width: 640px) 512px, 100vw" alt={sedangLihat.judul} decoding="async" className="w-full max-h-[80vh] object-contain rounded-2xl bg-white" />
              <button onClick={() => geserLihat(-1)} aria-label="Sebelumnya" className="absolute left-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 text-white text-xl">‹</button>
              <button onClick={() => geserLihat(1)} aria-label="Berikutnya" className="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 text-white text-xl">›</button>
            </div>
            {sedangLihat.paket && <button onClick={() => bukaPesan()} className={`${tombolEmas} mt-3 w-full h-12 rounded-xl`}>Pilih paket ini</button>}
          </div>
        </div>
      )}

    </div>
  );
}
