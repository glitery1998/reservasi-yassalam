// Isi halaman depan Aqiqah (/aqiqah): paket, harga & urutan halaman sesuai PDF "KATALOG AQIQAH YASSALAM 2026".
// Harga di sini hanya untuk informasi; harga yang ditagih tetap dari backoffice POS (form /aqiqah/pesan).
// Gambar ada di public/katalog-aqiqah: <nama>.webp (lebar 1000 px) dan, untuk halaman katalog, <nama>-600.webp.

export const OUTLET_LABEL: Record<string, string> = { solo: "Solo", jogja: "Yogyakarta" };
// Nomor CS Pre Order per outlet (sama dengan app/api/_catatanWa.ts): Aqiqah memakai nomor PO outlet masing-masing
// (tombol WA, Chat CS & form). Nomor reservasi tidak dipakai di halaman Aqiqah.
export const WA_CS: Record<string, string> = { solo: "62818597103", jogja: "6281222666050" };
export const outletValid = (o: string | null): "solo" | "jogja" | null => (o === "solo" || o === "jogja" ? o : null);

export const PACK = [50, 60, 70] as const;

export type PaketKatalog = { id: string; nama: string; beras: "Beras Lokal" | "Beras Basmati"; badge?: string; harga: [number, number, number]; isi: string[]; catatan?: string };

const TAMBAHAN_REGULAR = "Tambahan: Mineral 300 ml + Buah Rp 10.000";

// Urut dari harga termurah, isi sesuai poster tiap paket
export const PAKET: PaketKatalog[] = [
  { id: "reguler-lokal", nama: "Aqiqah Regular Package", beras: "Beras Lokal", harga: [3500000, 4000000, 4500000],
    isi: ["Nasi Kabuli / Kabsah beras lokal", "Daging Kambing", "Packaging Thinwall", "Include stiker nama bayi dan doa aqiqah", "Acar + Sambal + Garlic Mayo", "Alat Makan", "Olahan sambal goreng / krengsengan (pilih salah satu)"], catatan: TAMBAHAN_REGULAR },
  { id: "zen", nama: "Zen Package", beras: "Beras Lokal", harga: [3850000, 4450000, 4950000],
    isi: ["Nasi Kabuli / Kabsah beras lokal", "Daging Kambing", "Acar + Sambal + Garlic Mayo", "Emping / Kerupuk Udang", "Exclusive Packaging + Alat Makan", "Krengsengan / sambel goreng (pilih salah satu)", "Hangtag Nama Bayi dan Doa Aqiqah"] },
  { id: "reguler-basmati", nama: "Aqiqah Regular Package", beras: "Beras Basmati", harga: [3900000, 4400000, 5000000],
    isi: ["Nasi Mandhi / Kabuli / Kabsah beras basmati", "Daging Kambing", "Packaging Thinwall", "Include stiker nama bayi dan doa aqiqah", "Acar + Sambal + Garlic Mayo", "Alat Makan", "Olahan sambal goreng / krengsengan (pilih salah satu)"], catatan: TAMBAHAN_REGULAR },
  { id: "mumtaz", nama: "Mumtaz Package", beras: "Beras Lokal", badge: "Tumpeng mini", harga: [4200000, 4900000, 5600000],
    isi: ["Nasi Kabuli / Kabsah beras lokal (tumpeng mini)", "Daging Kambing", "Acar + Sambal", "Emping / Kerupuk Udang", "Exclusive Packaging + Alat Makan", "Hangtag Nama Bayi dan Doa Aqiqah", "Krengsengan / sambel goreng (pilih salah satu)"], catatan: "*Khusus tumpeng hanya bisa menggunakan beras lokal" },
  { id: "laziz", nama: "Laziz Package", beras: "Beras Basmati", harga: [4300000, 5000000, 5700000],
    isi: ["Nasi Mandhi / Kabuli / Kabsah beras basmati", "Daging Kambing", "Acar + Sambal + Garlic Mayo", "Exclusive Packaging + Alat Makan", "Krengsengan / sambel goreng (pilih salah satu)", "Hangtag Nama Bayi dan Doa Aqiqah"] },
  { id: "exclusive", nama: "Yassalam Exclusive Package", beras: "Beras Basmati", harga: [5400000, 6400000, 7400000],
    isi: ["Nasi Mandhi / Kabuli / Kabsah beras basmati", "Daging Kambing", "Acar + Sambal + Garlic Mayo", "Air Mineral 330 ml", "Buah Apel Fuji", "Exclusive Packaging (include nampan personal)", "Hangtag Nama Bayi & Doa Aqiqah + Alat Makan", "Krengsengan / sambel goreng (pilih salah satu)"] },
];

