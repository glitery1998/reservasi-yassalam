"use client";
import { useEffect } from "react";

/** Bunyi klik untuk semua tombol, tautan & isian di halaman Aqiqah: suara dan volumenya sama dengan halaman reservasi (app/page.tsx) */
export default function SuaraKlik() {
  useEffect(() => {
    const ctx = new AudioContext();
    let suara: AudioBuffer | null = null;
    fetch("/click.mp3")
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => { suara = b; })
      .catch(() => {});
    const klik = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.('button, a, summary, [role="button"], input[type="date"], input[type="time"], input[type="tel"], select');
      if (!el || (el as HTMLButtonElement).disabled || !suara || ctx.state === "closed") return;
      if (ctx.state === "suspended") void ctx.resume();
      const sumber = ctx.createBufferSource();
      sumber.buffer = suara;
      const volume = ctx.createGain();
      volume.gain.value = 0.3;
      sumber.connect(volume).connect(ctx.destination);
      sumber.start(0);
    };
    document.addEventListener("click", klik, true);
    return () => { document.removeEventListener("click", klik, true); void ctx.close(); };
  }, []);
  return null;
}
