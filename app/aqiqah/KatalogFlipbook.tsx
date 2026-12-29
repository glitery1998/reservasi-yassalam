"use client";
import { forwardRef, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import HTMLFlipBook from "react-pageflip";
import { CoverPage } from "../MenuFlipbook";
import { KATALOG, fotoKatalog, srcSetKatalog } from "./katalog";

// Buku katalog Aqiqah: pengaturan, suara & sampul sama dengan buku menu di halaman awal (MenuFlipbook),
// ditambah tombol ‹ › dan "Perbesar" di luar buku (lewat kendaliRef).

export type KendaliBuku = { maju: () => void; mundur: () => void };
type PageFlipApi = { flipNext: () => void; flipPrev: () => void };

const UKURAN = "300px";

const Halaman = forwardRef<HTMLDivElement, { berkas: string; judul: string }>(({ berkas, judul }, ref) => (
  <div ref={ref} className="bg-transparent relative">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={fotoKatalog(berkas)} srcSet={srcSetKatalog(berkas)} sizes={UKURAN} alt={judul} loading="lazy" decoding="async" width={1000} height={1414} className="w-full h-full object-contain" />
  </div>
));
Halaman.displayName = "HalamanKatalog";

export default function KatalogFlipbook({ kendaliRef, onBalik }: { kendaliRef: RefObject<KendaliBuku | null>; onBalik: (indeks: number) => void }) {
  const [sudahDibalik, setSudahDibalik] = useState(false);
  const bukuRef = useRef<{ pageFlip: () => PageFlipApi | undefined } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);

  useEffect(() => {
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    fetch("/page-flip.mp3")
      .then((r) => r.arrayBuffer())
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => { bufferRef.current = decoded; })
      .catch(() => {});
    return () => { ctx.close(); };
  }, []);

  useEffect(() => {
    kendaliRef.current = {
      maju: () => bukuRef.current?.pageFlip()?.flipNext(),
      mundur: () => bukuRef.current?.pageFlip()?.flipPrev(),
    };
    return () => { kendaliRef.current = null; };
  }, [kendaliRef]);

  function suaraBalik() {
    const ctx = audioCtxRef.current;
    const buffer = bufferRef.current;
    if (!ctx || !buffer) return;
    if (ctx.state === "suspended") ctx.resume();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.6;
    source.connect(gain).connect(ctx.destination);
    source.start(0, 0.08);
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
        onFlip={(e: { data: number }) => { setSudahDibalik(true); suaraBalik(); onBalik(e.data); }}
        className="rounded-2xl overflow-hidden shadow-[0_2px_0_#e8dcc8,0_4px_0_#ddd0b8,0_6px_0_#d2c4a8,0_8px_20px_rgba(0,0,0,0.25)]"
      >
        {/* Sampul + 15 halaman = 16 lembar (genap), jadi tanpa sampul belakang. Tanpa anak false/null (react-pageflip error). */}
        {[
          <CoverPage key="sampul" type="front" subjudul="Katalog Aqiqah 2026" />,
          ...KATALOG.map(([f, judul]) => <Halaman key={f} berkas={f} judul={judul} />),
          ...((KATALOG.length + 1) % 2 === 1 ? [<CoverPage key="sampul-belakang" type="back" />] : []),
        ]}
      </HTMLFlipBook>
      {sudahDibalik ? (
        <div
          className="absolute w-8 pointer-events-none z-10"
          style={{ left: "50%", transform: "translateX(-50%)", top: "1rem", bottom: "3.5rem", background: "linear-gradient(to right, transparent, rgba(0,0,0,0.35) 50%, transparent)", filter: "blur(3px)" }}
        />
      ) : (
        <div className="absolute -bottom-1 left-0 right-0 flex items-center justify-center gap-1.5 text-[#8B7355] text-xs animate-pulse">
          <span>Klik untuk lihat katalog</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </div>
  );
}
