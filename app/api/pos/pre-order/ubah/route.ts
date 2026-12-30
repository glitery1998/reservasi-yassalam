import { NextRequest, NextResponse } from "next/server";
import { posKeyValid, supabaseAdmin } from "../../../pre-order/_po";

export const dynamic = "force-dynamic";

/**
 * Jadwal, cara terima, alamat, atau ongkir PO diubah di tablet POS setelah diterima: halaman status dan PDF pelanggan ikut berubah.
 * Body: { posOrderId, tanggal, jam, cara, alamat, ongkir }. terhubung: false = PO itu tidak berasal dari website (bukan galat).
 */
export async function POST(req: NextRequest) {
  if (!posKeyValid(req.headers.get("x-pos-key"))) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const posOrderId = String(body?.posOrderId || "").slice(0, 64);
  const tanggal = String(body?.tanggal || "");
  const jam = String(body?.jam || "");
  const cara = body?.cara;
  const alamat = String(body?.alamat || "").trim().slice(0, 400);
  const ongkir = Math.min(Math.max(Math.round(Number(body?.ongkir) || 0), 0), 10_000_000);
  if (!posOrderId || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(jam) || (cara !== "ambil" && cara !== "antar") || (cara === "antar" && !alamat)) {
    return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });
  }
  const antar = cara === "antar";
  const { data, error } = await supabaseAdmin.from("PreOrder")
    .update({ tanggal, jam, cara, alamat: antar ? alamat : null, ongkir: antar ? ongkir : 0 })
    .eq("pos_order_id", posOrderId).eq("status", "diterima").select("Id");
  if (error) return NextResponse.json({ error: "Gagal menyimpan" }, { status: 500 });
  return NextResponse.json({ success: true, terhubung: (data || []).length > 0 });
}
