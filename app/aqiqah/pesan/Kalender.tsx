"use client";
import { useState } from "react";
import { hariMinggu, tambahHari, tanggalPanjang } from "../sunnah";

// Kalender pilih tanggal Aqiqah: hari Minggu, hari libur outlet & tanggal di luar batas tidak bisa ditekan
// (pemilih tanggal bawaan peramban tidak bisa menutup hari tertentu).

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const geserBulan = (b: string, n: number) => {
  const d = new Date(b + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

export default function Kalender({ min, max, nilai, hariKetujuh, tutup, onPilih }: { min: string; max: string; nilai: string; hariKetujuh?: string; tutup: (t: string) => boolean; onPilih: (t: string) => void }) {
  // Bulan mengikuti tanggal terpilih sampai pelanggan menggesernya sendiri
  const [geser, setGeser] = useState<string | null>(null);
  const bulan = geser ?? (nilai >= min && nilai <= max ? nilai : min).slice(0, 7);
  const awal = bulan + "-01";
  const kosong = (new Date(awal + "T00:00:00Z").getUTCDay() + 6) % 7; // Senin = kolom pertama, Minggu = kolom terakhir
  const jumlah = Number(tambahHari(geserBulan(bulan, 1) + "-01", -1).slice(8));
  const [th, bl] = bulan.split("-").map(Number);
  const panah = "w-10 h-10 rounded-full bg-white border border-[#E8DCC8] text-[#5C3D1A] disabled:opacity-30";
  return (
    <div className="rounded-2xl border-2 border-[#E8DCC8] bg-[#FEFCF8] p-3 sm:p-4">
      <div className="flex items-center justify-between mb-2">
        <button type="button" aria-label="Bulan sebelumnya" disabled={bulan <= min.slice(0, 7)} onClick={() => setGeser(geserBulan(bulan, -1))} className={panah}>‹</button>
        <p className="font-bold text-[#5C3D1A]" aria-live="polite">{BULAN[bl - 1]} {th}</p>
        <button type="button" aria-label="Bulan berikutnya" disabled={bulan >= max.slice(0, 7)} onClick={() => setGeser(geserBulan(bulan, 1))} className={panah}>›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((h) => (
          <span key={h} className={`text-[11px] font-bold py-1 ${h === "Min" ? "text-[#C0705F]" : "text-[#8B7355]"}`}>{h}</span>
        ))}
        {Array.from({ length: kosong }, (_, i) => <span key={"k" + i} />)}
        {Array.from({ length: jumlah }, (_, i) => {
          const t = `${bulan}-${String(i + 1).padStart(2, "0")}`;
          const mati = t < min || t > max || tutup(t);
          const on = t === nilai && !mati;
          return (
            <button key={t} type="button" data-tanggal={t} disabled={mati} aria-pressed={on} aria-label={tanggalPanjang(t) + (mati ? (hariMinggu(t) ? ", Minggu tidak tersedia" : ", tidak tersedia") : "")} onClick={() => onPilih(t)}
              className={`h-10 rounded-lg text-sm transition ${on ? "bg-[#C8973E] text-white font-bold" : mati ? `line-through ${hariMinggu(t) ? "text-[#DDB5AB]" : "text-[#D5C8B0]"}` : "font-semibold text-[#5C3D1A] hover:bg-[#F6EBD8]"} ${t === hariKetujuh && !on ? "ring-1 ring-inset ring-[#C8973E]" : ""}`}>
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
