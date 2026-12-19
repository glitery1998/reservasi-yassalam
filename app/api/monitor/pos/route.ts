import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { normalizeWhatsapp, sendWhatsapp, supabaseAdmin } from "../../pos/_shared";

// Alarm WA bila server Supabase POS lambat atau tidak menjawab (20 Des 2026).
// Malam 19 Des server POS kehabisan jatah disk: login backoffice dan tablet gagal (HTTP 504) ±4 jam dan baru ketahuan saat ada yang
// mencoba masuk. Pemeriksa ini sengaja berjalan di website reservasi (database Supabase sendiri), jadi tetap jalan walau server POS mati.
// Dipanggil Vercel Cron tiap 5 menit (vercel.json). Status disimpan di AppSettings website supaya WA tidak terkirim berulang:
//   - bermasalah pertama kali: WA alarm; masih bermasalah: pengingat tiap 30 menit; pulih: WA "sudah normal".
// Pemeriksaan ringan: satu baca data kecil lewat API data POS + kesehatan layanan login. Satu kali lambat belum dianggap masalah:
// diulang sampai 3 kali, baru dianggap bermasalah bila 2 dari 3 gagal/lambat.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BATAS_LAMBAT_MS = 4000;
const BATAS_TUNGGU_MS = 10000;
const JEDA_ULANG_MS = 8000;
const PENGINGAT_MS = 30 * 60000;
const KUNCI_STATUS = "monitor_pos";

type Status = { status: "ok" | "bermasalah"; sejak: string | null; alarm_terakhir: string | null };
type Hasil = { baik: boolean; ms: number; ket: string };

