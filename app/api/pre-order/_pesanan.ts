import { supabaseAdmin } from "./_po";
import type { DataAqiqah } from "../../aqiqah/sunnah";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PesananPo = {
  Id: number; kode: string; outlet: string; nama: string; tanggal: string; jam: string; cara: string; alamat: string | null; catatan: string | null;
  subtotal: number; pajak: number; ongkir?: number; total: number; dp_amount: number; nama_pengirim: string; status: string; alasan_tolak: string | null;
  created_at: string; diproses_at: string | null; jenis?: string; aqiqah?: (DataAqiqah & { hari_ketujuh?: string; setelah_maghrib?: boolean }) | null;
};
export type ItemPo = { nama: string; varian_nama: string | null; addon_nama: string[]; jumlah: number; harga_satuan: number; subtotal: number; catatan: string | null };

/** Pesanan beserta isinya lewat token rahasia (halaman status & PDF). Bukti transfer dan nomor WA tidak ikut diambil. */
export async function ambilPesanan(token: string): Promise<{ po: PesananPo; items: ItemPo[] } | null> {
  if (!UUID_RE.test(token)) return null;
  const KOLOM = "Id, kode, outlet, nama, tanggal, jam, cara, alamat, catatan, subtotal, pajak, total, dp_amount, nama_pengirim, status, alasan_tolak, created_at, diproses_at";
  // Kolom tambahan dicoba bertahap: jenis & aqiqah (SQL 03) dan ongkir (SQL 02) mungkin belum dijalankan
  let po: PesananPo | null = null;
  for (const tambahan of [", ongkir, jenis, aqiqah", ", ongkir", ""]) {
    const r = await supabaseAdmin.from("PreOrder").select(KOLOM + tambahan).eq("token", token).maybeSingle();
    po = r.data as unknown as PesananPo | null;
    if (!r.error || !/ongkir|jenis|aqiqah/i.test(r.error.message)) break;
  }
  if (!po) return null;
  const { data: items } = await supabaseAdmin.from("PreOrderItem")
    .select("nama, varian_nama, addon_nama, jumlah, harga_satuan, subtotal, catatan")
    .eq("preorder_id", po.Id).order("Id");
  return { po, items: (items || []) as ItemPo[] };
}
