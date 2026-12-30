// Panduan sunnah aqiqah: hitung hari ke-7 (hari berganti saat Maghrib), jumlah kambing, dan dalil yang ditampilkan.
// Dipakai halaman /aqiqah (browser) dan /api/pre-order (server), jadi tanpa ketergantungan browser.
//
// Dalil diperiksa 29 Des 2026 di en.tohed.com (teks Arab + derajat Al-Albani). Hanya riwayat SAHIH yang ditampilkan.

/** Koordinat outlet untuk menghitung waktu Maghrib */
const KOORDINAT: Record<string, { lat: number; lon: number }> = {
  solo: { lat: -7.5755, lon: 110.8243 },
  jogja: { lat: -7.7956, lon: 110.3695 },
};

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function tambahHari(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function tanggalPanjang(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const keMenit = (jam: string) => {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(jam.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const keJam = (menit: number) => `${String(Math.floor(menit / 60)).padStart(2, "0")}.${String(Math.round(menit % 60)).padStart(2, "0")}`;

/**
 * Perkiraan waktu Maghrib (WIB, menit sejak 00:00) di kota outlet: matahari terbenam (rumus NOAA) + 3 menit ihtiyath.
 * Dicocokkan dengan jadwal Kemenag Surakarta Desember 2026: selisih paling banyak 1 menit.
 */
export function menitMaghrib(tanggal: string, outlet: string) {
  const { lat, lon } = KOORDINAT[outlet] ?? KOORDINAT.solo;
  const d = new Date(tanggal + "T00:00:00Z");
  const hariKe = Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1;
  const g = ((2 * Math.PI) / 365) * (hariKe - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dek = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const r = Math.PI / 180;
  const ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dek)) - Math.tan(lat * r) * Math.tan(dek)) / r;
  const terbenamWib = 720 - 4 * lon - eqt + 4 * ha + 7 * 60;
  return Math.round(terbenamWib + 3);
}

export type HitungAqiqah = {
  /** hari pertama menurut hitungan Islam (lahir setelah Maghrib → hari berikutnya) */
  hariPertama: string;
  hariKetujuh: string;
  setelahMaghrib: boolean;
  /** "17.53" */
  maghrib: string;
  /** lahir dalam ±10 menit dari Maghrib: sarankan mencocokkan dengan jadwal sholat setempat */
  dekatMaghrib: boolean;
};

/** Hari ke-7 aqiqah dari tanggal & jam lahir (WIB). Hari lahir dihitung sebagai hari pertama. */
export function hitungHariKetujuh(tanggalLahir: string, jamLahir: string, outlet: string): HitungAqiqah | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalLahir)) return null;
  const menit = keMenit(jamLahir);
  if (menit === null || menit >= 24 * 60) return null;
  const mg = menitMaghrib(tanggalLahir, outlet);
  const setelahMaghrib = menit >= mg;
  const hariPertama = setelahMaghrib ? tambahHari(tanggalLahir, 1) : tanggalLahir;
  return { hariPertama, hariKetujuh: tambahHari(hariPertama, 6), setelahMaghrib, maghrib: keJam(mg), dekatMaghrib: Math.abs(menit - mg) <= 10 };
}

export type JenisKelamin = "L" | "P";

/** Sunnah: anak laki-laki 2 ekor kambing, perempuan 1 ekor */
export const kambingSunnah = (jk: JenisKelamin) => (jk === "L" ? 2 : 1);

/** "bin" untuk anak laki-laki, "binti" untuk perempuan */
export const binBinti = (jk: JenisKelamin) => (jk === "L" ? "bin" : "binti");

/** Angka ekor yang tertulis di teks ("2 Ekor", "1 Kambing"), atau null. Pecahan ("1/4 Ekor", "0,5 ekor") tidak dihitung. */
export function ekorDariTeks(teks: string | null | undefined) {
  const m = /(?:^|[^\d/.,])(\d+)\s*(ekor|kambing|domba)/i.exec(teks || "");
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 10 ? n : null;
}

/**
 * Jumlah ekor kambing dalam satu porsi paket, dibaca dari nama varian, nama paket, lalu deskripsinya ("Paket Aqiqah 2 Ekor").
 * Paket aqiqah/kambing tanpa angka = 1 ekor; item tambahan di kategori Aqiqah (mis. nasi box, ayam 1/2 ekor) = 0 ekor.
 */
export function ekorPaket(nama: string, deskripsi?: string | null, varianNama?: string | null) {
  return ekorDariTeks(varianNama) ?? ekorDariTeks(nama) ?? (/aqiqah|akikah|aqiqoh|kambing|domba/i.test(nama) ? (ekorDariTeks(deskripsi) ?? 1) : 0);
}

/** SOP Yassalam: pesanan aqiqah paling lambat H-3 sebelum acara (bisa diubah lewat AppSettings aqiqah_min_hari) */
export const AQIQAH_MIN_HARI = 3;

