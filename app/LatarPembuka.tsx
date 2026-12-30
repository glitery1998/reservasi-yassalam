"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OUTLET_LABEL, pola } from "./aqiqah/katalog";

// Latar pembuka & pilihan outlet yang dipakai bersama halaman Aqiqah dan Pre Order (tampilannya sama dengan beranda).

// Sama dengan pembuka halaman awal: 3 gradasi gelap bergantian + efek zoom pelan
const GRADASI = ["from-[#2a1a0e] via-[#3a2415] to-[#1a0f07]", "from-[#3a2a12] via-[#4a3018] to-[#241608]", "from-[#241a10] via-[#3a2818] to-[#150c05]"];

/** Gradasi yang sedang tampil di beranda (disimpan app/page.tsx), supaya latar tidak melompat saat pindah halaman.
    Aman di useState: pemakainya membaca useSearchParams, jadi hanya digambar di peramban. */
const gradasiBeranda = () => {
  try { return (Number(sessionStorage.getItem("yassalam_slide_index")) || 0) % GRADASI.length; } catch { return 0; }
};

/** Tiga gradasi bergantian tiap 4 detik + pola emas */
export function LatarGradasi() {
  const [ke, setKe] = useState(gradasiBeranda);
  useEffect(() => {
    const t = setTimeout(() => setKe((k) => (k + 1) % GRADASI.length), 4000);
    return () => clearTimeout(t);
  }, [ke]);
  return (
    <>
      {GRADASI.map((g, i) => (
        <div key={g} className={`absolute inset-0 bg-gradient-to-br ${g} transition-opacity duration-[2000ms] will-change-transform`}
          style={{ opacity: i === ke ? 1 : 0, animation: i === ke ? "kenburns 8s ease-out forwards" : "none" }} />
      ))}
      <div className="absolute inset-0 opacity-[0.22]" style={pola} />
    </>
  );
}

/** Link langsung tanpa ?outlet: pilih outlet dulu, tampilannya sama dengan pilihan outlet di beranda */
export function PilihOutlet({ judul, layanan, alamat }: { judul: string; layanan: string; alamat: string }) {
  const router = useRouter();
  useEffect(() => {
    router.prefetch(`${alamat}?outlet=solo`);
    router.prefetch(`${alamat}?outlet=jogja`);
  }, [router, alamat]);
  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative overflow-hidden bg-[#1a0f07]">
      <LatarGradasi />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1a0f07]/75 via-[#1a0f07]/10 to-[#1a0f07]/25" />
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#C8973E] to-transparent" />
      <div className="relative text-center max-w-md w-full z-10">
        <Image src="/logo.PNG" alt="Yassalam" width={110} height={110} priority style={{ height: "auto" }} className="mx-auto drop-shadow-2xl animate-fadeInUp" />
        <p className="text-[#C8973E]/40 mt-6 text-sm tracking-[0.5em] animate-fadeInUp" style={{ animationDelay: "0.1s" }}>━━━ ✦ ━━━</p>
        <h1 className="italic text-[#C8973E] mt-5 text-3xl font-serif animate-fadeInUp" style={{ animationDelay: "0.2s" }}>{judul}</h1>
        <p className="text-gray-400 mt-4 text-sm leading-relaxed animate-fadeInUp">Pilih outlet untuk {layanan} Anda</p>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 animate-fadeInUp">
          {(["solo", "jogja"] as const).map((o) => (
            <button key={o} onClick={() => router.push(`${alamat}?outlet=${o}`)} className="py-5 px-2 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold text-sm sm:text-base transition-all active:scale-[0.98] shadow-xl shadow-[#C8973E]/20 tracking-wide">{OUTLET_LABEL[o]}</button>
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
