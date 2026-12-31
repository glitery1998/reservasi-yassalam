import { batasPelunasan } from "../../../../pre-order/aturanBayar";
import { after, NextRequest, NextResponse } from "next/server";
import { OUTLET_LABEL, formatRupiah, formatTanggal, kirimWa, kirimWaBerkas, normalizeWhatsapp, posKeyValid, supabaseAdmin } from "../../../pre-order/_po";
import { namaPdf } from "../../../pre-order/_pdf";
import { denganCatatan } from "../../../_catatanWa";
import { catatanAqiqah } from "../../../../aqiqah/sunnah";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tablet POS menandai Pre Order online DITERIMA setelah PO-nya berhasil dibuat di POS.
 * Body: { id, posOrderId, posOrderRef, oleh, ongkir }. ongkir: pesanan diantar, diisi admin di POS (rupiah). Hanya pesanan yang masih "menunggu" yang bisa diterima.
 */
export async function POST(req: NextRequest) {
  if (!posKeyValid(req.headers.get("x-pos-key"))) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const posOrderId = String(body?.posOrderId || "").slice(0, 64);
  const posOrderRef = String(body?.posOrderRef || "").slice(0, 32);
  const oleh = String(body?.oleh || "").trim().slice(0, 80) || null;
  const ongkir = Math.min(Math.max(Math.round(Number(body?.ongkir) || 0), 0), 10_000_000);
  if (!Number.isInteger(id) || id <= 0 || !posOrderId) return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });

  const isi: Record<string, unknown> = { status: "diterima", pos_order_id: posOrderId, pos_order_ref: posOrderRef || null, diproses_oleh: oleh, diproses_at: new Date().toISOString(), ongkir };
  const simpan = () => supabaseAdmin.from("PreOrder").update(isi).eq("Id", id).eq("status", "menunggu")
    .select("kode, token, outlet, nama, no_whatsapp, tanggal, jam, cara, total, dp_amount, catatan").maybeSingle();
  let { data: po, error } = await simpan();
  // Kolom ongkir belum ada (SQL 02 belum dijalankan): tetap diterima, ongkir hanya masuk WA
  if (error && /ongkir/i.test(error.message)) {
    delete isi.ongkir;
    ({ data: po, error } = await simpan());
  }
  if (error) return NextResponse.json({ error: "Gagal menyimpan" }, { status: 500 });
  if (!po) {
    // Sudah diproses sebelumnya (tablet lain, atau kirim ulang): bukan galat bila PO-nya sama
    const { data: ada } = await supabaseAdmin.from("PreOrder").select("status, pos_order_id").eq("Id", id).maybeSingle();
    if (ada?.status === "diterima" && ada.pos_order_id === posOrderId) return NextResponse.json({ success: true, sudah: true });
    return NextResponse.json({ error: ada ? `Pre Order ini sudah ${ada.status}` : "Pre Order tidak ditemukan" }, { status: 409 });
  }

  const sisa = Math.max(0, po.total + (po.cara === "antar" ? ongkir : 0) - po.dp_amount);
  const pesan =
    `Assalamu'alaikum ${po.nama},\n\nAlhamdulillah, ${catatanAqiqah(po.catatan) ? "Pesanan Aqiqah" : "Pre Order"} *${po.kode}* di Yassalam ${OUTLET_LABEL[po.outlet]} sudah *dikonfirmasi* ✅\n\n` +
    `${po.cara === "antar" ? "Diantar" : "Diambil"}: ${formatTanggal(po.tanggal)}, ${String(po.jam).slice(0, 5)}\n` +
    (po.cara === "antar" ? `Ongkos kirim: ${ongkir > 0 ? formatRupiah(ongkir) : "gratis"}\n` : "") +
    `DP diterima: ${formatRupiah(po.dp_amount)}\n` +
    (sisa > 0 ? `${catatanAqiqah(po.catatan) ? `Sisa dibayar saat ${po.cara === "antar" ? "diantar" : "diambil"}` : `Pelunasan paling lambat ${batasPelunasan(po.tanggal)}`}: ${formatRupiah(sisa)}\n` : `Pesanan sudah lunas.\n`) +
    `\n`;
  const tautan = `Cek status pesanan: ${req.nextUrl.origin}/pre-order/${po.token}\n\nJazakumullah khairan 🙏`;
  const pdf = `${req.nextUrl.origin}/api/pre-order/${po.token}/konfirmasi.pdf`;
  // Berjalan sendiri tanpa ditunggu (tetap terkirim walau koneksi tablet putus), supaya layar kasir tidak menunggu WhatsApp (batas tunggu tablet 15 detik).
  // Bila lampiran PDF ditolak, pelanggan tetap menerima pesan teks berisi tautan PDF-nya.
  const kirimKonfirmasi = async () => {
    const nomor = normalizeWhatsapp(po.no_whatsapp);
    const terkirim = await kirimWaBerkas(nomor, denganCatatan(`${pesan}Rincian lengkap ada di dokumen PDF ini.\n${tautan}`, po.outlet, "po"), pdf, namaPdf(po));
    if (!terkirim) await kirimWa(nomor, denganCatatan(`${pesan}Rincian lengkap (PDF): ${pdf}\n${tautan}`, po.outlet, "po"));
  };
  after(kirimKonfirmasi());

  return NextResponse.json({ success: true });
}
