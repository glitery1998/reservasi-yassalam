import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "../_po";
import { ambilPesanan } from "../_pesanan";

export const dynamic = "force-dynamic";

/** Status Pre Order untuk pelanggan (lewat token rahasia di link). Bukti transfer tidak ikut dikirim. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const d = await ambilPesanan(token);
  if (!d) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  const { po, items } = d;

  const set = await getSettings([`rekening_bank_${po.outlet}`, `rekening_nomor_${po.outlet}`, `rekening_nama_${po.outlet}`]);
  const pesanan: Record<string, unknown> = { ...po };
  delete pesanan.Id;
  return NextResponse.json({
    pesanan,
    items,
    rekening: {
      bank: set[`rekening_bank_${po.outlet}`] || "",
      nomor: set[`rekening_nomor_${po.outlet}`] || "",
      nama: set[`rekening_nama_${po.outlet}`] || "",
    },
  });
}
