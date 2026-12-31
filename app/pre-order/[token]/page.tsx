"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { PENANDA_AQIQAH, binBinti, catatanAqiqah, tanggalPanjang, teksAnakKe } from "../../aqiqah/sunnah";
import { batasPelunasan } from "../aturanBayar";
import type { DataAqiqah } from "../../aqiqah/sunnah";

type Pesanan = {
  kode: string; outlet: string; nama: string; tanggal: string; jam: string; cara: string; alamat: string | null; catatan: string | null;
  subtotal: number; pajak: number; ongkir?: number; total: number; dp_amount: number; nama_pengirim: string; status: string; alasan_tolak: string | null; created_at: string;
  jenis?: string; aqiqah?: (DataAqiqah & { hari_ketujuh?: string; setelah_maghrib?: boolean }) | null;
};
type Item = { nama: string; varian_nama: string | null; addon_nama: string[]; jumlah: number; subtotal: number; catatan: string | null };

const OUTLET_LABEL: Record<string, string> = { solo: "Solo", jogja: "Yogyakarta" };
// Nomor CS Pre Order per outlet (dari pemilik 22 Des 2026; sama dengan app/api/_catatanWa.ts)
const WA_OUTLET: Record<string, string> = { solo: "62818597103", jogja: "6281222666050" };
const rp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
function tgl(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const STATUS: Record<string, { label: string; cls: string; teks: string }> = {
  menunggu: { label: "Menunggu konfirmasi", cls: "bg-[#FBF0DA] text-[#7A4A0A]", teks: "Admin sedang mengecek bukti transfer Anda. Kami kabari lewat WhatsApp setelah pesanan dikonfirmasi." },
  diterima: { label: "Dikonfirmasi", cls: "bg-[#E6F1EA] text-[#1F6B40]", teks: "Pesanan Anda sudah dikonfirmasi dan dijadwalkan. Sampai jumpa!" },
  ditolak: { label: "Tidak dapat diproses", cls: "bg-[#FAEAE7] text-[#9A2F25]", teks: "Mohon maaf, pesanan ini tidak dapat kami proses. Silakan hubungi admin untuk informasi lebih lanjut." },
  batal: { label: "Dibatalkan", cls: "bg-[#EEE] text-[#555]", teks: "Pesanan ini sudah dibatalkan." },
};

export default function StatusPreOrderPage() {
  const params = useParams();
  const token = params?.token as string;
  const [data, setData] = useState<{ pesanan: Pesanan; items: Item[] } | null>(null);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/pre-order/${token}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setGagal(true));
  }, [token]);

  if (gagal) return <div className="min-h-screen bg-[#FDF6EC] flex items-center justify-center p-6 text-center text-[#5C3D1A]">Pesanan tidak ditemukan.</div>;
  if (!data) return <div className="min-h-screen bg-[#FDF6EC] flex flex-col items-center justify-center gap-4 text-[#8B7355]"><span aria-hidden className="w-11 h-11 rounded-full border-4 border-[#F1E7D6] border-t-[#C8973E] animate-spin" />Memuat pesanan…</div>;

  const { pesanan: p, items } = data;
  const st = STATUS[p.status] ?? STATUS.menunggu;
  const ongkir = p.cara === "antar" ? p.ongkir ?? 0 : 0;
  const sisa = Math.max(0, p.total + ongkir - p.dp_amount);
  // Pesanan Aqiqah: baris pertama catatan berisi ringkasan data anak (ditulis server), sisanya catatan pelanggan
  const aqiqah = p.jenis === "aqiqah" || catatanAqiqah(p.catatan);
  const [barisAwal, ...barisLain] = (p.catatan ?? "").split("\n");
  const ringkasanAnak = aqiqah && catatanAqiqah(p.catatan) ? barisAwal.slice(PENANDA_AQIQAH.length).trim() : "";
  const catatanPelanggan = ringkasanAnak ? barisLain.join("\n").trim() : p.catatan;
  const label = aqiqah ? "Aqiqah" : "Pre Order";
  const a = p.aqiqah;

  return (
    <div className="min-h-screen bg-[#FDF6EC] pb-12">
      <div className="bg-[#1a0f07]">
        <div className="max-w-xl mx-auto px-4 py-5 flex items-center gap-3">
          <Image src="/logo.PNG" alt="Yassalam" width={40} height={40} />
          <div><p className="font-serif text-[#C8973E] text-lg">{label} {p.kode}</p><p className="text-xs text-white/70">Yassalam {OUTLET_LABEL[p.outlet]}</p></div>
        </div>
      </div>
      <div className="max-w-xl mx-auto px-4 mt-6 space-y-4">
        <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5">
          <span className={`inline-block text-sm font-bold px-3 py-1 rounded-full ${st.cls}`}>{st.label}</span>
          <p className="text-[#5C3D1A] mt-3 text-sm leading-relaxed">{st.teks}</p>
          {p.status === "diterima" && (
            <a href={`/api/pre-order/${token}/konfirmasi.pdf`} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-center h-12 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Buka PDF konfirmasi</a>
          )}
          {p.status === "ditolak" && p.alasan_tolak && <p className="text-sm text-[#9A2F25] mt-2">Alasan: {p.alasan_tolak}</p>}
        </div>

        {aqiqah && (a?.namaAnak || ringkasanAnak) && (
          <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5 space-y-1 text-sm">
            <p className="text-xs font-bold text-[#8B7355] uppercase tracking-wider">Aqiqah untuk</p>
            {a?.namaAnak ? (
              <>
                <p className="text-[#5C3D1A] font-bold text-lg">{a.namaAnak} {binBinti(a.jenisKelamin)} {a.namaAyah}</p>
                {a.namaIbu && <p className="text-[#8B7355]">Ibu: {a.namaIbu}</p>}
                <p className="text-[#8B7355]">{a.anakKe ? teksAnakKe(a.jenisKelamin, a.anakKe) : a.jenisKelamin === "L" ? "Laki-laki" : "Perempuan"} · lahir {tanggalPanjang(a.tanggalLahir)}, {a.jamLahir.replace(":", ".")}{a.setelah_maghrib ? " (setelah Maghrib)" : ""}</p>
                {a.namaOrtuCetak && <p className="text-[#8B7355]">Nama orang tua di hangtag/stiker: <span className="font-semibold text-[#5C3D1A]">{a.namaOrtuCetak}</span></p>}
                {a.hari_ketujuh && <p className="text-[#8B7355]">Hari ke-7: <span className="font-semibold text-[#5C3D1A]">{tanggalPanjang(a.hari_ketujuh)}</span></p>}
              </>
            ) : (
              <p className="text-[#5C3D1A]">{ringkasanAnak}</p>
            )}
          </div>
        )}

        <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5 space-y-1 text-sm">
          <p className="text-xs font-bold text-[#8B7355] uppercase tracking-wider">{p.cara === "antar" ? "Diantar" : "Diambil di outlet"}</p>
          <p className="text-[#5C3D1A] font-bold text-lg">{tgl(p.tanggal)} · {p.jam.slice(0, 5)}</p>
          {p.alamat && <p className="text-[#8B7355]">{p.alamat}</p>}
          <p className="text-[#8B7355]">a.n. {p.nama}</p>
        </div>

        <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5">
          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={i} className="flex justify-between gap-3 text-sm">
                <div>
                  <p className="text-[#5C3D1A] font-bold">{it.jumlah} × {it.nama}</p>
                  {(it.varian_nama || it.addon_nama.length > 0 || it.catatan) && <p className="text-xs text-[#8B7355]">{[it.varian_nama, ...it.addon_nama, it.catatan && `"${it.catatan}"`].filter(Boolean).join(" · ")}</p>}
                </div>
                <p className="text-[#5C3D1A] whitespace-nowrap">{rp(it.subtotal)}</p>
              </div>
            ))}
          </div>
          {catatanPelanggan && <p className="text-xs text-[#8B7355] mt-3">Catatan: {catatanPelanggan}</p>}
          <div className="border-t border-[#E8DCC8] mt-4 pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-[#8B7355]"><span>Subtotal</span><span>{rp(p.subtotal)}</span></div>
            {p.pajak > 0 && <div className="flex justify-between text-[#8B7355]"><span>Pajak</span><span>{rp(p.pajak)}</span></div>}
            {ongkir > 0 && <div className="flex justify-between text-[#8B7355]"><span>Ongkos kirim</span><span>{rp(ongkir)}</span></div>}
            <div className="flex justify-between text-[#5C3D1A] font-bold"><span>Total</span><span>{rp(p.total + ongkir)}</span></div>
            <div className="flex justify-between text-[#1F6B40] font-bold"><span>DP ditransfer</span><span>{rp(p.dp_amount)}</span></div>
            <div className="flex justify-between text-[#5C3D1A] font-bold"><span>{aqiqah ? `Sisa dibayar saat ${p.cara === "antar" ? "diantar" : "diambil"}` : sisa > 0 ? `Pelunasan paling lambat ${batasPelunasan(p.tanggal)}` : "Sisa pembayaran"}</span><span>{rp(sisa)}</span></div>
          </div>
        </div>

        <a href={`https://wa.me/${WA_OUTLET[p.outlet]}?text=${encodeURIComponent(`Halo Yassalam, saya ingin menanyakan ${aqiqah ? "pesanan Aqiqah" : "Pre Order"} ${p.kode} atas nama ${p.nama}.`)}`} target="_blank" rel="noreferrer"
          className="flex items-center justify-center h-14 rounded-xl border-2 border-[#C8973E] text-[#A67B2E] font-bold">Hubungi admin lewat WhatsApp</a>
        <p className="text-xs text-center text-[#8B7355]">Simpan halaman ini untuk mengecek status pesanan Anda.</p>
      </div>
    </div>
  );
}
