import { batasPelunasan, wajibLunas } from "../../pre-order/aturanBayar";
import { NextRequest, NextResponse, after } from "next/server";
import { hapusBukti, simpanBukti } from "../_bukti";
import { denganCatatan } from "../_catatanWa";
import { LABEL_HARI, jadwalDari, jamPadaTanggal, kelompokHari, kunciJam } from "../../jamOperasional";
import { AQIQAH_MIN_HARI, JAM_AQIQAH, PENANDA_AQIQAH, binBinti, hariMinggu, hitungHariKetujuh, kategoriAqiqah, MAKS_TAMBAHAN, ringkasanAqiqah, tanggalPanjang, teksAnakKe, teksTambahan } from "../../aqiqah/sunnah";
import type { DataAqiqah, HitungAqiqah } from "../../aqiqah/sunnah";
import {
  OUTLET_LABEL, addDays, formatRupiah, formatTanggal, getSettings, kirimWa, menitDari,
  normalizeWhatsapp, supabaseAdmin, todayJakarta,
} from "./_po";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

// addonIds: id yang sama boleh berulang = jumlah tambahan itu untuk satu paket (form Aqiqah), mis. Air Mineral 50×
// varianLainIds: pilihan wajib tambahan, satu per grup (MenuVarian.grup, mis. "Variant Nasi Aqiqah")
type ItemIn = { menuId: number; varianId: number | null; varianLainIds?: number[]; addonIds: number[]; jumlah: number; catatan?: string };
type Paket = { Id: number; nama_paket: string; harga: number; outlet: string; aktif: boolean; punya_varian: boolean; pos_id: string | null; kategori_id: number | null };
type Opsi = { Id: number; menu_id: number; nama: string; harga_tambahan: number; aktif: boolean; pos_id: string | null; grup?: string | null };