/** Paket katalog dari nama paket di POS ("Aqiqah Reguler Package Lokal" → reguler-lokal); undefined bila bukan salah satu paket katalog */
export function paketDariNama(nama: string): PaketKatalog | undefined {
  const id = /regul/i.test(nama) ? (/basmati/i.test(nama) ? "reguler-basmati" : "reguler-lokal") : /zen|mumtaz|laziz|exclusive/i.exec(nama)?.[0].toLowerCase();
  return PAKET.find((p) => p.id === id);
}

export const HARGA_MULAI = Math.min(...PAKET.map((p) => p.harga[0]));

/** [nama berkas, judul]: 15 halaman, urutan sama dengan PDF (hal. 4, 6, 8, 10, 12, 14 = poster paket) */
export type HalamanKatalog = [string, string];
export const KATALOG: HalamanKatalog[] = [
  ["katalog-01", "Sampul"], ["katalog-02", "Aqiqah Yassalam"], ["katalog-03", "Amanah · Sesuai Syari’at · Berkualitas"],
  ["paket-zen", "Zen Package · Beras Lokal"], ["katalog-05", "Nasi Kabsah & Nasi Kabuli"],
  ["paket-mumtaz", "Mumtaz Package · Beras Lokal"], ["katalog-07", "Nasi Kabuli & Nasi Kabsah"],
  ["paket-laziz", "Laziz Package · Beras Basmati"], ["katalog-09", "Nasi Kabuli & Nasi Kabsah"],
  ["paket-exclusive", "Yassalam Exclusive Package · Beras Basmati"], ["katalog-11", "Kemasan Opsi 2 & Opsi 3"],
  ["paket-reguler-lokal", "Aqiqah Regular Package · Beras Lokal"], ["katalog-13", "Paket Regular (thinwall)"],
  ["paket-reguler-basmati", "Aqiqah Regular Package · Beras Basmati"], ["katalog-15", "Paket Regular (thinwall)"],
];

export const fotoKatalog = (f: string) => `/katalog-aqiqah/${f}.webp`;
/** srcSet halaman katalog: 600 px untuk tampilan kecil, 1000 px untuk layar besar / penampil */
export const srcSetKatalog = (f: string) => `/katalog-aqiqah/${f}-600.webp 600w, /katalog-aqiqah/${f}.webp 1000w`;

/** Desain hangtag, stiker & sertifikat (nama contoh sudah diganti teks "Nama Lengkap Ananda") */
export const DESAIN = [
  { kunci: "hangtag", berkas: "hangtag", judul: "Hangtag (depan & belakang)" },
  { kunci: "stiker", berkas: "stiker", judul: "Stiker tutup thinwall" },
  { kunci: "sertifikat", berkas: "sertifikat", judul: "Sertifikat aqiqah" },
  { kunci: "dus", berkas: "stiker-dus", judul: "Stiker dus" },
] as const;
export const fotoDesain = (berkas: string, jk: "L" | "P") => `/katalog-aqiqah/${berkas}-${jk === "L" ? "laki" : "perempuan"}.webp`;

/** Pola latar gelap (sama dengan beranda) */
const POLA = "url(\"data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M40 10L50 25H30L40 10ZM40 70L30 55H50L40 70ZM10 40L25 30V50L10 40ZM70 40L55 50V30L70 40Z' fill='%23C8973E'/%3E%3Ccircle cx='40' cy='40' r='8' fill='none' stroke='%23C8973E' stroke-width='1'/%3E%3C/svg%3E\")";
export const pola = { backgroundImage: POLA, backgroundSize: "80px 80px" };
