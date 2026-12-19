import { NextRequest, NextResponse } from "next/server";
import { BUCKET } from "../../_bukti";
import { addDays, posKeyValid, supabaseAdmin, todayJakarta } from "../../pre-order/_po";

export const dynamic = "force-dynamic";

type Row = {
  Id: number; kode: string; outlet: string; nama: string; no_whatsapp: string; tanggal: string; jam: string; cara: string;
  alamat: string | null; catatan: string | null; subtotal: number; pajak: number; total: number; dp_amount: number;
  nama_pengirim: string; bukti_transfer: string; status: string; alasan_tolak: string | null; pos_order_id: string | null;
  pos_order_ref: string | null; diproses_oleh: string | null; diproses_at: string | null; created_at: string;
};

/**
 * Daftar Pre Order online untuk tablet POS.
 * ?outlet=solo|jogja  &status=menunggu (default) | riwayat (diterima/ditolak 14 hari terakhir)
 * Foto bukti transfer dikirim sebagai tautan sementara (10 menit), bucket-nya tetap privat.
 */
export async function GET(req: NextRequest) {
  if (!posKeyValid(req.headers.get("x-pos-key"))) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  const outlet = req.nextUrl.searchParams.get("outlet");
  if (outlet !== "solo" && outlet !== "jogja") return NextResponse.json({ error: "Outlet tidak valid" }, { status: 400 });
  const status = req.nextUrl.searchParams.get("status") === "riwayat" ? "riwayat" : "menunggu";

  let q = supabaseAdmin.from("PreOrder")
    .select("Id, kode, outlet, nama, no_whatsapp, tanggal, jam, cara, alamat, catatan, subtotal, pajak, total, dp_amount, nama_pengirim, bukti_transfer, status, alasan_tolak, pos_order_id, pos_order_ref, diproses_oleh, diproses_at, created_at")
    .eq("outlet", outlet);
  if (status === "menunggu") q = q.eq("status", "menunggu").order("created_at", { ascending: true });
  else q = q.in("status", ["diterima", "ditolak"]).gte("created_at", addDays(todayJakarta(), -14)).order("diproses_at", { ascending: false });
  const { data, error } = await q.limit(100);
  if (error) return NextResponse.json({ error: "Gagal mengambil Pre Order" }, { status: 500 });
  const rows = (data || []) as Row[];
  if (rows.length === 0) return NextResponse.json({ preorders: [] });

  const { data: itemData } = await supabaseAdmin.from("PreOrderItem")
    .select("preorder_id, menu_id, nama, varian_nama, addon_nama, pos_menu_id, pos_varian_id, pos_addon_ids, jumlah, harga_satuan, subtotal, catatan")
    .in("preorder_id", rows.map((r) => r.Id)).order("Id");
  const items = itemData || [];

  const { data: signed } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(rows.map((r) => r.bukti_transfer), 600);
  const urlBukti = new Map((signed || []).map((s) => [s.path, s.signedUrl]));

  return NextResponse.json({
    preorders: rows.map((r) => {
      const { bukti_transfer, ...rest } = r;
      return {
        ...rest,
        id: r.Id,
        bukti_url: urlBukti.get(bukti_transfer) ?? null,
        items: items.filter((i) => i.preorder_id === r.Id),
      };
    }),
  });
}