const optionIdOf = (posId: string | null) => (posId ? posId.split(":").pop() ?? null : null);
const teks = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/**
 * Simpan Pre Order dari website. Harga dan batas DP dihitung ulang di SERVER dari tabel menu. Pre-Order tanpa pajak (sama seperti di POS),
 * bukan dari angka yang dikirim browser.
 * jenis "aqiqah" (form /aqiqah/pesan): hanya paket dari kategori Aqiqah, wajib data anak (nama, jenis kelamin, nama ayah, tanggal & jam lahir).
 * Ringkasan data anak ditaruh di awal catatan supaya langsung terbaca di tablet POS.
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
  const jenis = body.jenis === "aqiqah" ? "aqiqah" : "po";
  // Kunci dari browser (uuid acak) yang menjadi token pesanan: kirim ulang setelah koneksi putus tidak membuat pesanan dobel
  const kunci = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(String(body.kunci || "")) ? String(body.kunci) : null;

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

  /* ---- Data anak (Aqiqah) ---- */
  let aqiqah: DataAqiqah | null = null;
  let hitung: HitungAqiqah | null = null;
  if (jenis === "aqiqah") {
    const a = (body.aqiqah && typeof body.aqiqah === "object" ? body.aqiqah : {}) as Record<string, unknown>;
    const jk = a.jenisKelamin === "L" || a.jenisKelamin === "P" ? a.jenisKelamin : null;
    const anakKe = Number(a.anakKe);
    aqiqah = {
      namaAnak: teks(a.namaAnak, 80), jenisKelamin: jk ?? "L", namaAyah: teks(a.namaAyah, 80), namaIbu: teks(a.namaIbu, 80), tanggalLahir: String(a.tanggalLahir || ""), jamLahir: String(a.jamLahir || ""),
      // Untuk hangtag, stiker & sertifikat ("Putra Ke-3", nama orang tua yang dicetak)
      anakKe: Number.isInteger(anakKe) && anakKe >= 1 && anakKe <= 20 ? anakKe : null,
      namaOrtuCetak: teks(a.namaOrtuCetak, 80) || null,
    };
    if (aqiqah.namaAnak.length < 2) return fail("Nama anak wajib diisi");
    if (!jk) return fail("Pilih jenis kelamin anak");
    if (aqiqah.namaAyah.length < 2) return fail("Nama ayah wajib diisi");
    if (aqiqah.namaIbu.length < 2) return fail("Nama ibu wajib diisi");
    if (!/^\d{2}:\d{2}$/.test(aqiqah.jamLahir)) return fail("Jam lahir wajib diisi");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(aqiqah.tanggalLahir) || aqiqah.tanggalLahir < "1940-01-01" || aqiqah.tanggalLahir > todayJakarta()) return fail("Tanggal lahir tidak valid");
    hitung = hitungHariKetujuh(aqiqah.tanggalLahir, aqiqah.jamLahir, outlet);
    if (!hitung) return fail("Tanggal atau jam lahir tidak valid");
  }

  /* ---- Semua data dibaca sekaligus (bukan bergantian), supaya pelanggan tidak menunggu lama ---- */
  const menuIds = Array.from(new Set(itemsIn.map((i) => Number(i.menuId)).filter(Number.isInteger)));
  const sejamLalu = new Date(Date.now() - 3600 * 1000).toISOString();
  // Kolom grup belum ada (supabase/04-varian-grup.sql belum dijalankan): dibaca tanpa kolom itu, semua varian dianggap utama
  const ambilVarian = async () => {
    const r = await supabaseAdmin.from("MenuVarian").select("Id, menu_id, nama, harga_tambahan, aktif, pos_id, grup").in("menu_id", menuIds);
    if (!r.error || !/grup/i.test(r.error.message)) return r;
    return supabaseAdmin.from("MenuVarian").select("Id, menu_id, nama, harga_tambahan, aktif, pos_id").in("menu_id", menuIds);
  };
  const pesananDenganKunci = async () => {
    if (!kunci) return null;
    const { data } = await supabaseAdmin.from("PreOrder").select("kode, token").eq("token", kunci).eq("no_whatsapp", noWhatsapp).maybeSingle();
    return data as { kode: string; token: string } | null;
  };
  const [sudahAda, set, { data: libur }, { count }, { data: paketData }, { data: katData }, { data: varData }, { data: addData }] = await Promise.all([
    pesananDenganKunci(),
    getSettings(["po_min_hari", "po_max_hari", "aqiqah_min_hari", "aqiqah_max_hari", `admin_notif_wa_${outlet}`, ...kunciJam(outlet)]),
    supabaseAdmin.from("LiburOutlet").select("alasan").eq("outlet", outlet).lte("tanggal_mulai", tanggal).gte("tanggal_selesai", tanggal).limit(1),
    supabaseAdmin.from("PreOrder").select("Id", { count: "exact", head: true }).eq("no_whatsapp", noWhatsapp).gte("created_at", sejamLalu),
    supabaseAdmin.from("MenuPaket").select("Id, nama_paket, harga, outlet, aktif, punya_varian, pos_id, kategori_id").in("Id", menuIds),
    supabaseAdmin.from("MenuKategori").select("Id, nama"),
    ambilVarian(),
    supabaseAdmin.from("MenuAddon").select("Id, menu_id, nama, harga_tambahan, aktif, pos_id").in("menu_id", menuIds),
  ]);
  if (sudahAda) return NextResponse.json({ success: true, token: sudahAda.token, kode: sudahAda.kode });

  /* ---- Aturan tanggal & jam ---- */
  const angka = (x: string | undefined, d: number) => (x !== undefined && x !== "" && Number.isFinite(Number(x)) ? Number(x) : d);
  const poMin = angka(set.po_min_hari, 1);
  const poMax = angka(set.po_max_hari, 30);
  // Aqiqah punya batas sendiri: paling lambat H-3 (SOP, AppSettings aqiqah_min_hari); aqiqah_max_hari bila kosong ikut Pre Order
  const minHari = jenis === "aqiqah" ? angka(set.aqiqah_min_hari, AQIQAH_MIN_HARI) : poMin;
  const maxHari = jenis === "aqiqah" ? angka(set.aqiqah_max_hari, poMax) : poMax;
  const label = jenis === "aqiqah" ? "Pesanan Aqiqah" : "Pre Order";
  const hariIni = todayJakarta();
  if (tanggal < addDays(hariIni, minHari)) {
    if (jenis === "aqiqah") return fail(`Pesanan Aqiqah paling lambat H-${minHari} sebelum acara (paling cepat ${formatTanggal(addDays(hariIni, minHari))})`);
    return fail(minHari <= 1 ? `${label} paling cepat untuk besok` : `${label} paling cepat ${minHari} hari lagi`);
  }
  if (tanggal > addDays(hariIni, maxHari)) return fail(`${label} paling jauh ${maxHari} hari ke depan`);

  if (jenis === "aqiqah" && hariMinggu(tanggal)) return fail("Aqiqah tidak melayani pengambilan dan pengantaran di hari Minggu. Pilih hari Senin–Sabtu.");

  // Jam buka-tutup sesuai hari tanggal ambil (Senin–Kamis / Jum'at–Minggu)
  const jamHari = jamPadaTanggal(jadwalDari(set, outlet), tanggal);
  const buka = menitDari(jamHari.buka) ?? 9 * 60;
  const tutup = menitDari(jamHari.tutup) ?? 21 * 60;
  const menitAmbil = menitDari(jam)!;
  if (menitAmbil < buka || menitAmbil > tutup) {
    return fail(`Jam ambil hari ${LABEL_HARI[kelompokHari(tanggal)]} antara ${jamHari.buka.slice(0, 5)} - ${jamHari.tutup.slice(0, 5)}`);
  }

  if (jenis === "aqiqah" && (menitAmbil < JAM_AQIQAH.buka || menitAmbil > JAM_AQIQAH.tutup)) {
    return fail("Pengambilan dan pengantaran Aqiqah hanya pukul 10.00–15.00");
  }

  if (libur && libur.length > 0) return fail(`Outlet libur pada tanggal ini${libur[0].alasan ? ": " + libur[0].alasan : ""}`);

  /* ---- Batas kiriman: maksimal 3 pesanan menunggu per nomor dalam 1 jam ---- */
  if ((count ?? 0) >= 3) return fail("Terlalu banyak pesanan dari nomor ini. Coba lagi nanti atau hubungi admin.", 429);

  /* ---- Harga dari database ---- */
  const paketMap = new Map(((paketData || []) as Paket[]).map((p) => [p.Id, p]));
  // Paket kategori Aqiqah hanya lewat halaman Aqiqah (data anak wajib), dan halaman Aqiqah hanya berisi paket kategori Aqiqah
  const idKatAqiqah = new Set(((katData || []) as { Id: number; nama: string }[]).filter((k) => kategoriAqiqah(k.nama)).map((k) => k.Id));
  const varian = (varData || []) as Opsi[];
  const addon = (addData || []) as Opsi[];

  const baris = [];
  for (const it of itemsIn) {
    const p = paketMap.get(Number(it.menuId));
    if (!p || !p.aktif || p.outlet !== outlet) return fail("Ada menu yang sudah tidak tersedia. Muat ulang halaman lalu pilih lagi.");
    const paketAqiqah = p.kategori_id !== null && idKatAqiqah.has(p.kategori_id);
    if (jenis === "aqiqah" && !paketAqiqah) return fail(`${p.nama_paket} bukan paket Aqiqah. Muat ulang halaman lalu pilih lagi.`);
    if (jenis === "po" && paketAqiqah) return fail(`${p.nama_paket} dipesan lewat menu Aqiqah di halaman utama.`);
    const jumlah = Math.round(Number(it.jumlah));
    if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 500) return fail(`Jumlah ${p.nama_paket} tidak valid`);

    const semuaVarian = varian.filter((v) => v.menu_id === p.Id && v.aktif);
    const varianAktif = semuaVarian.filter((v) => !v.grup);
    let v: Opsi | null = null;
    if (it.varianId != null) {
      v = varianAktif.find((x) => x.Id === Number(it.varianId)) ?? null;
      if (!v) return fail(`Varian ${p.nama_paket} sudah tidak tersedia`);
    } else if (varianAktif.length > 0) {
      return fail(`Pilih varian untuk ${p.nama_paket}`);
    }

    // Satu pilihan untuk setiap grup pilihan wajib tambahan
    const lainIn = new Set((Array.isArray(it.varianLainIds) ? it.varianLainIds : []).map(Number));
    const lain: Opsi[] = [];
    for (const grup of Array.from(new Set(semuaVarian.map((x) => x.grup).filter((g): g is string => !!g)))) {
      const pilihan = semuaVarian.filter((x) => x.grup === grup && lainIn.has(x.Id));
      if (pilihan.length !== 1) return fail(`Pilih ${grup} untuk ${p.nama_paket}`);
      lain.push(pilihan[0]);
    }

    const jumlahAddon = new Map<number, number>();
    for (const id of (Array.isArray(it.addonIds) ? it.addonIds : []).map(Number)) jumlahAddon.set(id, jenis === "aqiqah" ? (jumlahAddon.get(id) ?? 0) + 1 : 1);
    const addonIds = Array.from(jumlahAddon.keys());
    const adds = addonIds.map((id) => addon.find((a) => a.Id === id && a.menu_id === p.Id && a.aktif));
    if (adds.some((a) => !a)) return fail(`Tambahan untuk ${p.nama_paket} sudah tidak tersedia`);
    const addUnik = adds as Opsi[];
    const lebih = addUnik.find((a) => jumlahAddon.get(a.Id)! > MAKS_TAMBAHAN);
    if (lebih) return fail(`Jumlah ${lebih.nama} paling banyak ${MAKS_TAMBAHAN} per paket`);
    // Diulang sebanyak jumlahnya: harga ikut terjumlah, dan tablet POS menghitung id yang berulang di pos_addon_ids sebagai qty
    const addList = addUnik.flatMap((a) => Array<Opsi>(jumlahAddon.get(a.Id)!).fill(a));

    const satuan = p.harga + (v?.harga_tambahan || 0) + lain.reduce((s, o) => s + (o.harga_tambahan || 0), 0) + addList.reduce((s, a) => s + (a.harga_tambahan || 0), 0);
    baris.push({
      menu_id: p.Id,
      varian_id: v?.Id ?? null,
      addon_ids: addList.map((a) => a.Id),
      nama: p.nama_paket,
      varian_nama: [v?.nama, ...lain.map((o) => o.nama)].filter(Boolean).join(" · ") || null,
      addon_nama: addUnik.map((a) => (jenis === "aqiqah" ? teksTambahan(a.nama, jumlahAddon.get(a.Id)!, jumlah) : a.nama)),
      pos_menu_id: p.pos_id,
      pos_varian_id: optionIdOf(v?.pos_id ?? null),
      // Pilihan wajib tambahan ikut di pos_addon_ids: tablet POS mencocokkannya ke grup wajib (mis. nasi paket Aqiqah), sisanya tambahan biasa
      pos_addon_ids: [...lain, ...addList].map((a) => optionIdOf(a.pos_id)).filter((x): x is string => !!x),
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
  if (jenis !== "aqiqah" && wajibLunas(tanggal, hariIni) && dpAmount !== total) return fail(`Pre Order untuk besok wajib dibayar lunas (${formatRupiah(total)}). Muat ulang halaman, lalu coba lagi.`);
  if (!Number.isInteger(dpAmount) || dpAmount * 2 < total) return fail(`DP minimal 50% dari total (${formatRupiah(Math.ceil(total / 2))})`);
  if (dpAmount > total) return fail("Nominal DP melebihi total pesanan");

  /* ---- Bukti transfer ---- */
  if (!(file instanceof File)) return fail("Unggah bukti transfer terlebih dahulu");
  const hasil = await simpanBukti(file);
  if ("error" in hasil) return fail(hasil.error);
  const buktiPath = hasil.path;

  /* ---- Simpan ---- */
  const ringkasan = aqiqah && hitung ? ringkasanAqiqah(aqiqah, hitung) : "";
  const isi: Record<string, unknown> = {
    outlet, nama, no_whatsapp: noWhatsapp, tanggal, jam, cara, alamat: cara === "antar" ? alamat : null,
    catatan: ringkasan ? `${PENANDA_AQIQAH} ${ringkasan}${catatan ? `\n${catatan}` : ""}` : catatan,
    subtotal, pajak, total, dp_amount: dpAmount, nama_pengirim: namaPengirim, bukti_transfer: buktiPath,
  };
  if (kunci) isi.token = kunci;
  if (jenis === "aqiqah") {
    isi.jenis = "aqiqah";
    isi.aqiqah = { ...aqiqah, hari_ketujuh: hitung?.hariKetujuh, setelah_maghrib: hitung?.setelahMaghrib };
  }
  const simpan = () => supabaseAdmin.from("PreOrder").insert(isi).select("Id, kode, token").single();
  let { data: po, error: poErr } = await simpan();
  // Kolom jenis/aqiqah belum ada (SQL 03 belum dijalankan): data anak tetap tersimpan di catatan
  if (poErr && jenis === "aqiqah" && /jenis|aqiqah/i.test(poErr.message)) {
    delete isi.jenis;
    delete isi.aqiqah;
    ({ data: po, error: poErr } = await simpan());
  }
  if (poErr || !po) {
    await hapusBukti(buktiPath);
    // Kiriman pertama ternyata sudah tersimpan saat kiriman ulang ini berjalan
    const ada = poErr?.code === "23505" ? await pesananDenganKunci() : null;
    if (ada) return NextResponse.json({ success: true, token: ada.token, kode: ada.kode });
    return fail("Gagal menyimpan pesanan. Silakan coba lagi.", 500);
  }
  const { error: itemErr } = await supabaseAdmin.from("PreOrderItem").insert(baris.map((b) => ({ ...b, preorder_id: po.Id })));
  if (itemErr) {
    await supabaseAdmin.from("PreOrder").delete().eq("Id", po.Id);
    await hapusBukti(buktiPath);
    return fail("Gagal menyimpan pesanan. Silakan coba lagi.", 500);
  }

  /* ---- Notifikasi WA: dikirim setelah pelanggan mendapat jawaban (gagal kirim tidak menggagalkan pesanan) ---- */
  const asal = req.nextUrl.origin;
  const linkStatus = `${asal}/pre-order/${po.token}`;
  const rincian = baris.map((b) => `• ${b.jumlah}× ${b.nama}${b.varian_nama ? ` (${b.varian_nama})` : ""}${jenis === "aqiqah" ? b.addon_nama.map((a) => `\n   + ${a}`).join("") : ""}`).join("\n");
  const waktu = `${formatTanggal(tanggal)}, ${jam}`;
  const anak = aqiqah && hitung
    ? `Aqiqah: ${aqiqah.namaAnak} ${binBinti(aqiqah.jenisKelamin)} ${aqiqah.namaAyah} (${aqiqah.jenisKelamin === "L" ? "laki-laki" : "perempuan"}${aqiqah.anakKe ? `, ${teksAnakKe(aqiqah.jenisKelamin, aqiqah.anakKe).toLowerCase()}` : ""})\n` +
      `Ibu: ${aqiqah.namaIbu}\n` +
      (aqiqah.namaOrtuCetak ? `Nama orang tua di hangtag/stiker: ${aqiqah.namaOrtuCetak}\n` : "") +
      `Lahir: ${tanggalPanjang(aqiqah.tanggalLahir)}, ${aqiqah.jamLahir}${hitung.setelahMaghrib ? " (setelah Maghrib)" : ""}\n` +
      `Hari ke-7: ${tanggalPanjang(hitung.hariKetujuh)}\n`
    : "";
  const pesanPelanggan =
    `Assalamu'alaikum ${nama},\n\nTerima kasih, ${label} Anda di Yassalam ${OUTLET_LABEL[outlet]} sudah kami terima.\n\n` +
    `No. pesanan: *${po.kode}*\n${anak}${cara === "antar" ? "Diantar" : "Diambil"}: ${waktu}\n${rincian}\n\n` +
    `Total: ${formatRupiah(total)}\n${dpAmount >= total ? "Dibayar lunas" : "DP dibayar"}: ${formatRupiah(dpAmount)}\n${jenis !== "aqiqah" && dpAmount < total ? `Pelunasan ${formatRupiah(total - dpAmount)} wajib paling lambat ${batasPelunasan(tanggal)}\n` : ""}\n` +
    `Status: *menunggu konfirmasi admin*. Kami kabari lagi setelah bukti transfer dicek.\n\nCek pesanan: ${linkStatus}`;
  const nomorAdmin = (set[`admin_notif_wa_${outlet}`] || "").split(",").map((n) => n.trim()).filter(Boolean);
  const pesanAdmin =
    `🔔 *${label} Online Baru* (${po.kode})\n\nNama: ${nama}\nOutlet: ${OUTLET_LABEL[outlet]}\n${anak}${cara === "antar" ? "Diantar" : "Diambil"}: ${waktu}\n${rincian}\n\n` +
    `Total: ${formatRupiah(total)}\nDP: ${formatRupiah(dpAmount)} (pengirim: ${namaPengirim})\n` +
    `No. WA: ${noWhatsapp}\n\nCek bukti transfer dan terima pesanan di tablet POS (menu PO Online).`;
  // Promise (bukan fungsi): langsung berangkat dan tetap jalan walau koneksi pelanggan putus sebelum menerima jawaban
  after(Promise.all([
    kirimWa(normalizeWhatsapp(noWhatsapp), denganCatatan(pesanPelanggan, outlet, "po")),
    ...nomorAdmin.map((n) => kirimWa(n, pesanAdmin)),
  ]));

  return NextResponse.json({ success: true, token: po.token, kode: po.kode });
}
