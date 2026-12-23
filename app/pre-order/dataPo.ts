import { supabase } from "../supabase";
import { JADWAL_AWAL, akhirPekan, jadwalDari, kunciJam } from "../jamOperasional";

// Data form Pre Order (menu + aturan jadwal) per outlet. Beranda mulai mengambilnya saat tombol Pre Order ditekan,
// sambil pelanggan memilih outlet, sehingga halaman Pre Order bisa langsung tampil tanpa "Memuat menu…".
// Semua diambil dalam satu putaran ke database (varian & add-on diambil sekaligus lalu disaring per paket).

export type Kategori = { Id: number; nama: string; urutan: number };
export type Paket = { Id: number; nama_paket: string; deskripsi: string; harga: number; kategori_id: number | null; foto_url: string | null; urutan: number; punya_varian: boolean };
export type Opsi = { Id: number; menu_id: number; nama: string; harga_tambahan: number; urutan: number };
// buka/tutup (menit sejak 00:00) = Senin–Kamis, bukaAkhirPekan/tutupAkhirPekan = Jum'at–Minggu (lihat jamOperasional.ts)
export type Aturan = { minHari: number; maxHari: number; buka: number; tutup: number; bukaAkhirPekan: number; tutupAkhirPekan: number; bank: string; nomor: string; namaRek: string };
export type Libur = { tanggal_mulai: string; tanggal_selesai: string; alasan: string | null };
export type DataPo = { kategori: Kategori[]; paket: Paket[]; varian: Opsi[]; addon: Opsi[]; aturan: Aturan; libur: Libur[] };

export function menitDari(jam: string | undefined) {
  const m = /^(\d{1,2})[:.](\d{2})/.exec((jam || "").trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export const ATURAN_AWAL: Aturan = {
  minHari: 1, maxHari: 30,
  buka: menitDari(JADWAL_AWAL.seninKamis.buka)!, tutup: menitDari(JADWAL_AWAL.seninKamis.tutup)!,
  bukaAkhirPekan: menitDari(JADWAL_AWAL.jumatMinggu.buka)!, tutupAkhirPekan: menitDari(JADWAL_AWAL.jumatMinggu.tutup)!,
  bank: "", nomor: "", namaRek: "",
};

/** Jam buka-tutup (menit) untuk tanggal ambil tertentu */
export const jamAmbilPada = (aturan: Aturan, tanggal: string) =>
  tanggal && akhirPekan(tanggal) ? { buka: aturan.bukaAkhirPekan, tutup: aturan.tutupAkhirPekan } : { buka: aturan.buka, tutup: aturan.tutup };

export function todayJakarta() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

async function ambil(outlet: string): Promise<DataPo> {
  const kunci = ["po_min_hari", "po_max_hari", ...kunciJam(outlet), `rekening_bank_${outlet}`, `rekening_nomor_${outlet}`, `rekening_nama_${outlet}`];
  const [kat, pk, set, lb, v, a] = await Promise.all([
    supabase.from("MenuKategori").select("Id, nama, urutan").eq("outlet", outlet).eq("aktif", true).order("urutan"),
    supabase.from("MenuPaket").select("Id, nama_paket, deskripsi, harga, kategori_id, foto_url, urutan, punya_varian").eq("outlet", outlet).eq("aktif", true).order("urutan"),
    supabase.from("AppSettings").select("key, value").in("key", kunci),
    supabase.from("LiburOutlet").select("tanggal_mulai, tanggal_selesai, alasan").eq("outlet", outlet).gte("tanggal_selesai", todayJakarta()),
    supabase.from("MenuVarian").select("Id, menu_id, nama, harga_tambahan, urutan").eq("aktif", true).order("urutan"),
    supabase.from("MenuAddon").select("Id, menu_id, nama, harga_tambahan, urutan").eq("aktif", true).order("urutan"),
  ]);
  // Menu wajib ada; pengaturan, libur, varian & add-on boleh kosong (sama seperti sebelumnya)
  if (kat.error || pk.error) throw new Error("Menu gagal dimuat");

  const s = Object.fromEntries(((set.data || []) as { key: string; value: string }[]).map((r) => [r.key, String(r.value ?? "")]));
  const angka = (x: string | undefined, d: number) => (x !== undefined && x !== "" && Number.isFinite(Number(x)) ? Number(x) : d);
  const jadwal = jadwalDari(s, outlet);
  const paket = (pk.data || []) as Paket[];
  const ids = new Set(paket.map((p) => p.Id));
  return {
    kategori: ((kat.data || []) as Kategori[]).filter((k) => paket.some((p) => p.kategori_id === k.Id)),
    paket,
    varian: ((v.data || []) as Opsi[]).filter((o) => ids.has(o.menu_id)),
    addon: ((a.data || []) as Opsi[]).filter((o) => ids.has(o.menu_id)),
    aturan: {
      minHari: angka(s.po_min_hari, ATURAN_AWAL.minHari),
      maxHari: angka(s.po_max_hari, ATURAN_AWAL.maxHari),
      buka: menitDari(jadwal.seninKamis.buka) ?? ATURAN_AWAL.buka,
      tutup: menitDari(jadwal.seninKamis.tutup) ?? ATURAN_AWAL.tutup,
      bukaAkhirPekan: menitDari(jadwal.jumatMinggu.buka) ?? ATURAN_AWAL.bukaAkhirPekan,
      tutupAkhirPekan: menitDari(jadwal.jumatMinggu.tutup) ?? ATURAN_AWAL.tutupAkhirPekan,
      bank: s[`rekening_bank_${outlet}`] || "",
      nomor: s[`rekening_nomor_${outlet}`] || "",
      namaRek: s[`rekening_nama_${outlet}`] || "",
    },
    libur: (lb.data || []) as Libur[],
  };
}

// Data dipakai ulang paling lama 2 menit, supaya menu/harga yang baru diubah admin tetap cepat terlihat
const SEGAR_MS = 2 * 60 * 1000;
type Simpanan = { waktu: number; janji: Promise<DataPo>; data?: DataPo };
const simpanan = new Map<string, Simpanan>();

/** Mulai ambil data outlet ini (atau pakai yang masih segar). Aman dipanggil berkali-kali. */
export function siapkanDataPo(outlet: string): Promise<DataPo> {
  const ada = simpanan.get(outlet);
  if (ada && Date.now() - ada.waktu < SEGAR_MS) return ada.janji;
  const baru: Simpanan = { waktu: Date.now(), janji: ambil(outlet) };
  baru.janji.then(
    (d) => { baru.data = d; },
    () => { if (simpanan.get(outlet) === baru) simpanan.delete(outlet); }, // gagal: percobaan berikutnya mengambil ulang
  );
  simpanan.set(outlet, baru);
  return baru.janji;
}

/** Data yang sudah selesai diambil dan masih segar, untuk langsung ditampilkan. */
export function dataPoSiap(outlet: string): DataPo | null {
  const ada = simpanan.get(outlet);
  return ada?.data && Date.now() - ada.waktu < SEGAR_MS ? ada.data : null;
}
