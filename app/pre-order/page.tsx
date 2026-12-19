"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tglBagian = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  return { hari: HARI[d.getUTCDay()], tgl: d.getUTCDate(), bulan: BULAN[d.getUTCMonth()] };
};
// Jam dikelompokkan per waktu supaya pelanggan hanya melihat beberapa pilihan sekaligus
const WAKTU = [
  { k: "pagi", label: "Pagi", dari: 0, sampai: 11 * 60 + 59 },
  { k: "siang", label: "Siang", dari: 12 * 60, sampai: 14 * 60 + 59 },
  { k: "sore", label: "Sore", dari: 15 * 60, sampai: 17 * 60 + 59 },
  { k: "malam", label: "Malam", dari: 18 * 60, sampai: 24 * 60 },
] as const;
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
  const [waktu, setWaktu] = useState<string>("");
  const tglLainRef = useRef<HTMLInputElement>(null);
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
  const [buktiUrl, setBuktiUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!bukti) return;
    const u = URL.createObjectURL(bukti);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBuktiUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [bukti]);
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
  const kelompokJam = WAKTU.map((w) => ({ ...w, jam: pilihanJam.filter((j) => { const m = menitDari(j) ?? 0; return m >= w.dari && m <= w.sampai; }) })).filter((w) => w.jam.length > 0);
  const waktuAktif = kelompokJam.find((w) => w.k === waktu) ?? kelompokJam.find((w) => w.jam.includes(jam)) ?? kelompokJam[0];
  const tanggalCepat = Array.from({ length: Math.min(14, aturan.maxHari - aturan.minHari + 1) }, (_, i) => addDays(tglMin, i));
  const liburPada = (iso: string) => libur.some((l) => l.tanggal_mulai <= iso && l.tanggal_selesai >= iso);

  const subtotal = keranjang.reduce((s, b) => s + b.satuan * b.jumlah, 0);
  const pajak = 0; // Pre-Order tanpa pajak, sama seperti PO di POS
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
  const inputCls = "w-full rounded-xl border border-[#EADFCB] bg-white px-4 py-3 text-[#3D2810] text-base placeholder:text-[#B9A483] focus:outline-none focus:border-[#C8973E] focus:ring-1 focus:ring-[#C8973E]";
  const tombolUtama = "flex-1 h-14 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold disabled:opacity-40 transition";
  const punyaVarianHarga = (p: Paket) => varian.some((v) => v.menu_id === p.Id && v.harga_tambahan > 0);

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
        <div className="max-w-2xl mx-auto px-4 pb-4">
          <div className="grid grid-cols-3 gap-1.5">
            {["Jadwal", "Menu", "Data & Bayar"].map((t, i) => (
              <div key={t}>
                <div className={`h-1 rounded-full ${langkah >= i + 1 ? "bg-[#C8973E]" : "bg-white/15"}`} />
                <p className={`mt-1.5 text-[11px] font-semibold ${langkah === i + 1 ? "text-[#E9C77E]" : "text-white/50"}`}>{t}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-center text-[#8B7355] py-16">Memuat menu…</p>
      ) : langkah === 1 ? (
        /* ===== LANGKAH 1: JADWAL ===== */
        <div className="max-w-2xl mx-auto px-4 mt-6 space-y-7">
          <section>
            <h2 className="text-[15px] font-bold text-[#5C3D1A] mb-3">Kapan pesanannya?</h2>
            <div className="-mx-4 px-4 scroll-px-4 flex gap-2 overflow-x-auto pb-1 snap-x">
              {tanggalCepat.map((t) => {
                const b = tglBagian(t);
                const tutup = liburPada(t);
                const aktif = tanggal === t;
                return (
                  <button
                    key={t}
                    disabled={tutup}
                    onClick={() => setTanggal(t)}
                    className={`snap-start shrink-0 w-[68px] rounded-2xl py-3 text-center border transition ${aktif ? "bg-[#1a0f07] border-[#1a0f07] text-white shadow-md" : tutup ? "bg-[#F4EEE4] border-transparent text-[#C9B89C]" : "bg-white border-[#EADFCB] text-[#5C3D1A] hover:border-[#C8973E]"}`}
                  >
                    <span className={`block text-[11px] font-semibold ${aktif ? "text-[#E9C77E]" : "text-[#A08A6A]"}`}>{t === addDays(hariIni, 1) ? "Besok" : b.hari}</span>
                    <span className="block text-xl font-bold leading-tight mt-0.5">{b.tgl}</span>
                    <span className={`block text-[11px] ${aktif ? "text-white/70" : "text-[#A08A6A]"}`}>{tutup ? "Libur" : b.bulan}</span>
                  </button>
                );
              })}
              <button
                onClick={() => (tglLainRef.current?.showPicker ? tglLainRef.current.showPicker() : tglLainRef.current?.click())}
                className={`relative shrink-0 w-[68px] rounded-2xl py-3 text-center border border-dashed ${tanggal && !tanggalCepat.includes(tanggal) ? "bg-[#1a0f07] border-[#1a0f07] text-white" : "bg-white border-[#D9C7A6] text-[#8B7355]"}`}
              >
                {tanggal && !tanggalCepat.includes(tanggal) ? (
                  <>
                    <span className="block text-[11px] font-semibold text-[#E9C77E]">{tglBagian(tanggal).hari}</span>
                    <span className="block text-xl font-bold leading-tight mt-0.5">{tglBagian(tanggal).tgl}</span>
                    <span className="block text-[11px] text-white/70">{tglBagian(tanggal).bulan}</span>
                  </>
                ) : (
                  <span className="block text-[11px] font-semibold leading-snug pt-2">Tanggal<br />lain</span>
                )}
                <input ref={tglLainRef} type="date" min={tglMin} max={tglMax} value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="absolute inset-0 opacity-0 pointer-events-none" tabIndex={-1} aria-label="Pilih tanggal lain" />
              </button>
            </div>
            {liburTerpilih && <p className="text-sm text-[#A33A2F] font-semibold mt-2">Outlet libur di tanggal ini{liburTerpilih.alasan ? `: ${liburTerpilih.alasan}` : ""}. Pilih tanggal lain.</p>}
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-[#5C3D1A] mb-3">Jam berapa?</h2>
            <div className="bg-[#F1E7D6] rounded-2xl p-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${kelompokJam.length}, minmax(0, 1fr))` }}>
              {kelompokJam.map((w) => (
                <button key={w.k} onClick={() => setWaktu(w.k)} className={`py-2 rounded-xl text-sm font-semibold transition ${waktuAktif?.k === w.k ? "bg-white text-[#5C3D1A] shadow-sm" : "text-[#8B7355]"}`}>
                  {w.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-3">
              {waktuAktif?.jam.map((j) => (
                <button key={j} onClick={() => setJam(j)} className={`h-11 rounded-xl text-sm font-bold border transition ${jam === j ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-white border-[#EADFCB] text-[#5C3D1A] hover:border-[#C8973E]"}`}>
                  {j.replace(":", ".")}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-[#5C3D1A] mb-3">Diambil atau diantar?</h2>
            <div className="grid grid-cols-2 gap-3">
              {([
                { k: "ambil", judul: "Ambil sendiri", ket: `Di outlet ${OUTLET_LABEL[outlet]}`, ikon: "M4 10h16l-1.5 9h-13zM8 10V7a4 4 0 0 1 8 0v3" },
                { k: "antar", judul: "Diantar", ket: "Ongkir via WhatsApp", ikon: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" },
              ] as const).map((c) => (
                <button key={c.k} onClick={() => setCara(c.k)} className={`text-left rounded-2xl p-4 border transition ${cara === c.k ? "bg-[#FBF3E4] border-[#C8973E] ring-1 ring-[#C8973E]" : "bg-white border-[#EADFCB]"}`}>
                  <svg viewBox="0 0 24 24" className={`w-6 h-6 ${cara === c.k ? "text-[#A67B2E]" : "text-[#B9A483]"}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={c.ikon} /></svg>
                  <span className="block font-bold text-[#5C3D1A] mt-2">{c.judul}</span>
                  <span className="block text-xs text-[#8B7355] mt-0.5">{c.ket}</span>
                </button>
              ))}
            </div>
            {cara === "antar" && (
              <textarea id="alamat" rows={3} value={alamat} onChange={(e) => setAlamat(e.target.value)} placeholder="Alamat lengkap: jalan, nomor rumah, patokan" aria-label="Alamat pengantaran" className={`${inputCls} mt-3`} />
            )}
          </section>
        </div>
      ) : langkah === 2 ? (
        /* ===== LANGKAH 2: MENU ===== */
        <>
          <div className="sticky top-0 z-10 bg-[#FDF6EC]/95 backdrop-blur border-b border-[#EADFCB]">
            <div className="max-w-2xl mx-auto px-4 py-3 flex gap-1.5 overflow-x-auto">
              {kategori.map((k) => (
                <button key={k.Id} onClick={() => setAktifKat(k.Id)} className={`shrink-0 px-4 h-9 rounded-full text-sm font-semibold transition ${aktifKat === k.Id ? "bg-[#1a0f07] text-white" : "text-[#8B7355] hover:bg-[#F1E7D6]"}`}>
                  {k.nama}
                </button>
              ))}
            </div>
          </div>
          <div className="max-w-2xl mx-auto px-4 mt-4">
            <div className="bg-white border border-[#EADFCB] rounded-2xl divide-y divide-[#F1E7D6] overflow-hidden">
              {paket.filter((p) => p.kategori_id === aktifKat).map((p) => {
                const diKeranjang = keranjang.filter((b) => b.menuId === p.Id).reduce((s, b) => s + b.jumlah, 0);
                return (
                  <button key={p.Id} onClick={() => bukaPilih(p)} className="w-full text-left p-3 flex gap-3 items-center hover:bg-[#FDF9F2] transition">
                    <div className="relative w-[72px] h-[72px] rounded-xl bg-[#F6EBD8] overflow-hidden shrink-0 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.foto_url ? <img src={p.foto_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <svg viewBox="0 0 24 24" className="w-7 h-7 text-[#D9C29A]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 13h16a8 8 0 0 1-16 0zM12 5v2M9 6l.5 1.5M15 6l-.5 1.5" /></svg>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#3D2810] leading-snug">{p.nama_paket}</p>
                      {p.deskripsi && <p className="text-xs text-[#8B7355] mt-0.5 line-clamp-1">{p.deskripsi}</p>}
                      <p className="text-sm font-bold text-[#A67B2E] mt-1">{punyaVarianHarga(p) ? "mulai " : ""}{rp(p.harga)}</p>
                    </div>
                    {diKeranjang > 0 ? (
                      <span className="shrink-0 min-w-9 h-9 px-2 rounded-full bg-[#1a0f07] text-white text-sm font-bold flex items-center justify-center">{diKeranjang}</span>
                    ) : (
                      <span aria-hidden className="shrink-0 w-9 h-9 rounded-full border border-[#C8973E] text-[#A67B2E] text-xl leading-none flex items-center justify-center">+</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        /* ===== LANGKAH 3: DATA & PEMBAYARAN ===== */
        <div className="max-w-2xl mx-auto px-4 mt-6 space-y-7">
          <section>
            <div className="flex items-end justify-between mb-3">
              <h2 className="text-[15px] font-bold text-[#5C3D1A]">Pesanan Anda</h2>
              <button onClick={() => setLangkah(2)} className="text-sm font-semibold text-[#A67B2E]">+ Tambah menu</button>
            </div>
            <div className="bg-white border border-[#EADFCB] rounded-2xl">
              <div className="px-4 py-3 flex items-center gap-2 text-sm text-[#5C3D1A] border-b border-[#F1E7D6]">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#A67B2E]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
                <span className="font-semibold">{tanggal ? `${tglBagian(tanggal).hari}, ${tglBagian(tanggal).tgl} ${tglBagian(tanggal).bulan}` : ""} · {jam.replace(":", ".")}</span>
                <span className="text-[#8B7355]">· {cara === "antar" ? "Diantar" : "Ambil sendiri"}</span>
              </div>
              <div className="divide-y divide-[#F1E7D6]">
                {keranjang.map((b) => (
                  <div key={b.key} className="px-4 py-3 flex gap-3 items-center">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#3D2810] text-sm">{b.nama}</p>
                      {(b.varianNama || b.addonNama.length > 0 || b.catatan) && (
                        <p className="text-xs text-[#8B7355] mt-0.5">{[b.varianNama, ...b.addonNama, b.catatan && `"${b.catatan}"`].filter(Boolean).join(" · ")}</p>
                      )}
                      <p className="text-sm text-[#A67B2E] font-bold mt-0.5">{rp(b.satuan * b.jumlah)}</p>
                    </div>
                    <div className="flex items-center rounded-full border border-[#EADFCB]">
                      <button onClick={() => ubahJumlah(b.key, -1)} aria-label={`Kurangi ${b.nama}`} className="w-9 h-9 text-[#5C3D1A] text-lg">−</button>
                      <span className="w-6 text-center font-bold text-sm text-[#3D2810]">{b.jumlah}</span>
                      <button onClick={() => ubahJumlah(b.key, 1)} aria-label={`Tambah ${b.nama}`} className="w-9 h-9 text-[#5C3D1A] text-lg">+</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 flex justify-between items-center border-t border-[#F1E7D6] bg-[#FDF9F2] rounded-b-2xl">
                <span className="text-sm text-[#8B7355]">Total · {jumlahPorsi} item</span>
                <span className="font-bold text-lg text-[#3D2810]">{rp(total)}</span>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-[#5C3D1A] mb-3">Atas nama siapa?</h2>
            <div className="space-y-3">
              <input id="nama" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama lengkap" aria-label="Nama" className={inputCls} autoComplete="name" />
              <input id="wa" inputMode="numeric" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="No. WhatsApp, mis. 0812xxxxxxx" aria-label="No. WhatsApp" className={inputCls} autoComplete="tel" />
              <textarea id="cat" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan untuk outlet (opsional)" aria-label="Catatan untuk outlet" className={inputCls} />
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-[#5C3D1A] mb-1">Bayar uang muka</h2>
            <p className="text-sm text-[#8B7355] mb-3">Minimal 50%. Sisanya dibayar saat pesanan {cara === "antar" ? "diantar" : "diambil"}.</p>
            <div className="bg-[#F1E7D6] rounded-2xl p-1 grid grid-cols-3 gap-1">
              {([["50", "DP 50%"], ["lunas", "Lunas"], ["lain", "Nominal lain"]] as const).map(([k, t]) => (
                <button key={k} onClick={() => setDpMode(k)} className={`py-2 rounded-xl text-sm font-semibold transition ${dpMode === k ? "bg-white text-[#5C3D1A] shadow-sm" : "text-[#8B7355]"}`}>{t}</button>
              ))}
            </div>
            {dpMode === "lain" && (
              <input id="dpl" inputMode="numeric" value={dpLain} onChange={(e) => setDpLain(e.target.value)} placeholder={`Nominal DP, minimal ${rp(dpMin)}`} aria-label="Nominal DP" className={`${inputCls} mt-3`} />
            )}

            <div className="mt-4 rounded-2xl bg-[#1a0f07] text-white p-5">
              <p className="text-xs text-white/60">Transfer sekarang</p>
              <p className="text-3xl font-bold text-[#E9C77E] mt-0.5">{rp(dp)}</p>
              <p className="text-xs text-white/60 mt-1">Sisa saat {cara === "antar" ? "diantar" : "diambil"}: {rp(Math.max(0, total - dp))}</p>
              <div className="h-px bg-white/10 my-4" />
              <p className="text-xs text-white/60">{aturan.bank}</p>
              <div className="flex items-center justify-between gap-3 mt-0.5">
                <p className="text-xl font-bold tracking-wider">{aturan.nomor}</p>
                <button onClick={salinNomor} className={`shrink-0 px-4 h-9 rounded-full text-sm font-bold transition ${tersalin ? "bg-[#2D6A45] text-white" : "bg-[#C8973E] text-white"}`}>{tersalin ? "Tersalin ✓" : "Salin"}</button>
              </div>
              <p className="text-sm text-white/80 mt-0.5">a.n. {aturan.namaRek}</p>
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-[#5C3D1A] mb-3">Sudah transfer?</h2>
            <div className="space-y-3">
              <input id="pengirim" value={pengirim} onChange={(e) => setPengirim(e.target.value)} placeholder="Nama pemilik rekening pengirim" aria-label="Nama pengirim" className={inputCls} />
              <label htmlFor="bukti" className={`flex items-center gap-4 rounded-2xl border border-dashed p-4 cursor-pointer transition ${bukti ? "border-[#C8973E] bg-[#FBF3E4]" : "border-[#D9C7A6] bg-white hover:border-[#C8973E]"}`}>
                <div className="w-14 h-14 rounded-xl bg-[#F6EBD8] overflow-hidden shrink-0 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {bukti && buktiUrl ? <img src={buktiUrl} alt="" className="w-full h-full object-cover" /> : <svg viewBox="0 0 24 24" className="w-6 h-6 text-[#A67B2E]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[#3D2810] text-sm">{bukti ? "Bukti transfer terpilih" : "Unggah bukti transfer"}</p>
                  <p className="text-xs text-[#8B7355] mt-0.5 truncate">{bukti ? `${bukti.name} · ketuk untuk ganti` : "Foto atau tangkapan layar m-banking"}</p>
                </div>
                <input id="bukti" type="file" accept="image/*" onChange={(e) => setBukti(e.target.files?.[0] ?? null)} className="sr-only" />
              </label>
            </div>
          </section>
          {galat && <p role="alert" className="text-sm font-semibold text-[#A33A2F] bg-[#FAEAE7] rounded-xl p-3">{galat}</p>}
        </div>
      )}

      {/* Tombol bawah */}
      {!loading && (
        <div className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-[#EADFCB] z-20">
          <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
            {langkah === 1 && tanggal && jam && (
              <div className="min-w-0">
                <p className="text-xs text-[#8B7355]">{tglBagian(tanggal).hari}, {tglBagian(tanggal).tgl} {tglBagian(tanggal).bulan}</p>
                <p className="font-bold text-[#5C3D1A]">{jam.replace(":", ".")} · {cara === "ambil" ? "Ambil" : "Diantar"}</p>
              </div>
            )}
            {langkah === 2 && (
              <div className="flex-1 min-w-0">
                <p className="text-xs text-[#8B7355]">{jumlahPorsi > 0 ? `${jumlahPorsi} item dipilih` : "Belum ada menu"}</p>
                <p className="font-bold text-[#5C3D1A]">{rp(subtotal)}</p>
              </div>
            )}
            {langkah === 3 && (
              <div className="min-w-0">
                <p className="text-xs text-[#8B7355]">Transfer</p>
                <p className="font-bold text-[#5C3D1A]">{rp(dp)}</p>
              </div>
            )}
            {langkah === 1 && <button disabled={!jadwalSiap} onClick={() => setLangkah(2)} className={tombolUtama}>Lanjut pilih menu</button>}
            {langkah === 2 && <button disabled={keranjang.length === 0} onClick={() => setLangkah(3)} className={`${tombolUtama} max-w-[200px]`}>Lanjut</button>}
            {langkah === 3 && <button disabled={mengirim || keranjang.length === 0} onClick={kirim} className={tombolUtama}>{mengirim ? "Mengirim…" : "Kirim Pre Order"}</button>}
          </div>
        </div>
      )}

      {/* Jendela pilih menu */}
      {pilih && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center" onClick={() => setPilih(null)}>
          <div role="dialog" aria-modal="true" aria-label={pilih.nama_paket} className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            {pilih.foto_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pilih.foto_url} alt="" className="w-full h-44 object-cover sm:rounded-t-3xl rounded-t-3xl" />
            )}
            <div className="p-5 space-y-5">
              <div className="flex justify-between gap-3">
                <div>
                  <p className="font-bold text-[#3D2810] text-lg leading-snug">{pilih.nama_paket}</p>
                  {pilih.deskripsi && <p className="text-sm text-[#8B7355] mt-1">{pilih.deskripsi}</p>}
                </div>
                <button onClick={() => setPilih(null)} aria-label="Tutup" className="shrink-0 w-9 h-9 rounded-full bg-[#F1E7D6] text-[#5C3D1A]">✕</button>
              </div>
              {opsiVarian.length > 0 && (
                <div>
                  <p className="text-sm font-bold text-[#5C3D1A] mb-2">Pilih varian</p>
                  <div className="grid grid-cols-2 gap-2">
                    {opsiVarian.map((v) => (
                      <button key={v.Id} onClick={() => setPilihVarian(v.Id)} className={`text-left rounded-xl border px-3 py-2.5 transition ${pilihVarian === v.Id ? "border-[#1a0f07] bg-[#1a0f07] text-white" : "border-[#EADFCB] text-[#3D2810]"}`}>
                        <span className="block text-sm font-semibold leading-snug">{v.nama}</span>
                        <span className={`block text-xs mt-0.5 ${pilihVarian === v.Id ? "text-[#E9C77E]" : "text-[#8B7355]"}`}>{rp(pilih.harga + v.harga_tambahan)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {opsiAddon.length > 0 && (
                <div>
                  <p className="text-sm font-bold text-[#5C3D1A] mb-2">Tambahan <span className="font-normal text-[#8B7355]">· opsional</span></p>
                  <div className="space-y-2">
                    {opsiAddon.map((a) => {
                      const on = pilihAddon.includes(a.Id);
                      return (
                        <button key={a.Id} onClick={() => setPilihAddon((p) => (p.includes(a.Id) ? p.filter((x) => x !== a.Id) : [...p, a.Id]))} className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${on ? "border-[#C8973E] bg-[#FBF3E4]" : "border-[#EADFCB]"}`}>
                          <span className="flex items-center gap-3">
                            <span className={`w-5 h-5 rounded-md border flex items-center justify-center text-xs ${on ? "bg-[#C8973E] border-[#C8973E] text-white" : "border-[#D9C7A6]"}`}>{on ? "✓" : ""}</span>
                            <span className="text-sm font-semibold text-[#3D2810]">{a.nama}</span>
                          </span>
                          <span className="text-xs text-[#8B7355]">{a.harga_tambahan > 0 ? `+${rp(a.harga_tambahan)}` : "Gratis"}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <input id="ccat" value={pilihCatatan} onChange={(e) => setPilihCatatan(e.target.value)} placeholder="Catatan, mis. tidak pedas (opsional)" aria-label="Catatan menu" className={inputCls} />
              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-full border border-[#EADFCB]">
                  <button onClick={() => setPilihJumlah((j) => Math.max(1, j - 1))} aria-label="Kurangi" className="w-11 h-12 text-[#5C3D1A] text-xl">−</button>
                  <span className="w-8 text-center font-bold text-[#3D2810]">{pilihJumlah}</span>
                  <button onClick={() => setPilihJumlah((j) => Math.min(500, j + 1))} aria-label="Tambah" className="w-11 h-12 text-[#5C3D1A] text-xl">+</button>
                </div>
                <button onClick={tambahKeKeranjang} className={tombolUtama}>Tambah · {rp(satuanPilih * pilihJumlah)}</button>
              </div>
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
