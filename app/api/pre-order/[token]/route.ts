import { NextRequest, NextResponse } from "next/server";
import { getSettings, supabaseAdmin } from "../_po";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Status Pre Order untuk pelanggan (lewat token rahasia di link). Bukti transfer tidak ikut dikirim. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!UUID_RE.test(token)) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });

  const { data: po } = await supabaseAdmin.from("PreOrder")
    .select("Id, kode, outlet, nama, tanggal, jam, cara, alamat, catatan, subtotal, pajak, total, dp_amount, nama_pengirim, status, alasan_tolak, created_at")
    .eq("token", token).maybeSingle();
  if (!po) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });

  const { data: items } = await supabaseAdmin.from("PreOrderItem")
    .select("nama, varian_nama, addon_nama, jumlah, harga_satuan, subtotal, catatan")
    .eq("preorder_id", po.Id).order("Id");

  const set = await getSettings([`rekening_bank_${po.outlet}`, `rekening_nomor_${po.outlet}`, `rekening_nama_${po.outlet}`]);
  const pesanan: Record<string, unknown> = { ...po };
  delete pesanan.Id;
  return NextResponse.json({
    pesanan,
    items: items || [],
    rekening: {
      bank: set[`rekening_bank_${po.outlet}`] || "",
      nomor: set[`rekening_nomor_${po.outlet}`] || "",
      nama: set[`rekening_nama_${po.outlet}`] || "",
    },
  });
}
