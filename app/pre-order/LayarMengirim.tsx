"use client";
import { useEffect, useState } from "react";

// Layar penuh selama pesanan dikirim: batang kemajuan + tahap yang sedang berjalan, sampai halaman status terbuka.
export type Kemajuan = { tahap: "siap" | "unggah" | "simpan" | "selesai"; persen: number; kode?: string };

const URUTAN = ["siap", "unggah", "simpan", "selesai"] as const;
const LANGKAH = [["siap", "Menyiapkan foto"], ["unggah", "Mengunggah bukti transfer"], ["simpan", "Menyimpan pesanan"]] as const;

export default function LayarMengirim({ kemajuan: k }: { kemajuan: Kemajuan }) {
  const [lama, setLama] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLama(true), 12_000);
    return () => clearTimeout(t);
  }, []);
  const kini = URUTAN.indexOf(k.tahap);
  const selesai = k.tahap === "selesai";
  // Lama penyimpanan di server tidak bisa diukur: batang bergerak pelan mendekati 95% dan baru penuh setelah server menjawab
  const lebar = k.tahap === "siap" ? 6 : k.tahap === "unggah" ? 10 + k.persen * 0.6 : k.tahap === "simpan" ? 95 : 100;
  return (
    <div className="fixed inset-0 z-[60] bg-[#1a0f07]/70 backdrop-blur-sm flex items-center justify-center p-6">
      <div role="alertdialog" aria-modal="true" aria-label="Mengirim pesanan" className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center gap-4">
          {selesai
            ? <span aria-hidden className="shrink-0 w-11 h-11 rounded-full bg-[#1F6B40] text-white text-xl font-bold flex items-center justify-center">✓</span>
            : <span aria-hidden className="shrink-0 w-11 h-11 rounded-full border-4 border-[#F1E7D6] border-t-[#C8973E] animate-spin" />}
          <div aria-live="polite">
            <p className="font-serif font-bold text-xl text-[#5C3D1A]">{selesai ? "Pesanan terkirim" : "Mengirim pesanan"}</p>
            <p className="text-sm text-[#8B7355]">{selesai ? `${k.kode ? `No. ${k.kode}. ` : ""}Membuka halaman status…` : "Mohon tunggu, jangan tutup halaman ini."}</p>
          </div>
        </div>
        <div className="mt-5 h-2.5 rounded-full bg-[#F1E7D6] overflow-hidden">
          <div data-batang className="h-full rounded-full bg-gradient-to-r from-[#C8973E] to-[#A67B2E]"
            style={{ width: `${lebar}%`, transition: k.tahap === "simpan" ? "width 8s cubic-bezier(0.1, 0.7, 0.3, 1)" : "width 0.3s ease-out" }} />
        </div>
        <ul className="mt-4 space-y-2 text-sm">
          {LANGKAH.map(([id, teks]) => {
            const i = URUTAN.indexOf(id);
            return (
              <li key={id} className={`flex items-center gap-2 ${i < kini ? "text-[#1F6B40]" : i === kini ? "font-bold text-[#5C3D1A]" : "text-[#B8A88A]"}`}>
                <span aria-hidden className="w-4 text-center">{i < kini ? "✓" : "•"}</span>
                <span>{teks}</span>
                {id === "unggah" && i === kini && <span className="ml-auto tabular-nums">{k.persen}%</span>}
              </li>
            );
          })}
        </ul>
        {lama && !selesai && <p className="mt-4 text-xs text-[#7A4A0A] bg-[#FBF0DA] rounded-xl p-3">Sinyal sedang lambat, pesanan masih dikirim. Tidak perlu mengirim ulang.</p>}
      </div>
    </div>
  );
}
