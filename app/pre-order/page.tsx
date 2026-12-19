"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { supabase } from "../supabase";

type Kategori = { Id: number; nama: string; urutan: number };
type Paket = { Id: number; nama_paket: string; deskripsi: string; harga: number; kategori_id: number | null; foto_url: string | null; urutan: number; punya_varian: boolean };
type Opsi = { Id: number; menu_id: number; nama: string; harga_tambahan: number; urutan: number };
type Baris = { key: string; menuId: number; nama: string; varianId: number | null; varianNama: string | null; addonIds: number[]; addonNama: string[]; satuan: number; jumlah: number; catatan: string };

const OUTLET_LABEL: Record<string, string> = { solo: "Solo", jogja: "Yogyakarta" };
const rp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");

function todayJakarta() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}
function addDays(iso: string, days: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function menitDari(jam: string | undefined) {
  const m = /^(\d{1,2})[:.](\d{2})/.exec((jam || "").trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
const jamTeks = (menit: number) => `${String(Math.floor(menit / 60)).padStart(2, "0")}:${String(menit % 60).padStart(2, "0")}`;

/** Perkecil foto bukti transfer supaya di bawah 4 MB dan cepat terkirim lewat sinyal HP. */
async function perkecilGambar(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 900 * 1024) return file;
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new window.Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    URL.revokeObjectURL(url);
    const skala = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * skala);
    c.height = Math.round(img.height * skala);
    c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.82));
    return blob ? new File([blob], "bukti.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

function PreOrderForm() {
  const router = useRouter();
  const params = useSearchParams();
  const outlet = params.get("outlet") === "jogja" ? "jogja" : params.get("outlet") === "solo" ? "solo" : null;

  const [langkah, setLangkah] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(true);
  const [kategori, setKategori] = useState<Kategori[]>([]);
  const [paket, setPaket] = useState<Paket[]>([]);
  const [varian, setVarian] = useState<Opsi[]>([]);
  const [addon, setAddon] = useState<Opsi[]>([]);
  const [aktifKat, setAktifKat] = useState<number | null>(null);
  const [aturan, setAturan] = useState({ minHari: 1, maxHari: 30, buka: 600, tutup: 1260, bank: "", nomor: "", namaRek: "" });
  const [libur, setLibur] = useState<{ tanggal_mulai: string; tanggal_selesai: string; alasan: string | null }[]>([]);

  const [tanggal, setTanggal] = useState("");
  const [jam, setJam] = useState("");
  const [cara, setCara] = useState<"ambil" | "antar">("ambil");
  const [alamat, setAlamat] = useState("");
  const [keranjang, setKeranjang] = useState<Baris[]>([]);
  const [pilih, setPilih] = useState<Paket | null>(null);
  const [pilihVarian, setPilihVarian] = useState<number | null>(null);
  const [pilihAddon, setPilihAddon] = useState<number[]>([]);
  const [pilihJumlah, setPilihJumlah] = useState(1);
  const [pilihCatatan, setPilihCatatan] = useState("");

  const [nama, setNama] = useState("");
  const [wa, setWa] = useState("");
  const [catatan, setCatatan] = useState("");
  const [dpMode, setDpMode] = useState<"50" | "lunas" | "lain">("50");
  const [dpLain, setDpLain] = useState("");
  const [pengirim, setPengirim] = useState("");
  const [bukti, setBukti] = useState<File | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [galat, setGalat] = useState("");
  const [tersalin, setTersalin] = useState(false);

  const muat = useCallback(async () => {
    if (!outlet) return;
    setLoading(true);
    const kunci = ["po_min_hari", "po_max_hari", `jam_buka_${outlet}`, `jam_tutup_${outlet}`, `rekening_bank_${outlet}`, `rekening_nomor_${outlet}`, `rekening_nama_${outlet}`];
    const [{ data: kat }, { data: pk }, { data: set }, { data: lb }] = await Promise.all([
      supabase.from("MenuKategori").select("Id, nama, urutan").eq("outlet", outlet).eq("aktif", true).order("urutan"),
      supabase.from("MenuPaket").select("Id, nama_paket, deskripsi, harga, kategori_id, foto_url, urutan, punya_varian").eq("outlet", outlet).eq("aktif", true).order("urutan"),
      supabase.from("AppSettings").select("key, value").in("key", kunci),
      supabase.from("LiburOutlet").select("tanggal_mulai, tanggal_selesai, alasan").eq("outlet", outlet).gte("tanggal_selesai", todayJakarta()),
    ]);
    const s = Object.fromEntries(((set || []) as { key: string; value: string }[]).map((r) => [r.key, String(r.value ?? "")]));
    const angka = (v: string | undefined, d: number) => (v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : d);
    setAturan({
      minHari: angka(s.po_min_hari, 1),
      maxHari: angka(s.po_max_hari, 30),
      buka: menitDari(s[`jam_buka_${outlet}`]) ?? 600,
      tutup: menitDari(s[`jam_tutup_${outlet}`]) ?? 1260,
      bank: s[`rekening_bank_${outlet}`] || "",
      nomor: s[`rekening_nomor_${outlet}`] || "",
      namaRek: s[`rekening_nama_${outlet}`] || "",
    });
    setLibur((lb || []) as typeof libur);
    const katList = (kat || []) as Kategori[];
    const pkList = (pk || []) as Paket[];
    const ids = pkList.map((p) => p.Id);
    if (ids.length > 0) {
      const [{ data: v }, { data: a }] = await Promise.all([
        supabase.from("MenuVarian").select("Id, menu_id, nama, harga_tambahan, urutan").in("menu_id", ids).eq("aktif", true).order("urutan"),
        supabase.from("MenuAddon").select("Id, menu_id, nama, harga_tambahan, urutan").in("menu_id", ids).eq("aktif", true).order("urutan"),
      ]);
      setVarian((v || []) as Opsi[]);
      setAddon((a || []) as Opsi[]);
    }
    const katAda = katList.filter((k) => pkList.some((p) => p.kategori_id === k.Id));
    setKategori(katAda);
    setPaket(pkList);
    setAktifKat(katAda[0]?.Id ?? null);
    setLoading(false);
  }, [outlet]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void muat();
  }, [muat]);

  const hariIni = todayJakarta();
  const tglMin = addDays(hariIni, aturan.minHari);
  const tglMax = addDays(hariIni, aturan.maxHari);
  const liburTerpilih = tanggal ? libur.find((l) => l.tanggal_mulai <= tanggal && l.tanggal_selesai >= tanggal) : undefined;
  const pilihanJam = useMemo(() => {
    const out: string[] = [];
    for (let m = Math.ceil(aturan.buka / 30) * 30; m <= aturan.tutup; m += 30) out.push(jamTeks(m));
    return out;
  }, [aturan.buka, aturan.tutup]);

  const subtotal = keranjang.reduce((s, b) => s + b.satuan * b.jumlah, 0);
  const pajak = Math.round(subtotal * 0.1);
  const total = subtotal + pajak;
  const dpMin = Math.ceil(total / 2);
  const dpLainAngka = Number(dpLain.replace(/[^0-9]/g, "")) || 0;
  const dp = dpMode === "50" ? dpMin : dpMode === "lunas" ? total : dpLainAngka;
  const jumlahPorsi = keranjang.reduce((s, b) => s + b.jumlah, 0);

  const jadwalSiap = !!tanggal && !!jam && tanggal >= tglMin && tanggal <= tglMax && !liburTerpilih && (cara === "ambil" || alamat.trim().length >= 10);

  function bukaPilih(p: Paket) {
    setPilih(p);
    const vs = varian.filter((v) => v.menu_id === p.Id);
    setPilihVarian(vs.length > 0 ? vs[0].Id : null);
    setPilihAddon([]);
    setPilihJumlah(1);
    setPilihCatatan("");
  }

  function tambahKeKeranjang() {
    if (!pilih) return;
    const v = varian.find((x) => x.Id === pilihVarian) ?? null;
    const adds = addon.filter((a) => pilihAddon.includes(a.Id));
    const satuan = pilih.harga + (v?.harga_tambahan || 0) + adds.reduce((s, a) => s + a.harga_tambahan, 0);
    const key = `${pilih.Id}|${v?.Id ?? ""}|${adds.map((a) => a.Id).sort().join(",")}|${pilihCatatan.trim()}`;
    setKeranjang((k) => {
      const ada = k.find((b) => b.key === key);
      if (ada) return k.map((b) => (b.key === key ? { ...b, jumlah: b.jumlah + pilihJumlah } : b));
      return [...k, { key, menuId: pilih.Id, nama: pilih.nama_paket, varianId: v?.Id ?? null, varianNama: v?.nama ?? null, addonIds: adds.map((a) => a.Id), addonNama: adds.map((a) => a.nama), satuan, jumlah: pilihJumlah, catatan: pilihCatatan.trim() }];
    });
    setPilih(null);
  }

  const ubahJumlah = (key: string, d: number) =>
    setKeranjang((k) => k.map((b) => (b.key === key ? { ...b, jumlah: b.jumlah + d } : b)).filter((b) => b.jumlah > 0));

  async function salinNomor() {
    try {
      await navigator.clipboard.writeText(aturan.nomor.replace(/\s/g, ""));
      setTersalin(true);
      setTimeout(() => setTersalin(false), 2000);
    } catch {
      /* browser menolak akses clipboard: nomor tetap terlihat untuk disalin manual */
    }
  }

  async function kirim() {
    setGalat("");
    if (nama.trim().length < 2) return setGalat("Isi nama pemesan.");
    if (!/^[0-9]{10,15}$/.test(wa.replace(/[^0-9]/g, ""))) return setGalat("No. WhatsApp harus 10–15 digit angka.");
    if (dp < dpMin) return setGalat(`DP minimal ${rp(dpMin)} (50% dari total).`);
    if (dp > total) return setGalat("Nominal DP melebihi total pesanan.");
    if (pengirim.trim().length < 2) return setGalat("Isi nama pengirim sesuai rekening yang dipakai transfer.");
    if (!bukti) return setGalat("Unggah foto bukti transfer.");
    setMengirim(true);
    try {
      const fd = new FormData();
      fd.append("data", JSON.stringify({
        outlet, tanggal, jam, cara, alamat: cara === "antar" ? alamat.trim() : "", nama: nama.trim(), noWhatsapp: wa.replace(/[^0-9]/g, ""),
        catatan: catatan.trim(), namaPengirim: pengirim.trim(), dpAmount: dp,
        items: keranjang.map((b) => ({ menuId: b.menuId, varianId: b.varianId, addonIds: b.addonIds, jumlah: b.jumlah, catatan: b.catatan })),
      }));
      fd.append("file", await perkecilGambar(bukti));
      const res = await fetch("/api/pre-order", { method: "POST", body: fd });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setGalat(json?.error || "Pesanan gagal dikirim. Periksa sinyal lalu coba lagi.");
        setMengirim(false);
        return;
      }
      router.push(`/pre-order/${json.token}`);
    } catch {
      setGalat("Pesanan gagal dikirim karena koneksi terputus. Coba lagi.");
      setMengirim(false);
    }
  }

  if (!outlet) {
    return (
      <div className="min-h-screen bg-[#FDF6EC] flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-[#5C3D1A] font-serif text-xl font-bold">Pilih outlet dulu</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button onClick={() => router.replace("/pre-order?outlet=solo")} className="py-4 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Solo</button>
            <button onClick={() => router.replace("/pre-order?outlet=jogja")} className="py-4 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Yogyakarta</button>
          </div>
        </div>
      </div>
    );
  }

  const opsiVarian = pilih ? varian.filter((v) => v.menu_id === pilih.Id) : [];
  const opsiAddon = pilih ? addon.filter((a) => a.menu_id === pilih.Id) : [];
  const satuanPilih = pilih ? pilih.harga + (varian.find((v) => v.Id === pilihVarian)?.harga_tambahan || 0) + addon.filter((a) => pilihAddon.includes(a.Id)).reduce((s, a) => s + a.harga_tambahan, 0) : 0;
  const inputCls = "w-full rounded-xl border-2 border-[#E8DCC8] bg-white px-4 py-3 text-[#5C3D1A] text-base focus:outline-none focus:border-[#C8973E]";
  const labelCls = "block text-sm font-bold text-[#5C3D1A] mb-1.5";

  return (
    <div className="min-h-screen bg-[#FDF6EC] pb-32">
      {/* Kepala */}
      <div className="bg-[#1a0f07] text-white">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => (langkah === 1 ? router.push("/") : setLangkah((langkah - 1) as 1 | 2))} aria-label="Kembali" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-lg">←</button>
          <Image src="/logo.PNG" alt="Yassalam" width={36} height={36} />
          <div className="flex-1 min-w-0">
            <p className="font-serif text-[#C8973E] text-lg leading-tight">Pre Order</p>
            <p className="text-xs text-white/70">Yassalam {OUTLET_LABEL[outlet]}</p>
          </div>
        </div>
        <div className="max-w-2xl mx-auto px-4 pb-4 grid grid-cols-3 gap-2 text-xs font-bold">
          {["Jadwal", "Menu", "Data & Bayar"].map((t, i) => (
            <div key={t} className={`rounded-lg py-2 text-center ${langkah === i + 1 ? "bg-[#C8973E] text-white" : langkah > i + 1 ? "bg-[#C8973E]/30 text-[#F1E2C4]" : "bg-white/10 text-white/60"}`}>{i + 1}. {t}</div>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-center text-[#8B7355] py-16">Memuat menu…</p>
      ) : langkah === 1 ? (
        /* ===== LANGKAH 1: JADWAL ===== */
        <div className="max-w-2xl mx-auto px-4 mt-6 space-y-5">
          <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5 space-y-5">
            <div>
              <label htmlFor="tgl" className={labelCls}>Tanggal</label>
              <input id="tgl" type="date" min={tglMin} max={tglMax} value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={inputCls} />
              <p className="text-xs text-[#8B7355] mt-1.5">Pre Order paling cepat untuk {aturan.minHari <= 1 ? "besok" : `${aturan.minHari} hari lagi`}, paling jauh {aturan.maxHari} hari ke depan.</p>
              {liburTerpilih && <p className="text-sm text-[#A33A2F] font-bold mt-2">Outlet libur di tanggal ini{liburTerpilih.alasan ? `: ${liburTerpilih.alasan}` : ""}. Pilih tanggal lain.</p>}
            </div>
            <div>
              <p className={labelCls}>Jam</p>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {pilihanJam.map((j) => (
                  <button key={j} onClick={() => setJam(j)} className={`py-2.5 rounded-xl text-sm font-bold border-2 ${jam === j ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-white border-[#E8DCC8] text-[#5C3D1A]"}`}>{j}</button>
                ))}
              </div>
            </div>
            <div>
              <p className={labelCls}>Cara terima pesanan</p>
              <div className="grid grid-cols-2 gap-3">
                {(["ambil", "antar"] as const).map((c) => (
                  <button key={c} onClick={() => setCara(c)} className={`py-3 rounded-xl font-bold border-2 ${cara === c ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-white border-[#E8DCC8] text-[#5C3D1A]"}`}>{c === "ambil" ? "Ambil di outlet" : "Diantar"}</button>
                ))}
              </div>
              {cara === "antar" && (
                <div className="mt-3">
                  <label htmlFor="alamat" className={labelCls}>Alamat pengantaran</label>
                  <textarea id="alamat" rows={3} value={alamat} onChange={(e) => setAlamat(e.target.value)} placeholder="Nama jalan, nomor rumah, patokan" className={inputCls} />
                  <p className="text-xs text-[#8B7355] mt-1.5">Ongkos kirim dikonfirmasi admin lewat WhatsApp.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : langkah === 2 ? (
        /* ===== LANGKAH 2: MENU ===== */
        <>
          <div className="sticky top-0 z-10 bg-[#FDF6EC] border-b border-[#E8DCC8]">
            <div className="max-w-2xl mx-auto px-4 py-3 flex gap-2 overflow-x-auto">
              {kategori.map((k) => (
                <button key={k.Id} onClick={() => setAktifKat(k.Id)} className={`shrink-0 px-5 py-2.5 rounded-xl text-sm font-bold border-2 ${aktifKat === k.Id ? "bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white border-transparent" : "bg-white border-[#E8DCC8] text-[#8B7355]"}`}>{k.nama}</button>
              ))}
            </div>
          </div>
          <div className="max-w-2xl mx-auto px-4 mt-4 space-y-3">
            {paket.filter((p) => p.kategori_id === aktifKat).map((p) => {
              const diKeranjang = keranjang.filter((b) => b.menuId === p.Id).reduce((s, b) => s + b.jumlah, 0);
              return (
                <div key={p.Id} className="bg-white border border-[#E8DCC8] rounded-2xl p-3 flex gap-3">
                  <div className="w-20 h-20 rounded-xl bg-[#F6EBD8] overflow-hidden shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.foto_url && <img src={p.foto_url} alt="" loading="lazy" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[#5C3D1A] font-serif">{p.nama_paket}</p>
                    {p.deskripsi && <p className="text-xs text-[#8B7355] mt-0.5 line-clamp-2">{p.deskripsi}</p>}
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-[#A67B2E] font-bold text-sm">{rp(p.harga)}</p>
                      <button onClick={() => bukaPilih(p)} className="h-9 px-4 rounded-full bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white text-sm font-bold">{diKeranjang > 0 ? `${diKeranjang} dipilih · +` : "Tambah"}</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* ===== LANGKAH 3: DATA & PEMBAYARAN ===== */
        <div className="max-w-2xl mx-auto px-4 mt-6 space-y-5">
          <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5">
            <p className="font-bold text-[#5C3D1A] font-serif text-lg">Pesanan Anda</p>
            <p className="text-sm text-[#8B7355] mt-1">{cara === "antar" ? "Diantar" : "Diambil"} · {tanggal.split("-").reverse().join("/")} · {jam}</p>
            <div className="mt-4 space-y-3">
              {keranjang.map((b) => (
                <div key={b.key} className="flex gap-3 items-start">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[#5C3D1A] text-sm">{b.nama}</p>
                    {(b.varianNama || b.addonNama.length > 0 || b.catatan) && (
                      <p className="text-xs text-[#8B7355]">{[b.varianNama, ...b.addonNama, b.catatan && `"${b.catatan}"`].filter(Boolean).join(" · ")}</p>
                    )}
                    <p className="text-xs text-[#A67B2E] font-bold mt-0.5">{rp(b.satuan * b.jumlah)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => ubahJumlah(b.key, -1)} aria-label={`Kurangi ${b.nama}`} className="w-9 h-9 rounded-full border-2 border-[#E8DCC8] text-[#5C3D1A] font-bold">−</button>
                    <span className="w-6 text-center font-bold text-[#5C3D1A]">{b.jumlah}</span>
                    <button onClick={() => ubahJumlah(b.key, 1)} aria-label={`Tambah ${b.nama}`} className="w-9 h-9 rounded-full border-2 border-[#E8DCC8] text-[#5C3D1A] font-bold">+</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-[#E8DCC8] mt-4 pt-3 space-y-1 text-sm">
              <div className="flex justify-between text-[#8B7355]"><span>Subtotal</span><span>{rp(subtotal)}</span></div>
              <div className="flex justify-between text-[#8B7355]"><span>Pajak 10%</span><span>{rp(pajak)}</span></div>
              <div className="flex justify-between text-[#5C3D1A] font-bold text-base"><span>Total</span><span>{rp(total)}</span></div>
            </div>
          </div>

          <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5 space-y-4">
            <p className="font-bold text-[#5C3D1A] font-serif text-lg">Data pemesan</p>
            <div><label htmlFor="nama" className={labelCls}>Nama</label><input id="nama" value={nama} onChange={(e) => setNama(e.target.value)} className={inputCls} autoComplete="name" /></div>
            <div><label htmlFor="wa" className={labelCls}>No. WhatsApp</label><input id="wa" inputMode="numeric" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="08xxxxxxxxxx" className={inputCls} autoComplete="tel" /></div>
            <div><label htmlFor="cat" className={labelCls}>Catatan untuk outlet (opsional)</label><textarea id="cat" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputCls} /></div>
          </div>

          <div className="bg-white border border-[#E8DCC8] rounded-2xl p-5 space-y-4">
            <p className="font-bold text-[#5C3D1A] font-serif text-lg">Pembayaran DP</p>
            <p className="text-sm text-[#8B7355]">Uang muka minimal 50% dari total. Sisanya dibayar saat pesanan {cara === "antar" ? "diantar" : "diambil"}.</p>
            <div className="grid grid-cols-3 gap-2">
              {([["50", `50%`], ["lunas", "Lunas"], ["lain", "Nominal lain"]] as const).map(([k, t]) => (
                <button key={k} onClick={() => setDpMode(k)} className={`py-3 rounded-xl text-sm font-bold border-2 ${dpMode === k ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-white border-[#E8DCC8] text-[#5C3D1A]"}`}>{t}</button>
              ))}
            </div>
            {dpMode === "lain" && (
              <div><label htmlFor="dpl" className={labelCls}>Nominal DP (min. {rp(dpMin)})</label><input id="dpl" inputMode="numeric" value={dpLain} onChange={(e) => setDpLain(e.target.value)} className={inputCls} /></div>
            )}
            <div className="rounded-xl bg-[#FDF6EC] p-4 text-sm space-y-1">
              <div className="flex justify-between font-bold text-[#5C3D1A] text-base"><span>Transfer sekarang</span><span>{rp(dp)}</span></div>
              <div className="flex justify-between text-[#8B7355]"><span>Sisa saat {cara === "antar" ? "diantar" : "diambil"}</span><span>{rp(Math.max(0, total - dp))}</span></div>
            </div>
            <div className="rounded-xl border-2 border-[#C8973E]/40 p-4">
              <p className="text-xs font-bold text-[#8B7355] uppercase tracking-wider">Transfer ke</p>
              <p className="text-[#5C3D1A] font-bold mt-1">{aturan.bank}</p>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[#5C3D1A] font-bold text-xl tracking-wider">{aturan.nomor}</p>
                <button onClick={salinNomor} className="px-4 py-2 rounded-lg bg-[#F6EBD8] text-[#6B4A12] text-sm font-bold">{tersalin ? "Tersalin" : "Salin"}</button>
              </div>
              <p className="text-sm text-[#5C3D1A]">a.n. {aturan.namaRek}</p>
            </div>
            <div><label htmlFor="pengirim" className={labelCls}>Nama pengirim (sesuai rekening yang dipakai transfer)</label><input id="pengirim" value={pengirim} onChange={(e) => setPengirim(e.target.value)} className={inputCls} /></div>
            <div>
              <label htmlFor="bukti" className={labelCls}>Foto bukti transfer</label>
              <input id="bukti" type="file" accept="image/*" onChange={(e) => setBukti(e.target.files?.[0] ?? null)} className="block w-full text-sm text-[#5C3D1A] file:mr-3 file:rounded-lg file:border-0 file:bg-[#F6EBD8] file:px-4 file:py-2.5 file:font-bold file:text-[#6B4A12]" />
              <p className="text-xs text-[#8B7355] mt-1.5">Foto atau tangkapan layar dari m-banking (JPG/PNG).</p>
            </div>
          </div>
          {galat && <p role="alert" className="text-sm font-bold text-[#A33A2F] bg-[#FAEAE7] rounded-xl p-3">{galat}</p>}
        </div>
      )}

      {/* Tombol bawah */}
      {!loading && (
        <div className="fixed bottom-0 inset-x-0 bg-white border-t border-[#E8DCC8] z-20">
          <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
            {langkah === 2 && (
              <div className="flex-1 min-w-0">
                <p className="text-xs text-[#8B7355]">{jumlahPorsi} item</p>
                <p className="font-bold text-[#5C3D1A]">{rp(subtotal)}</p>
              </div>
            )}
            {langkah === 1 && <button disabled={!jadwalSiap} onClick={() => setLangkah(2)} className="flex-1 h-14 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold disabled:opacity-40">Lanjut pilih menu</button>}
            {langkah === 2 && <button disabled={keranjang.length === 0} onClick={() => setLangkah(3)} className="h-14 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold disabled:opacity-40">Lanjut</button>}
            {langkah === 3 && <button disabled={mengirim || keranjang.length === 0} onClick={kirim} className="flex-1 h-14 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold disabled:opacity-50">{mengirim ? "Mengirim…" : "Kirim Pre Order"}</button>}
          </div>
        </div>
      )}

      {/* Jendela pilih menu */}
      {pilih && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center" onClick={() => setPilih(null)}>
          <div role="dialog" aria-modal="true" aria-label={pilih.nama_paket} className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 space-y-4">
              <div className="flex justify-between gap-3">
                <div><p className="font-bold text-[#5C3D1A] font-serif text-lg">{pilih.nama_paket}</p><p className="text-[#A67B2E] font-bold text-sm">{rp(pilih.harga)}</p></div>
                <button onClick={() => setPilih(null)} aria-label="Tutup" className="w-10 h-10 rounded-full bg-[#F6EBD8] text-[#5C3D1A] font-bold">✕</button>
              </div>
              {opsiVarian.length > 0 && (
                <div>
                  <p className={labelCls}>Pilih varian</p>
                  <div className="space-y-2">
                    {opsiVarian.map((v) => (
                      <label key={v.Id} className={`flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 cursor-pointer ${pilihVarian === v.Id ? "border-[#C8973E] bg-[#FDF6EC]" : "border-[#E8DCC8]"}`}>
                        <span className="flex items-center gap-3"><input type="radio" name="varian" checked={pilihVarian === v.Id} onChange={() => setPilihVarian(v.Id)} className="accent-[#C8973E]" /><span className="font-bold text-[#5C3D1A] text-sm">{v.nama}</span></span>
                        <span className="text-xs text-[#8B7355]">{v.harga_tambahan > 0 ? `+${rp(v.harga_tambahan)}` : ""}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {opsiAddon.length > 0 && (
                <div>
                  <p className={labelCls}>Tambahan (opsional)</p>
                  <div className="space-y-2">
                    {opsiAddon.map((a) => (
                      <label key={a.Id} className={`flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 cursor-pointer ${pilihAddon.includes(a.Id) ? "border-[#C8973E] bg-[#FDF6EC]" : "border-[#E8DCC8]"}`}>
                        <span className="flex items-center gap-3"><input type="checkbox" checked={pilihAddon.includes(a.Id)} onChange={() => setPilihAddon((p) => (p.includes(a.Id) ? p.filter((x) => x !== a.Id) : [...p, a.Id]))} className="accent-[#C8973E]" /><span className="font-bold text-[#5C3D1A] text-sm">{a.nama}</span></span>
                        <span className="text-xs text-[#8B7355]">{a.harga_tambahan > 0 ? `+${rp(a.harga_tambahan)}` : "Gratis"}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div><label htmlFor="ccat" className={labelCls}>Catatan menu (opsional)</label><input id="ccat" value={pilihCatatan} onChange={(e) => setPilihCatatan(e.target.value)} placeholder="mis. tidak pedas" className={inputCls} /></div>
              <div className="flex items-center justify-between">
                <p className={labelCls}>Jumlah</p>
                <div className="flex items-center gap-3">
                  <button onClick={() => setPilihJumlah((j) => Math.max(1, j - 1))} aria-label="Kurangi" className="w-11 h-11 rounded-full border-2 border-[#E8DCC8] text-[#5C3D1A] font-bold text-lg">−</button>
                  <span className="w-8 text-center font-bold text-[#5C3D1A] text-lg">{pilihJumlah}</span>
                  <button onClick={() => setPilihJumlah((j) => Math.min(500, j + 1))} aria-label="Tambah" className="w-11 h-11 rounded-full border-2 border-[#E8DCC8] text-[#5C3D1A] font-bold text-lg">+</button>
                </div>
              </div>
              <button onClick={tambahKeKeranjang} className="w-full h-14 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Tambah · {rp(satuanPilih * pilihJumlah)}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PreOrderPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FDF6EC]" />}>
      <PreOrderForm />
    </Suspense>
  );
}
