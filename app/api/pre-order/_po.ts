import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "crypto";

/** Kunci tablet POS (header x-pos-key), sama dengan POS_API_KEY di Vercel. */
export function posKeyValid(provided: string | null) {
  const expected = process.env.POS_API_KEY;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

export const OUTLET_LABEL: Record<string, string> = { solo: "Solo", jogja: "Yogyakarta" };

export function formatRupiah(n: number) {
  return "Rp " + Math.round(n).toLocaleString("id-ID");
}

/** Nomor WA ke format 62xxx untuk Fonnte / wa.me */
export function normalizeWhatsapp(nomor: string) {
  let n = (nomor || "").replace(/[^0-9]/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  else if (n.startsWith("620")) n = "62" + n.slice(3);
  else if (!n.startsWith("62")) n = "62" + n;
  return n;
}

export function todayJakarta() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export function addDays(isoDate: string, days: number) {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function formatTanggal(isoDate: string) {
  const d = new Date(isoDate + "T00:00:00Z");
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Kirim WA lewat Fonnte. Tidak pernah melempar error: kegagalan WA tidak boleh menggagalkan pesanan. */
export async function kirimWa(target: string, message: string) {
  if (!process.env.FONNTE_TOKEN || !target) return false;
  try {
    const res = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: { Authorization: process.env.FONNTE_TOKEN, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ target, message }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Kirim WA dengan lampiran dokumen: Fonnte mengambil berkasnya dari url (harus bisa dibuka dari luar).
 * Fonnte bisa menjawab HTTP 200 dengan status false (mis. paket Fonnte tidak mendukung lampiran), itu dihitung gagal.
 */
export async function kirimWaBerkas(target: string, message: string, url: string, filename: string) {
  if (!process.env.FONNTE_TOKEN || !target) return false;
  try {
    const res = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: { Authorization: process.env.FONNTE_TOKEN, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ target, message, url, filename }),
      signal: AbortSignal.timeout(20000),
    });
    const j = (await res.json().catch(() => null)) as { status?: boolean; reason?: string } | null;
    if (res.ok && j?.status !== false) return true;
    console.error("WA berkas ditolak Fonnte:", res.status, j?.reason ?? "");
    return false;
  } catch (e) {
    console.error("WA berkas gagal dikirim:", e instanceof Error ? e.message : e);
    return false;
  }
}

export async function getSettings(keys: string[]) {
  const { data } = await supabaseAdmin.from("AppSettings").select("key, value").in("key", keys);
  return Object.fromEntries((data || []).map((r: { key: string; value: string }) => [r.key, String(r.value ?? "")]));
}

/** "10:00", "10.00" atau "10:00:00" → menit sejak 00:00; null bila tidak terbaca */
export function menitDari(jam: string | undefined | null) {
  const m = /^(\d{1,2})[:.](\d{2})/.exec((jam || "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 24 || mm > 59) return null;
  return h * 60 + mm;
}
