"use client";
import { forwardRef, useState, useRef, useEffect } from "react";
import type { RefObject } from "react";
import HTMLFlipBook from "react-pageflip";

export const TOTAL_PAGES = 35;
// Ganti setiap kali gambar halaman menu diperbarui. Nama berkas tetap sama (menu-01 ... menu-35), jadi tanpa penanda versi
// ini peramban pengunjung lama bisa menampilkan campuran halaman lama dan baru sampai 1 hari (lihat next.config.ts).
const VERSI_MENU = "2026-12-23";
/** Gambar halaman menu, dipakai juga oleh /buku-menu */
// WebP (sekitar 40% lebih kecil dari JPG aslinya; JPG tetap disimpan untuk gambar pratinjau link)
export const halamanMenu = () =>
  Array.from({ length: TOTAL_PAGES }, (_, i) => `/menu/menu-${String(i + 1).padStart(2, "0")}.webp?v=${VERSI_MENU}`);

// Tiap halaman punya dua ukuran: 800 px (menu-XX-800.webp, ±90 KB) dan 1200 px (aslinya, ±250 KB). Peramban
// memilih sendiri sesuai lebar tampil di layar (srcSet + sizes), jadi HP tidak perlu mengunduh versi besar.
// Bila gambar halaman diganti, buat ulang versi 800 px-nya juga.
export const srcSetHalaman = (src: string) => `${src.replace(/\.webp(?=\?|$)/, "-800.webp")} 800w, ${src} 1200w`;
// Buku kecil di halaman awal (lebar halaman ±150–300 px): selalu cukup versi 800 px
export const UKURAN_HALAMAN_KECIL = "260px";

// Gambar halaman tidak dimuat sekaligus (dulu 31 gambar, sekitar 11 MB, membuat HP tersendat). Halaman yang belum terlihat
// disembunyikan buku (display: none) sehingga loading="lazy" menundanya; beberapa halaman di depan dimuat lebih dulu
// supaya saat dibalik gambarnya sudah siap. Pemuatan awal memakai srcSet & sizes yang sama dengan <img> halamannya,
// supaya peramban memilih berkas yang sama dan tidak mengunduh dua kali.
const sudahDimuat = new Set<string>();
export function muatSekitar(halaman: string[], indeks: number, maju = 3, sizes = UKURAN_HALAMAN_KECIL) {
  for (let i = Math.max(0, indeks - 1); i <= Math.min(halaman.length - 1, indeks + maju); i++) {
    const src = halaman[i];
    const kunci = `${src}|${sizes}`;
    if (sudahDimuat.has(kunci)) continue;
    sudahDimuat.add(kunci);
    const img = new Image();
    img.decoding = "async";
    img.sizes = sizes;
    img.srcset = srcSetHalaman(src);
    img.src = src;
  }
}

export const Page = forwardRef<HTMLDivElement, { image: string; pageNumber: number; sizes?: string }>(
  ({ image, pageNumber, sizes = UKURAN_HALAMAN_KECIL }, ref) => {
    return (
      <div ref={ref} className="bg-transparent relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} srcSet={srcSetHalaman(image)} sizes={sizes} alt={`Halaman menu ${pageNumber}`} loading="lazy" decoding="async" width={1200} height={1697} className="w-full h-full object-contain" />
      </div>
    );
  }
);
Page.displayName = "MenuPage";

// subjudul: baris kedua di bawah "Arabian Resto & Catering" (mis. "Katalog Aqiqah 2026"), gaya tulisannya sama
export const CoverPage = forwardRef<HTMLDivElement, { type: "front" | "back"; subjudul?: string }>(
  ({ type, subjudul }, ref) => {
    return (
      <div ref={ref} className="relative w-full h-full overflow-hidden">
        {/* Background kayu gelap */}
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: "#3a2a1a",
            backgroundImage: `
              repeating-linear-gradient(
                90deg,
                transparent,
                transparent 8px,
                rgba(0,0,0,0.05) 8px,
                rgba(0,0,0,0.05) 10px
              ),
              repeating-linear-gradient(
                0deg,
                transparent,
                transparent 40px,
                rgba(0,0,0,0.03) 40px,
                rgba(0,0,0,0.03) 42px
              )
            `,
          }}
        />

        {/* Grain overlay */}
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: `
              radial-gradient(ellipse at 20% 50%, rgba(60,40,20,0.4) 0%, transparent 70%),
              radial-gradient(ellipse at 80% 50%, rgba(30,20,10,0.3) 0%, transparent 70%)
            `,
          }}
        />

        {/* Strip kulit — kanan untuk cover depan (buku terbuka), kiri untuk cover belakang */}
        <div
          className={`absolute top-0 bottom-0 w-[12%] flex flex-col items-center justify-between py-[15%] ${type === "front" ? "right-0" : "left-0"}`}
          style={{
            background: "linear-gradient(135deg, #c48a4a 0%, #a0693a 30%, #8b5a2b 60%, #a0693a 100%)",
            boxShadow: type === "front" ? "-2px 0 8px rgba(0,0,0,0.3)" : "2px 0 8px rgba(0,0,0,0.3)",
          }}
        >
          {/* Rivet atas */}
          <div className="w-[40%] aspect-square rounded-full bg-gradient-to-br from-gray-300 to-gray-500 shadow-md border border-gray-400" />
          {/* Rivet tengah */}
          <div className="w-[40%] aspect-square rounded-full bg-gradient-to-br from-gray-300 to-gray-500 shadow-md border border-gray-400" />
          {/* Rivet bawah */}
          <div className="w-[40%] aspect-square rounded-full bg-gradient-to-br from-gray-300 to-gray-500 shadow-md border border-gray-400" />
        </div>

        {/* Konten tengah */}
        <div className={`absolute inset-0 flex flex-col items-center justify-center ${type === "front" ? "pr-[12%]" : "pl-[12%]"}`}>
          {/* Logo */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-500.webp"
            alt="Yassalam"
            width={500}
            height={694}
            className="w-[45%] h-auto drop-shadow-lg"
            style={{ filter: type === "front" ? "brightness(0.8) contrast(1.2)" : "brightness(0.7) contrast(1.1)" }}
          />
          <p className="mt-3 text-[#C8973E] text-[0.3rem] sm:text-[0.5rem] tracking-[0.15em] sm:tracking-[0.3em] uppercase font-semibold">
            Arabian Resto & Catering
          </p>
          {subjudul && (
            <p className="mt-1 text-[#C8973E] text-[0.3rem] sm:text-[0.5rem] tracking-[0.15em] sm:tracking-[0.3em] uppercase font-semibold">{subjudul}</p>
          )}
        </div>
      </div>
    );
  }
);
CoverPage.displayName = "CoverPage";

