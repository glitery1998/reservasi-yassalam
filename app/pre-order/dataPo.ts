import { supabasePublik as supabase } from "../supabase";
import { JADWAL_AWAL, akhirPekan, jadwalDari, kunciJam } from "../jamOperasional";
import { AQIQAH_MIN_HARI, kategoriAqiqah } from "../aqiqah/sunnah";

// Data form Pre Order (menu + aturan jadwal) per outlet. Beranda mulai mengambilnya saat tombol Pre Order ditekan,
// sambil pelanggan memilih outlet, sehingga halaman Pre Order bisa langsung tampil tanpa "Memuat menu…".
// Semua diambil dalam satu putaran ke database (varian & add-on diambil sekaligus lalu disaring per paket).
// Kategori bernama "Aqiqah" (dibuat di backoffice POS) hanya tampil di halaman /aqiqah, tidak di menu Pre Order.

export type Kategori = { Id: number; nama: string; urutan: number };
export type Paket = { Id: number; nama_paket: string; deskripsi: string; harga: number; kategori_id: number | null; foto_url: string | null; urutan: number; punya_varian: boolean };
// grup: null = varian utama; berisi nama grup = pilihan wajib tambahan (mis. "Variant Nasi Aqiqah"), wajib dipilih satu per grup
export type Opsi = { Id: number; menu_id: number; nama: string; harga_tambahan: number; urutan: number; grup?: string | null };
// buka/tutup (menit sejak 00:00) = Senin–Kamis, bukaAkhirPekan/tutupAkhirPekan = Jum'at–Minggu (lihat jamOperasional.ts)
export type Aturan = { minHari: number; maxHari: number; buka: number; tutup: number; bukaAkhirPekan: number; tutupAkhirPekan: number; bank: string; nomor: string; namaRek: string };
export type Libur = { tanggal_mulai: string; tanggal_selesai: string; alasan: string | null };
// aqiqah: paket dari kategori Aqiqah + batas tanggal acara (aqiqah_min_hari bila kosong = H-3 sesuai SOP; aqiqah_max_hari bila kosong ikut Pre Order)
export type DataAqiqahMenu = { kategori: Kategori[]; paket: Paket[]; minHari: number; maxHari: number };
export type DataPo = { kategori: Kategori[]; paket: Paket[]; varian: Opsi[]; addon: Opsi[]; aturan: Aturan; libur: Libur[]; aqiqah: DataAqiqahMenu };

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

/** Varian aktif; kolom grup belum ada (SQL 04 belum dijalankan): dibaca tanpa kolom itu */
async function ambilVarian() {
  const r = await supabase.from("MenuVarian").select("Id, menu_id, nama, harga_tambahan, urutan, grup").eq("aktif", true).order("urutan");
  if (!r.error || !/grup/i.test(r.error.message)) return r;
  return supabase.from("MenuVarian").select("Id, menu_id, nama, harga_tambahan, urutan").eq("aktif", true).order("urutan");
}

/** Pilihan satu menu: varian utama + grup pilihan wajib tambahan (urut seperti datang) */
export function pilihanPaket(varian: Opsi[], menuId: number) {
  const milik = varian.filter((v) => v.menu_id === menuId);
  const grup: { nama: string; opsi: Opsi[] }[] = [];
  for (const v of milik) {
    if (!v.grup) continue;
    const g = grup.find((x) => x.nama === v.grup);
    if (g) g.opsi.push(v);
    else grup.push({ nama: v.grup, opsi: [v] });
  }
  return { utama: milik.filter((v) => !v.grup), grup };
}

/** Harga termurah satu menu (harga dasar + pilihan wajib termurah), untuk label "mulai Rp …" */
export function hargaMulai(p: Paket, varian: Opsi[]) {
  const { utama, grup } = pilihanPaket(varian, p.Id);
  const min = (o: Opsi[]) => (o.length > 0 ? Math.min(...o.map((x) => x.harga_tambahan)) : 0);
  return p.harga + min(utama) + grup.reduce((s, g) => s + min(g.opsi), 0);
}

