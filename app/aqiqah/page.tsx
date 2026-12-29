import type { Metadata } from "next";
import Landing from "./Landing";

// Halaman depan Aqiqah. Form pemesanan ada di /aqiqah/pesan?outlet=solo|jogja
// (link lama /aqiqah?outlet=… dialihkan ke sana, lihat next.config.ts).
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
  return <Landing />;
}