function izin(request: Request) {
  const rahasia = process.env.CRON_SECRET;
  const masuk = request.headers.get("authorization") ?? "";
  if (!rahasia) return false;
  const a = Buffer.from(masuk);
  const b = Buffer.from(`Bearer ${rahasia}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function ukur(url: string, key: string): Promise<{ ok: boolean; ms: number; kode: string }> {
  const mulai = Date.now();
  try {
    const res = await fetch(url, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
      cache: "no-store",
    });
    await res.text().catch(() => "");
    return { ok: res.ok, ms: Date.now() - mulai, kode: `HTTP ${res.status}` };
  } catch (e) {
    const habis = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, ms: Date.now() - mulai, kode: habis ? `tidak menjawab ${BATAS_TUNGGU_MS / 1000} detik` : "tidak bisa dihubungi" };
  }
}

async function periksaSekali(dasar: string, key: string): Promise<Hasil> {
  const [data, login] = await Promise.all([
    ukur(`${dasar}/rest/v1/tables?select=id&limit=1`, key),
    ukur(`${dasar}/auth/v1/health`, key),
  ]);
  const masalah: string[] = [];
  if (!data.ok) masalah.push(`data ${data.kode}`);
  else if (data.ms > BATAS_LAMBAT_MS) masalah.push(`data lambat ${(data.ms / 1000).toFixed(1)} dtk`);
  if (!login.ok) masalah.push(`login ${login.kode}`);
  else if (login.ms > BATAS_LAMBAT_MS) masalah.push(`login lambat ${(login.ms / 1000).toFixed(1)} dtk`);
  return { baik: masalah.length === 0, ms: data.ms, ket: masalah.join(", ") };
}

const jam = (d: Date) =>
  d.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).replace(":", ".");

function lama(dariIso: string | null, sampai: Date) {
  if (!dariIso) return "";
  const menit = Math.max(1, Math.round((sampai.getTime() - new Date(dariIso).getTime()) / 60000));
  return menit >= 60 ? `${Math.floor(menit / 60)} jam ${menit % 60} menit` : `${menit} menit`;
}

async function bacaStatus(): Promise<Status | null> {
  const { data, error } = await supabaseAdmin.from("AppSettings").select("value").eq("key", KUNCI_STATUS).maybeSingle();
  if (error) return null;
  try {
    const v = data?.value ? (JSON.parse(String(data.value)) as Partial<Status>) : {};
    return { status: v.status === "bermasalah" ? "bermasalah" : "ok", sejak: v.sejak ?? null, alarm_terakhir: v.alarm_terakhir ?? null };
  } catch {
    return { status: "ok", sejak: null, alarm_terakhir: null };
  }
}

async function simpanStatus(s: Status) {
  await supabaseAdmin.from("AppSettings").upsert({ key: KUNCI_STATUS, value: JSON.stringify(s) }, { onConflict: "key" });
}

const LANGKAH =
  "Yang bisa dilakukan: buka supabase.com/dashboard → YassaPOS → Project Settings → General → Restart project (±2–5 menit). " +
  "Bila ada peringatan Disk IO Budget, server perlu dinaikkan ukurannya.";

export async function GET(request: Request) {
  if (!izin(request)) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });

  const dasar = process.env.POS_MONITOR_URL;
  const key = process.env.POS_MONITOR_KEY;
  const nomor = process.env.ALARM_WA_NOMOR;
  if (!dasar || !key || !nomor) {
    return NextResponse.json({ error: "POS_MONITOR_URL, POS_MONITOR_KEY, atau ALARM_WA_NOMOR belum diatur" }, { status: 500 });
  }
  const target = normalizeWhatsapp(nomor);
  const sekarang = new Date();

  // Uji kirim: memastikan WA alarm sampai ke nomor tujuan
  if (new URL(request.url).searchParams.get("uji") === "1") {
    const h = await periksaSekali(dasar, key);
    const terkirim = await sendWhatsapp(
      target,
      `✅ *Uji alarm server POS*\nPemeriksa server POS aktif (tiap 5 menit). Kondisi sekarang: ${h.baik ? `normal, ${(h.ms / 1000).toFixed(1)} dtk` : h.ket}.`
    );
    return NextResponse.json({ uji: true, terkirim, hasil: h });
  }

  // Satu kali baik = normal. Bermasalah: diulang, dianggap bermasalah bila 2 dari 3 pemeriksaan gagal/lambat.
  const hasil: Hasil[] = [await periksaSekali(dasar, key)];
  if (!hasil[0].baik) {
    for (let i = 0; i < 2 && hasil.filter((h) => !h.baik).length < 2 && hasil.filter((h) => h.baik).length < 2; i++) {
      await new Promise((r) => setTimeout(r, JEDA_ULANG_MS));
      hasil.push(await periksaSekali(dasar, key));
    }
  }
  const bermasalah = hasil.filter((h) => !h.baik).length >= 2;
  const ket = hasil.find((h) => !h.baik)?.ket ?? "";

  const lalu = await bacaStatus();
  let kirim: string | null = null;
  let baru: Status | null = null;

  if (!lalu) {
    // Database website tidak bisa dibaca: tetap beri tahu bila POS bermasalah, paling banyak sekali per jam (menit 00–04)
    if (bermasalah && sekarang.getUTCMinutes() < 5) {
      kirim = `🚨 *Server POS bermasalah* (${jam(sekarang)} WIB)\n${ket}.\n\n${LANGKAH}`;
    }
  } else if (bermasalah) {
    if (lalu.status !== "bermasalah") {
      kirim = `🚨 *Server POS bermasalah* (${jam(sekarang)} WIB)\nKasir, tablet, dan login backoffice bisa gagal atau sangat lambat.\nPemeriksaan: ${ket}.\n\n${LANGKAH}`;
      baru = { status: "bermasalah", sejak: sekarang.toISOString(), alarm_terakhir: sekarang.toISOString() };
    } else if (!lalu.alarm_terakhir || sekarang.getTime() - new Date(lalu.alarm_terakhir).getTime() >= PENGINGAT_MS) {
      kirim = `⚠️ *Server POS masih bermasalah* sejak ${lalu.sejak ? jam(new Date(lalu.sejak)) : "?"} WIB (${lama(lalu.sejak, sekarang)}).\nPemeriksaan: ${ket}.\n\n${LANGKAH}`;
      baru = { ...lalu, alarm_terakhir: sekarang.toISOString() };
    }
  } else if (lalu.status === "bermasalah") {
    kirim = `✅ *Server POS sudah normal kembali* (${jam(sekarang)} WIB)\nGangguan berlangsung ${lama(lalu.sejak, sekarang)}. Laporan WA yang tertunda perlu dicek.`;
    baru = { status: "ok", sejak: null, alarm_terakhir: null };
  }

  const terkirim = kirim ? await sendWhatsapp(target, kirim) : null;
  // Status baru disimpan hanya bila WA-nya terkirim (gagal kirim: dicoba lagi pada pemeriksaan berikutnya)
  if (baru && terkirim) await simpanStatus(baru);

  return NextResponse.json({ bermasalah, pemeriksaan: hasil, kirim: !!kirim, terkirim });
}