async function ambil(outlet: string): Promise<DataPo> {
  const kunci = ["po_min_hari", "po_max_hari", "aqiqah_min_hari", "aqiqah_max_hari", ...kunciJam(outlet), `rekening_bank_${outlet}`, `rekening_nomor_${outlet}`, `rekening_nama_${outlet}`];
  const [kat, pk, set, lb, v, a] = await Promise.all([
    supabase.from("MenuKategori").select("Id, nama, urutan").eq("outlet", outlet).eq("aktif", true).order("urutan"),
    supabase.from("MenuPaket").select("Id, nama_paket, deskripsi, harga, kategori_id, foto_url, urutan, punya_varian").eq("outlet", outlet).eq("aktif", true).order("urutan"),
    supabase.from("AppSettings").select("key, value").in("key", kunci),
    supabase.from("LiburOutlet").select("tanggal_mulai, tanggal_selesai, alasan").eq("outlet", outlet).gte("tanggal_selesai", todayJakarta()),
    ambilVarian(),
    supabase.from("MenuAddon").select("Id, menu_id, nama, harga_tambahan, urutan").eq("aktif", true).order("urutan"),
  ]);
  // Menu wajib ada; pengaturan, libur, varian & add-on boleh kosong (sama seperti sebelumnya)
  if (kat.error || pk.error) throw new Error("Menu gagal dimuat");

  const s = Object.fromEntries(((set.data || []) as { key: string; value: string }[]).map((r) => [r.key, String(r.value ?? "")]));
  const angka = (x: string | undefined, d: number) => (x !== undefined && x !== "" && Number.isFinite(Number(x)) ? Number(x) : d);
  const jadwal = jadwalDari(s, outlet);
  const semuaPaket = (pk.data || []) as Paket[];
  const ids = new Set(semuaPaket.map((p) => p.Id));
  const semuaKategori = ((kat.data || []) as Kategori[]).filter((k) => semuaPaket.some((p) => p.kategori_id === k.Id));
  const idAqiqah = new Set(semuaKategori.filter((k) => kategoriAqiqah(k.nama)).map((k) => k.Id));
  const diAqiqah = (p: Paket) => p.kategori_id !== null && idAqiqah.has(p.kategori_id);
  const minHari = angka(s.po_min_hari, ATURAN_AWAL.minHari);
  const maxHari = angka(s.po_max_hari, ATURAN_AWAL.maxHari);
  return {
    kategori: semuaKategori.filter((k) => !idAqiqah.has(k.Id)),
    paket: semuaPaket.filter((p) => !diAqiqah(p)),
    varian: ((v.data || []) as Opsi[]).filter((o) => ids.has(o.menu_id)),
    addon: ((a.data || []) as Opsi[]).filter((o) => ids.has(o.menu_id)),
    aturan: {
      minHari,
      maxHari,
      buka: menitDari(jadwal.seninKamis.buka) ?? ATURAN_AWAL.buka,
      tutup: menitDari(jadwal.seninKamis.tutup) ?? ATURAN_AWAL.tutup,
      bukaAkhirPekan: menitDari(jadwal.jumatMinggu.buka) ?? ATURAN_AWAL.bukaAkhirPekan,
      tutupAkhirPekan: menitDari(jadwal.jumatMinggu.tutup) ?? ATURAN_AWAL.tutupAkhirPekan,
      bank: s[`rekening_bank_${outlet}`] || "",
      nomor: s[`rekening_nomor_${outlet}`] || "",
      namaRek: s[`rekening_nama_${outlet}`] || "",
    },
    libur: (lb.data || []) as Libur[],
    aqiqah: {
      kategori: semuaKategori.filter((k) => idAqiqah.has(k.Id)),
      paket: semuaPaket.filter(diAqiqah),
      minHari: angka(s.aqiqah_min_hari, AQIQAH_MIN_HARI),
      maxHari: angka(s.aqiqah_max_hari, maxHari),
    },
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
