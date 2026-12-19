import { NextRequest, NextResponse } from "next/server";
import { OUTLET_LABEL, formatRupiah, formatTanggal, kirimWa, normalizeWhatsapp, posKeyValid, supabaseAdmin } from "../../../pre-order/_po";

export const dynamic = "force-dynamic";

/**
 * Tablet POS menandai Pre Order online DITERIMA setelah PO-nya berhasil dibuat di POS.
 * Body: { id, posOrderId, posOrderRef, oleh }. Hanya pesanan yang masih "menunggu" yang bisa diterima.
 */
export async function POST(req: NextRequest) {
  if (!posKeyValid(req.headers.get("x-pos-key"))) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const posOrderId = String(body?.posOrderId || "").slice(0, 64);
  const posOrderRef = String(body?.posOrderRef || "").slice(0, 32);
  const oleh = String(body?.oleh || "").trim().slice(0, 80) || null;
  if (!Number.isInteger(id) || id <= 0 || !posOrderId) return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });

  const { data: po, error } = await supabaseAdmin.from("PreOrder")
    .update({ status: "diterima", pos_order_id: posOrderId, pos_order_ref: posOrderRef || null, diproses_oleh: oleh, diproses_at: new Date().toISOString() })
    .eq("Id", id).eq("status", "menunggu")
    .select("kode, token, outlet, nama, no_whatsapp, tanggal, jam, cara, total, dp_amount").maybeSingle();
  if (error) return NextResponse.json({ error: "Gagal menyimpan" }, { status: 500 });
  if (!po) {
    // Sudah diproses sebelumnya (tablet lain, atau kirim ulang): bukan galat bila PO-nya sama
    const { data: ada } = await supabaseAdmin.from("PreOrder").select("status, pos_order_id").eq("Id", id).maybeSingle();
    if (ada?.status === "diterima" && ada.pos_order_id === posOrderId) return NextResponse.json({ success: true, sudah: true });
    return NextResponse.json({ error: ada ? `Pre Order ini sudah ${ada.status}` : "Pre Order tidak ditemukan" }, { status: 409 });
  }

  const sisa = Math.max(0, po.total - po.dp_amount);
  const pesan =
    `Assalamu'alaikum ${po.nama},\n\nAlhamdulillah, Pre Order *${po.kode}* di Yassalam ${OUTLET_LABEL[po.outlet]} sudah *dikonfirmasi* ✅\n\n` +
    `${po.cara === "antar" ? "Diantar" : "Diambil"}: ${formatTanggal(po.tanggal)}, ${String(po.jam).slice(0, 5)}\n` +
    `DP diterima: ${formatRupiah(po.dp_amount)}\n` +
    (sisa > 0 ? `Sisa dibayar saat ${po.cara === "antar" ? "diantar" : "diambil"}: ${formatRupiah(sisa)}\n` : `Pesanan sudah lunas.\n`) +
    (po.cara === "antar" ? `\nOngkos kirim akan dikonfirmasi admin.\n` : "") +
    `\nDetail pesanan: ${req.nextUrl.origin}/pre-order/${po.token}\n\nJazakumullah khairan 🙏`;
  await kirimWa(normalizeWhatsapp(po.no_whatsapp), pesan);

  return NextResponse.json({ success: true });
}
