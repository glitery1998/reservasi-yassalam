import { NextRequest, NextResponse } from "next/server";
import { hapusBukti, simpanBukti } from "../_bukti";
import { denganCatatan } from "../_catatanWa";
import { LABEL_HARI, jadwalDari, jamPadaTanggal, kelompokHari, kunciJam } from "../../jamOperasional";
import {
  OUTLET_LABEL, addDays, formatRupiah, formatTanggal, getSettings, kirimWa, menitDari,
  normalizeWhatsapp, supabaseAdmin, todayJakarta,
} from "./_po";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

type ItemIn = { menuId: number; varianId: number | null; addonIds: number[]; jumlah: number; catatan?: string };
type Paket = { Id: number; nama_paket: string; harga: number; outlet: string; aktif: boolean; punya_varian: boolean; pos_id: string | null };
type Opsi = { Id: number; menu_id: number; nama: string; harga_tambahan: number; aktif: boolean; pos_id: string | null };

const optionIdOf = (posId: string | null) => (posId ? posId.split(":").pop() ?? null : null);
const teks = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/**
 * Simpan Pre Order dari website. Harga dan batas DP dihitung ulang di SERVER dari tabel menu. Pre-Order tanpa pajak (sama seperti di POS),
 * bukan dari angka yang dikirim browser.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  if (!form) return fail("Data tidak valid");

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(String(form.get("data") || ""));
  } catch {
    return fail("Data tidak valid");
  }
  const file = form.get("file");

  const outlet = String(body.outlet || "");
  const nama = teks(body.nama, 100);
  const noWhatsapp = String(body.noWhatsapp || "").replace(/[^0-9]/g, "");
  const tanggal = String(body.tanggal || "");
  const jam = String(body.jam || "");
  const cara = String(body.cara || "");
  const alamat = teks(body.alamat, 400) || null;
  const catatan = teks(body.catatan, 500) || null;
  const namaPengirim = teks(body.namaPengirim, 100);
  const dpAmount = Math.round(Number(body.dpAmount));
  const itemsIn = Array.isArray(body.items) ? (body.items as ItemIn[]) : [];

  if (outlet !== "solo" && outlet !== "jogja") return fail("Outlet tidak valid");
  if (nama.length < 2) return fail("Nama pemesan wajib diisi");
  if (!/^[0-9]{10,15}$/.test(noWhatsapp)) return fail("No. WhatsApp harus 10–15 digit angka");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return fail("Tanggal ambil tidak valid");
  if (!/^\d{2}:\d{2}$/.test(jam)) return fail("Jam ambil tidak valid");
  if (cara !== "ambil" && cara !== "antar") return fail("Pilih diambil atau diantar");
  if (cara === "antar" && (!alamat || alamat.length < 10)) return fail("Alamat pengantaran wajib diisi lengkap");
  if (namaPengirim.length < 2) return fail("Nama pengirim transfer wajib diisi");
  if (itemsIn.length === 0) return fail("Pilih minimal satu menu");
  if (itemsIn.length > 60) return fail("Terlalu banyak baris pesanan");

  /* ---- Aturan tanggal & jam ---- */
  const set = await getSettings(["po_min_hari", "po_max_hari", ...kunciJam(outlet)]);
  const minHari = Number.isFinite(Number(set.po_min_hari)) && set.po_min_hari !== "" ? Number(set.po_min_hari) : 1;
  const maxHari = Number.isFinite(Number(set.po_max_hari)) && set.po_max_hari !== "" ? Number(set.po_max_hari) : 30;
  const hariIni = todayJakarta();
  if (tanggal < addDays(hariIni, minHari)) return fail(minHari <= 1 ? "Pre Order paling cepat untuk besok" : `Pre Order paling cepat ${minHari} hari lagi`);
  if (tanggal > addDays(hariIni, maxHari)) return fail(`Pre Order paling jauh ${maxHari} hari ke depan`);

  // Jam buka-tutup sesuai hari tanggal ambil (Senin–Kamis / Jum'at–Minggu)
  const jamHari = jamPadaTanggal(jadwalDari(set, outlet), tanggal);
  const buka = menitDari(jamHari.buka) ?? 9 * 60;
  const tutup = menitDari(jamHari.tutup) ?? 21 * 60;
  const menitAmbil = menitDari(jam)!;
  if (menitAmbil < buka || menitAmbil > tutup) {
    return fail(`Jam ambil hari ${LABEL_HARI[kelompokHari(tanggal)]} antara ${jamHari.buka.slice(0, 5)} - ${jamHari.tutup.slice(0, 5)}`);
  }

  const { data: libur } = await supabaseAdmin.from("LiburOutlet")
    .select("alasan").eq("outlet", outlet).lte("tanggal_mulai", tanggal).gte("tanggal_selesai", tanggal).limit(1);
  if (libur && libur.length > 0) return fail(`Outlet libur pada tanggal ini${libur[0].alasan ? ": " + libur[0].alasan : ""}`);

  /* ---- Batas kiriman: maksimal 3 pesanan menunggu per nomor dalam 1 jam ---- */
  const sejamLalu = new Date(Date.now() - 3600 * 1000).toISOString();
  const { count } = await supabaseAdmin.from("PreOrder").select("Id", { count: "exact", head: true })
    .eq("no_whatsapp", noWhatsapp).gte("created_at", sejamLalu);
  if ((count ?? 0) >= 3) return fail("Terlalu banyak pesanan dari nomor ini. Coba lagi nanti atau hubungi admin.", 429);

  /* ---- Harga dari database ---- */
  const menuIds = Array.from(new Set(itemsIn.map((i) => Number(i.menuId)).filter(Number.isInteger)));
  const { data: paketData } = await supabaseAdmin.from("MenuPaket")
    .select("Id, nama_paket, harga, outlet, aktif, punya_varian, pos_id").in("Id", menuIds);
  const paketMap = new Map(((paketData || []) as Paket[]).map((p) => [p.Id, p]));
  const [{ data: varData }, { data: addData }] = await Promise.all([
    supabaseAdmin.from("MenuVarian").select("Id, menu_id, nama, harga_tambahan, aktif, pos_id").in("menu_id", menuIds),
    supabaseAdmin.from("MenuAddon").select("Id, menu_id, nama, harga_tambahan, aktif, pos_id").in("menu_id", menuIds),
  ]);
  const varian = (varData || []) as Opsi[];
  const addon = (addData || []) as Opsi[];

  const baris = [];
  for (const it of itemsIn) {
    const p = paketMap.get(Number(it.menuId));
    if (!p || !p.aktif || p.outlet !== outlet) return fail("Ada menu yang sudah tidak tersedia. Muat ulang halaman lalu pilih lagi.");
    const jumlah = Math.round(Number(it.jumlah));
    if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 500) return fail(`Jumlah ${p.nama_paket} tidak valid`);

    const varianAktif = varian.filter((v) => v.menu_id === p.Id && v.aktif);
    let v: Opsi | null = null;
    if (it.varianId != null) {
      v = varianAktif.find((x) => x.Id === Number(it.varianId)) ?? null;
      if (!v) return fail(`Varian ${p.nama_paket} sudah tidak tersedia`);
    } else if (varianAktif.length > 0) {
      return fail(`Pilih varian untuk ${p.nama_paket}`);
    }

    const addonIds = Array.from(new Set((Array.isArray(it.addonIds) ? it.addonIds : []).map(Number)));
    const adds = addonIds.map((id) => addon.find((a) => a.Id === id && a.menu_id === p.Id && a.aktif));
    if (adds.some((a) => !a)) return fail(`Tambahan untuk ${p.nama_paket} sudah tidak tersedia`);
    const addList = adds as Opsi[];

    const satuan = p.harga + (v?.harga_tambahan || 0) + addList.reduce((s, a) => s + (a.harga_tambahan || 0), 0);
    baris.push({
      menu_id: p.Id,
      varian_id: v?.Id ?? null,
      addon_ids: addList.map((a) => a.Id),
      nama: p.nama_paket,
      varian_nama: v?.nama ?? null,
      addon_nama: addList.map((a) => a.nama),
      pos_menu_id: p.pos_id,
      pos_varian_id: optionIdOf(v?.pos_id ?? null),
      pos_addon_ids: addList.map((a) => optionIdOf(a.pos_id)).filter((x): x is string => !!x),
      jumlah,
      harga_satuan: satuan,
      subtotal: satuan * jumlah,
      catatan: teks(it.catatan, 200) || null,
    });
  }

  const subtotal = baris.reduce((s, b) => s + b.subtotal, 0);
  if (subtotal <= 0) return fail("Total pesanan tidak valid");
  const pajak = 0; // Pre-Order tanpa pajak, sama seperti PO di POS
  const total = subtotal + pajak;
  if (!Number.isInteger(dpAmount) || dpAmount * 2 < total) return fail(`DP minimal 50% dari total (${formatRupiah(Math.ceil(total / 2))})`);
  if (dpAmount > total) return fail("Nominal DP melebihi total pesanan");

  /* ---- Bukti transfer ---- */
  if (!(file instanceof File)) return fail("Unggah bukti transfer terlebih dahulu");
  const hasil = await simpanBukti(file);
  if ("error" in hasil) return fail(hasil.error);
  const buktiPath = hasil.path;

  /* ---- Simpan ---- */
  const { data: po, error: poErr } = await supabaseAdmin.from("PreOrder").insert({
    outlet, nama, no_whatsapp: noWhatsapp, tanggal, jam, cara, alamat: cara === "antar" ? alamat : null, catatan,
    subtotal, pajak, total, dp_amount: dpAmount, nama_pengirim: namaPengirim, bukti_transfer: buktiPath,
  }).select("Id, kode, token").single();
  if (poErr || !po) {
    await hapusBukti(buktiPath);
    return fail("Gagal menyimpan pesanan. Silakan coba lagi.", 500);
  }
  const { error: itemErr } = await supabaseAdmin.from("PreOrderItem").insert(baris.map((b) => ({ ...b, preorder_id: po.Id })));
  if (itemErr) {
    await supabaseAdmin.from("PreOrder").delete().eq("Id", po.Id);
    await hapusBukti(buktiPath);
    return fail("Gagal menyimpan pesanan. Silakan coba lagi.", 500);
  }

  /* ---- Notifikasi WA (gagal kirim tidak menggagalkan pesanan) ---- */
  const asal = req.nextUrl.origin;
  const linkStatus = `${asal}/pre-order/${po.token}`;
  const rincian = baris.map((b) => `• ${b.jumlah}× ${b.nama}${b.varian_nama ? ` (${b.varian_nama})` : ""}`).join("\n");
  const waktu = `${formatTanggal(tanggal)}, ${jam}`;
  const pesanPelanggan =
    `Assalamu'alaikum ${nama},\n\nTerima kasih, Pre Order Anda di Yassalam ${OUTLET_LABEL[outlet]} sudah kami terima.\n\n` +
    `No. pesanan: *${po.kode}*\n${cara === "antar" ? "Diantar" : "Diambil"}: ${waktu}\n${rincian}\n\n` +
    `Total: ${formatRupiah(total)}\nDP dibayar: ${formatRupiah(dpAmount)}\n\n` +
    `Status: *menunggu konfirmasi admin*. Kami kabari lagi setelah bukti transfer dicek.\n\nCek pesanan: ${linkStatus}`;
  const adminSet = await getSettings([`admin_notif_wa_${outlet}`]);
  const nomorAdmin = (adminSet[`admin_notif_wa_${outlet}`] || "").split(",").map((n) => n.trim()).filter(Boolean);
  const pesanAdmin =
    `🔔 *Pre Order Online Baru* (${po.kode})\n\nNama: ${nama}\nOutlet: ${OUTLET_LABEL[outlet]}\n${cara === "antar" ? "Diantar" : "Diambil"}: ${waktu}\n${rincian}\n\n` +
    `Total: ${formatRupiah(total)}\nDP: ${formatRupiah(dpAmount)} (pengirim: ${namaPengirim})\n` +
    `No. WA: ${noWhatsapp}\n\nCek bukti transfer dan terima pesanan di tablet POS (menu PO Online).`;
  await Promise.all([
    kirimWa(normalizeWhatsapp(noWhatsapp), denganCatatan(pesanPelanggan, outlet, "po")),
    ...nomorAdmin.map((n) => kirimWa(n, pesanAdmin)),
  ]);

  return NextResponse.json({ success: true, token: po.token, kode: po.kode });
}
