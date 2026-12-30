import { NextRequest, NextResponse } from "next/server";
import { ambilPesanan } from "../../_pesanan";
import { buatPdfPesanan, namaPdf } from "../../_pdf";

export const dynamic = "force-dynamic";

/** PDF pesanan lewat token rahasia (sama dengan halaman status). Dibuka pelanggan dan diambil Fonnte untuk dilampirkan ke WhatsApp. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const d = await ambilPesanan(token);
  if (!d) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  return new NextResponse(buatPdfPesanan(d.po, d.items), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${namaPdf(d.po)}"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
