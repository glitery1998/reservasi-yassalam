import type { Metadata } from "next";
import { Suspense } from "react";
import HalamanAqiqah from "./Landing";

// Halaman Aqiqah per outlet: /aqiqah?outlet=solo|jogja (dari beranda: Aqiqah → pilih outlet). Tanpa ?outlet tampil pilihan outlet.
// Form pemesanan ada di /aqiqah/pesan?outlet=solo|jogja.
const DESKRIPSI = "Paket aqiqah Yassalam Solo & Yogyakarta: nasi Mandhi, Kabuli & Kabsah dengan daging kambing dari peternakan sendiri, hangtag & stiker nama buah hati. Pesan online, paling lambat H-3.";

export const metadata: Metadata = {
  title: "Aqiqah Yassalam · Paket Aqiqah Solo & Yogyakarta",
  description: DESKRIPSI,
  openGraph: {
    title: "Aqiqah Yassalam · Katalog Aqiqah 2026",
    description: DESKRIPSI,
    images: ["/katalog-aqiqah/katalog-01.jpg"],
  },
};

export default function AqiqahPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1a0f07]" />}>
      <HalamanAqiqah />
    </Suspense>
  );
}
