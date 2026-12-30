import type { Metadata } from "next";
import { Suspense } from "react";
import HalamanPreOrder from "./Landing";
import { pola } from "../aqiqah/katalog";

// Halaman awal Pre Order per outlet: /pre-order?outlet=solo|jogja (dari beranda: Pre Order → pilih outlet). Tanpa ?outlet
// tampil pilihan outlet. Form pemesanan ada di /pre-order/pesan?outlet=solo|jogja, status pesanan di /pre-order/<token>.
const DESKRIPSI = "Pre Order hidangan khas Timur Tengah Yassalam Solo & Yogyakarta: nasi Mandhi, Kabsah & Kabuli, paket Family, shawarma, dessert, dan minuman. Pilih jadwal, ambil di outlet atau diantar.";

export const metadata: Metadata = {
  title: "Pre Order Yassalam · Solo & Yogyakarta",
  description: DESKRIPSI,
  openGraph: { title: "Pre Order Yassalam", description: DESKRIPSI, images: ["/menu/menu-05.jpg"] },
};

export default function PreOrderPage() {
  return (
    <Suspense
      // Layar tunggu: latar yang sama dengan beranda, supaya perpindahan tidak terlihat kosong/berkedip
      fallback={
        <div className="relative min-h-screen bg-gradient-to-br from-[#2a1a0e] via-[#3a2415] to-[#1a0f07]">
          <div className="absolute inset-0 opacity-[0.22]" style={pola} />
        </div>
      }
    >
      <HalamanPreOrder />
    </Suspense>
  );
}