/** Aqiqah tidak dilayani hari Minggu, baik diambil maupun diantar */
export const hariMinggu = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay() === 0;
/** Jam pengambilan & pengantaran Aqiqah (menit sejak 00:00): 10.00–15.00 */
export const JAM_AQIQAH = { buka: 10 * 60, tutup: 15 * 60 };

/** Jumlah terbanyak satu tambahan (mis. Air Mineral) untuk satu paket */
export const MAKS_TAMBAHAN = 500;
/** "50× Air Mineral", atau "50× Air Mineral per paket" bila paketnya lebih dari satu (jumlah tambahan dihitung per paket) */
export const teksTambahan = (nama: string, jumlah: number, jumlahPaket: number) =>
  jumlahPaket > 1 ? `${jumlah}× ${nama} per paket` : `${jumlah}× ${nama}`;

/** Kategori menu POS yang berisi paket aqiqah */
export const kategoriAqiqah = (namaKategori: string) => /aqiqah|akikah|aqiqoh/i.test(namaKategori);

/**
 * Data anak yang dikirim form /aqiqah/pesan dan disimpan di kolom PreOrder.aqiqah (JSON).
 * anakKe & namaOrtuCetak dipakai untuk hangtag, stiker & sertifikat; pesanan lama belum punya keduanya.
 */
export type DataAqiqah = {
  namaAnak: string; jenisKelamin: JenisKelamin; namaAyah: string; namaIbu: string; tanggalLahir: string; jamLahir: string;
  anakKe?: number | null; namaOrtuCetak?: string | null;
};

/** "Putra ke-3" / "Putri ke-1", seperti yang tercetak di hangtag & stiker */
export const teksAnakKe = (jk: JenisKelamin, n: number | null | undefined) => (n ? `${jk === "L" ? "Putra" : "Putri"} ke-${n}` : "");

/** Nama orang tua yang dicetak di hangtag, stiker & sertifikat: isian khusus, atau nama ayah & ibu bila dikosongkan */
export const ortuCetak = (a: Pick<DataAqiqah, "namaAyah" | "namaIbu" | "namaOrtuCetak">) => a.namaOrtuCetak?.trim() || `${a.namaAyah} & ${a.namaIbu}`;

/** Penanda awal kolom catatan: tablet POS menampilkan catatan, jadi data anak langsung terbaca tanpa pembaruan aplikasi POS */
export const PENANDA_AQIQAH = "[AQIQAH]";
export const catatanAqiqah = (catatan: string | null | undefined) => (catatan ?? "").startsWith(PENANDA_AQIQAH);

/** Ringkasan satu baris untuk catatan pesanan & WhatsApp */
export function ringkasanAqiqah(a: DataAqiqah, h: HitungAqiqah) {
  return (
    `${a.namaAnak} ${binBinti(a.jenisKelamin)} ${a.namaAyah} (${a.jenisKelamin === "L" ? "laki-laki" : "perempuan"}${a.anakKe ? `, ${teksAnakKe(a.jenisKelamin, a.anakKe).toLowerCase()}` : ""}), ibu ${a.namaIbu}, ` +
    `lahir ${tanggalPanjang(a.tanggalLahir)} pukul ${a.jamLahir.replace(":", ".")}${h.setelahMaghrib ? " (setelah Maghrib)" : ""}, ` +
    `hari ke-7: ${tanggalPanjang(h.hariKetujuh)}` +
    (a.namaOrtuCetak?.trim() ? `, nama orang tua di hangtag/stiker: ${a.namaOrtuCetak.trim()}` : "")
  );
}

// Ditampilkan hanya saat pelanggan menekan "Lihat dalil": dua hadits sahih yang langsung mendasari dua saran sistem
// (hari ke-7 dan jumlah kambing). Riwayat lain sengaja tidak ditampilkan supaya halaman tetap ringkas.
export type Dalil = { judul: string; arab: string; arti: string; sumber: string; derajat: string };

export const DALIL: Dalil[] = [
  {
    judul: "Hari ke-7",
    arab: "كُلُّ غُلَامٍ رَهِينَةٌ بِعَقِيقَتِهِ تُذْبَحُ عَنْهُ يَوْمَ سَابِعِهِ وَيُحْلَقُ وَيُسَمَّى",
    arti: "Setiap anak tergadai dengan aqiqahnya; disembelihkan untuknya pada hari ketujuh, dicukur rambutnya, dan diberi nama.",
    sumber: "HR. Abu Dawud no. 2838",
    derajat: "Sahih",
  },
  {
    judul: "Jumlah kambing",
    arab: "عَنِ الْغُلَامِ شَاتَانِ مُكَافِئَتَانِ وَعَنِ الْجَارِيَةِ شَاةٌ",
    arti: "Untuk anak laki-laki dua ekor kambing yang sepadan, dan untuk anak perempuan satu ekor.",
    sumber: "HR. Abu Dawud no. 2834",
    derajat: "Sahih",
  },
];