type PageFlipApi = { flipNext: () => void; flipPrev: () => void };

// kendaliRef & onBalik (opsional): tombol ‹ › dan keterangan halaman di luar buku, dipakai halaman awal Pre Order
export default function MenuFlipbook({ kendaliRef, onBalik }: { kendaliRef?: RefObject<{ maju: () => void; mundur: () => void } | null>; onBalik?: (indeks: number) => void } = {}) {
  const bukuRef = useRef<{ pageFlip: () => PageFlipApi | undefined } | null>(null);
  useEffect(() => {
    if (!kendaliRef) return;
    kendaliRef.current = {
      maju: () => bukuRef.current?.pageFlip()?.flipNext(),
      mundur: () => bukuRef.current?.pageFlip()?.flipPrev(),
    };
    return () => { kendaliRef.current = null; };
  }, [kendaliRef]);
  const [pages] = useState(halamanMenu);
  const [hasInteracted, setHasInteracted] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pageFlipBufferRef = useRef<AudioBuffer | null>(null);

  useEffect(() => {
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    fetch("/page-flip.mp3")
      .then((r) => r.arrayBuffer())
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => { pageFlipBufferRef.current = decoded; })
      .catch(() => {});
    return () => { ctx.close(); };
  }, []);

  // Dua halaman pertama disiapkan lebih dulu; sisanya menyusul saat buku dibalik
  useEffect(() => { muatSekitar(pages, 0, 2); }, [pages]);

  function playPageFlip() {
    const ctx = audioCtxRef.current;
    const buffer = pageFlipBufferRef.current;
    if (!ctx || !buffer) return;
    if (ctx.state === "suspended") ctx.resume();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.6;
    source.connect(gain).connect(ctx.destination);
    source.start(0, 0.08); // skip 80ms pertama file, sesuaikan angkanya kalau perlu
  }

  return (
    <div className="flex justify-center pt-0 pb-10 relative">
      {/* @ts-expect-error - react-pageflip belum punya tipe TypeScript yang lengkap */}
      <HTMLFlipBook
        ref={bukuRef}
        width={240}
        height={328}
        size="stretch"
        minWidth={150}
        maxWidth={300}
        minHeight={205}
        maxHeight={450}
        showCover={false}
        usePortrait={false}
        drawShadow={false}
        maxShadowOpacity={0.5}
        flippingTime={700}
        onFlip={(e: { data: number }) => { setHasInteracted(true); playPageFlip(); muatSekitar(pages, e.data); onBalik?.(e.data); }}
        className="rounded-2xl overflow-hidden shadow-[0_2px_0_#e8dcc8,0_4px_0_#ddd0b8,0_6px_0_#d2c4a8,0_8px_20px_rgba(0,0,0,0.25)]"
      >
        {/* Cover depan, halaman menu, lalu cover belakang hanya bila sampul depan + halaman menu ganjil: buku dua halaman
            per bentangan, jadi jumlah lembar harus genap supaya bentangan terakhir tidak menyisakan sisi kosong (sama dengan
            /buku-menu). Disusun sebagai satu daftar tanpa elemen kosong: react-pageflip error bila ada anak false/null. */}
        {[
          <CoverPage key="sampul-depan" type="front" />,
          ...pages.map((img, i) => <Page key={img} image={img} pageNumber={i + 1} />),
          ...((pages.length + 1) % 2 === 1 ? [<CoverPage key="sampul-belakang" type="back" />] : []),
        ]}
      </HTMLFlipBook>
      {hasInteracted && (
        <div
          className="absolute top-4 w-8 pointer-events-none z-10"
          style={{
            left: "50%",
            transform: "translateX(-50%)",
            top: "1rem",
            bottom: "3.5rem",
            background: "linear-gradient(to right, transparent, rgba(0,0,0,0.35) 50%, transparent)",
            filter: "blur(3px)",
          }}
        />
      )}
      {!hasInteracted && (
        <div className="absolute -bottom-1 left-0 right-0 flex items-center justify-center gap-1.5 text-[#8B7355] text-xs animate-pulse">
          <span>Klik untuk lihat menu</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      )}
    </div>
  );
}