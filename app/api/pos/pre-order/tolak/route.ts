import { NextRequest, NextResponse } from "next/server";
import { OUTLET_LABEL, kirimWa, normalizeWhatsapp, posKeyValid, supabaseAdmin } from "../../../pre-order/_po";
import { denganCatatan } from "../../../_catatanWa";
import { catatanAqiqah } from "../../../../aqiqah/sunnah";

export const dynamic = "force-dynamic";

/** Tablet POS menolak Pre Order online. Body: { id, alasan, oleh }. Pelanggan diberi tahu lewat WhatsApp. */
export async function POST(req: NextRequest) {
  if (!posKeyValid(req.headers.get("x-pos-key"))) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const alasan = String(body?.alasan || "").trim().slice(0, 300);
  const oleh = String(body?.oleh || "").trim().slice(0, 80) || null;
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });
  if (alasan.length < 3) return NextResponse.json({ error: "Tulis alasan penolakan" }, { status: 400 });

  const { data: po, error } = await supabaseAdmin.from("PreOrder")
    .update({ status: "ditolak", alasan_tolak: alasan, diproses_oleh: oleh, diproses_at: new Date().toISOString() })
    .eq("Id", id).eq("status", "menunggu")
    .select("kode, token, outlet, nama, no_whatsapp, catatan").maybeSingle();
  if (error) return NextResponse.json({ error: "Gagal menyimpan" }, { status: 500 });
  if (!po) return NextResponse.json({ error: "Pre Order ini sudah diproses atau tidak ditemukan" }, { status: 409 });

  const pesan =
    `Assalamu'alaikum ${po.nama},\n\nMohon maaf, ${catatanAqiqah(po.catatan) ? "Pesanan Aqiqah" : "Pre Order"} *${po.kode}* di Yassalam ${OUTLET_LABEL[po.outlet]} *belum dapat kami proses*.\n\n` +
    `Alasan: ${alasan}\n\nSilakan hubungi CS outlet melalui nomor di bawah untuk dibantu lebih lanjut, termasuk pengembalian DP bila sudah ditransfer.\n\n` +
    `Detail pesanan: ${req.nextUrl.origin}/pre-order/${po.token}`;
  await kirimWa(normalizeWhatsapp(po.no_whatsapp), denganCatatan(pesan, po.outlet, "po"));

  return NextResponse.json({ success: true });
}
