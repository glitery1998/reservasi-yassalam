"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { ATURAN_AWAL, dataPoSiap, hargaMulai, jamAmbilPada, menitDari, pilihanPaket, siapkanDataPo, todayJakarta } from "../dataPo";
import { batasPelunasan, wajibLunas } from "../aturanBayar";
import { perkecilGambar } from "../perkecilGambar";
import type { DataPo, Kategori, Libur, Opsi, Paket } from "../dataPo";

type Baris = { key: string; menuId: number; nama: string; varianId: number | null; varianLainIds: number[]; varianNama: string | null; addonIds: number[]; addonNama: string[]; satuan: number; jumlah: number; catatan: string };

const OUTLET_LABEL: Record<string, string> = { solo: "Solo", jogja: "Yogyakarta" };
const rp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");

function addDays(iso: string, days: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tglBagian = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  return { hari: HARI[d.getUTCDay()], tgl: d.getUTCDate(), bulan: BULAN[d.getUTCMonth()] };
};

function PreOrderForm() {
  const router = useRouter();
  const params = useSearchParams();
  const outlet = params.get("outlet") === "jogja" ? "jogja" : params.get("outlet") === "solo" ? "solo" : null;

  const [langkah, setLangkah] = useState<1 | 2 | 3>(1);
  // Ganti langkah: kembali ke atas halaman dengan halus (seperti form reservasi), langkah baru masuk dengan animasi
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [langkah]);
  // Menu & aturan jadwal: bila beranda sudah menyiapkannya (saat tombol Pre Order ditekan), langsung dipakai
  // sehingga form tampil seketika seperti reservasi, tanpa "Memuat menu…"
  const [awal] = useState(() => (outlet ? dataPoSiap(outlet) : null));
  const [loading, setLoading] = useState(!awal);
  const [gagal, setGagal] = useState(false);
  const [percobaan, setPercobaan] = useState(0);
  const [kategori, setKategori] = useState<Kategori[]>(awal?.kategori ?? []);
  const [paket, setPaket] = useState<Paket[]>(awal?.paket ?? []);
  const [varian, setVarian] = useState<Opsi[]>(awal?.varian ?? []);
  const [addon, setAddon] = useState<Opsi[]>(awal?.addon ?? []);
  const [aktifKat, setAktifKat] = useState<number | null>(awal?.kategori[0]?.Id ?? null);
  const [aturan, setAturan] = useState(awal?.aturan ?? ATURAN_AWAL);
  const [libur, setLibur] = useState<Libur[]>(awal?.libur ?? []);

  const [tanggal, setTanggal] = useState("");
  const [jam, setJam] = useState("");
  const [cara, setCara] = useState<"ambil" | "antar">("ambil");
  const [alamat, setAlamat] = useState("");
  const [keranjang, setKeranjang] = useState<Baris[]>([]);
  const [pilih, setPilih] = useState<Paket | null>(null);
  const [pilihVarian, setPilihVarian] = useState<number | null>(null);
  // Pilihan wajib tambahan per grup (mis. "Variant Nasi Aqiqah"): nama grup → Id pilihan
  const [pilihLain, setPilihLain] = useState<Record<string, number>>({});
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

  // Ambil (atau pakai) data outlet ini. Data yang sudah disiapkan beranda dipakai ulang; isinya sama, jadi
  // React tidak menggambar ulang. Gagal (sinyal putus): tampil tombol Coba lagi.
  useEffect(() => {
    if (!outlet) return;
    let batal = false;
    const pasang = (d: DataPo) => {
      setAturan(d.aturan);
      setLibur(d.libur);
      setVarian(d.varian);
      setAddon(d.addon);
      setKategori(d.kategori);
      setPaket(d.paket);
      setAktifKat((k) => (k !== null && d.kategori.some((x) => x.Id === k) ? k : (d.kategori[0]?.Id ?? null)));
      setGagal(false);
      setLoading(false);
    };
    siapkanDataPo(outlet).then(
      (d) => { if (!batal) pasang(d); },
      () => { if (!batal) { setGagal(true); setLoading(false); } },
    );
    return () => { batal = true; };
  }, [outlet, percobaan]);

  const cobaLagi = () => {
    setGagal(false);
    setLoading(true);
    setPercobaan((n) => n + 1);
  };

  const hariIni = todayJakarta();
  const tglMin = addDays(hariIni, aturan.minHari);
  const tglMax = addDays(hariIni, aturan.maxHari);
  const liburTerpilih = tanggal ? libur.find((l) => l.tanggal_mulai <= tanggal && l.tanggal_selesai >= tanggal) : undefined;
  // Jam ambil mengikuti hari tanggal yang dipilih (Senin–Kamis / Jum'at–Minggu)
  const jamBolehPada = (t: string, j: string) => { const m = menitDari(j); const b = jamAmbilPada(aturan, t); return m !== null && m >= b.buka && m <= b.tutup; };
  const jamBoleh = (j: string) => jamBolehPada(tanggal, j);
  const jamHari = jamAmbilPada(aturan, tanggal);
  const pilihanJamSaja = useMemo(() => {
    const out: string[] = [];
    for (let h = Math.floor(jamHari.buka / 60); h <= Math.floor(jamHari.tutup / 60); h++) {
      const hh = String(h).padStart(2, "0");
      if (["00", "15", "30", "45"].some((m) => jamBoleh(`${hh}:${m}`))) out.push(hh);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jamHari.buka, jamHari.tutup]);
  // Jam yang dipilih di luar jam buka (mis. menit 15 di jam tutup) digeser ke menit pertama yang boleh
  const gabungJam = (h: string, m: string) => {
    if (!h) return "";
    if (m && jamBoleh(`${h}:${m}`)) return `${h}:${m}`;
    const ok = ["00", "15", "30", "45"].find((x) => jamBoleh(`${h}:${x}`));
    return ok ? `${h}:${ok}` : "";
  };

  const subtotal = keranjang.reduce((s, b) => s + b.satuan * b.jumlah, 0);
  const pajak = 0; // Pre-Order tanpa pajak, sama seperti PO di POS
  const total = subtotal + pajak;
  // Pesan untuk besok (H-1) wajib lunas; H-2 atau lebih boleh DP 50%
  const lunasSaja = wajibLunas(tanggal, hariIni);
  const dpMin = lunasSaja ? total : Math.ceil(total / 2);
  const dpLainAngka = Number(dpLain.replace(/[^0-9]/g, "")) || 0;
  const dp = lunasSaja ? total : dpMode === "50" ? dpMin : dpMode === "lunas" ? total : dpLainAngka;
  const jumlahPorsi = keranjang.reduce((s, b) => s + b.jumlah, 0);

  const jadwalSiap = nama.trim().length >= 2 && /^[0-9]{10,15}$/.test(wa.replace(/[^0-9]/g, "")) && !!tanggal && !!jam && jamBoleh(jam) && tanggal >= tglMin && tanggal <= tglMax && !liburTerpilih && (cara === "ambil" || alamat.trim().length >= 10);

  function bukaPilih(p: Paket) {
    setPilih(p);
    const { utama, grup } = pilihanPaket(varian, p.Id);
    setPilihVarian(utama.length > 0 ? utama[0].Id : null);
    setPilihLain(Object.fromEntries(grup.map((g) => [g.nama, g.opsi[0].Id])));
    setPilihAddon([]);
    setPilihJumlah(1);
    setPilihCatatan("");
  }

  // Menu yang diklik di halaman awal Pre Order (?menu=<Id>): jendela pilihannya langsung terbuka, sekali saja
  const menuAwal = Number(params.get("menu")) || null;
  const [menuAwalDibuka, setMenuAwalDibuka] = useState(false);
  if (menuAwal && !loading && !gagal && !menuAwalDibuka) {
    setMenuAwalDibuka(true);
    const p = paket.find((x) => x.Id === menuAwal);
    if (p) {
      bukaPilih(p);
      if (p.kategori_id !== null) setAktifKat(p.kategori_id);
    }
  }

  function tambahKeKeranjang() {
    if (!pilih) return;
    const v = varian.find((x) => x.Id === pilihVarian) ?? null;
    const adds = addon.filter((a) => pilihAddon.includes(a.Id));
    const lain = pilihanPaket(varian, pilih.Id).grup.map((g) => g.opsi.find((o) => o.Id === pilihLain[g.nama]) ?? g.opsi[0]);
    const satuan = pilih.harga + (v?.harga_tambahan || 0) + lain.reduce((s, o) => s + o.harga_tambahan, 0) + adds.reduce((s, a) => s + a.harga_tambahan, 0);
    const key = `${pilih.Id}|${v?.Id ?? ""}|${lain.map((o) => o.Id).join(",")}|${adds.map((a) => a.Id).sort().join(",")}|${pilihCatatan.trim()}`;
    setKeranjang((k) => {
      const ada = k.find((b) => b.key === key);
      if (ada) return k.map((b) => (b.key === key ? { ...b, jumlah: b.jumlah + pilihJumlah } : b));
      return [...k, { key, menuId: pilih.Id, nama: pilih.nama_paket, varianId: v?.Id ?? null, varianLainIds: lain.map((o) => o.Id), varianNama: [v?.nama, ...lain.map((o) => o.nama)].filter(Boolean).join(" · ") || null, addonIds: adds.map((a) => a.Id), addonNama: adds.map((a) => a.nama), satuan, jumlah: pilihJumlah, catatan: pilihCatatan.trim() }];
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
        items: keranjang.map((b) => ({ menuId: b.menuId, varianId: b.varianId, varianLainIds: b.varianLainIds, addonIds: b.addonIds, jumlah: b.jumlah, catatan: b.catatan })),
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
            <button onClick={() => router.replace("/pre-order/pesan?outlet=solo")} className="py-4 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Solo</button>
            <button onClick={() => router.replace("/pre-order/pesan?outlet=jogja")} className="py-4 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Yogyakarta</button>
          </div>
        </div>
      </div>
    );
  }

  const { utama: opsiVarian, grup: grupLain } = pilih ? pilihanPaket(varian, pilih.Id) : { utama: [] as Opsi[], grup: [] as { nama: string; opsi: Opsi[] }[] };
  const opsiAddon = pilih ? addon.filter((a) => a.menu_id === pilih.Id) : [];
  const satuanPilih = pilih ? pilih.harga + (varian.find((v) => v.Id === pilihVarian)?.harga_tambahan || 0) + grupLain.reduce((s, g) => s + (g.opsi.find((o) => o.Id === pilihLain[g.nama])?.harga_tambahan || 0), 0) + addon.filter((a) => pilihAddon.includes(a.Id)).reduce((s, a) => s + a.harga_tambahan, 0) : 0;
  const inputClass = "w-full px-4 py-3.5 rounded-xl border-2 border-[#E8DCC8] focus:border-[#C8973E] bg-[#FEFCF8] outline-none text-[#5C3D1A] placeholder-[#C8B89A] transition-all text-[15px]";
  const labelClass = "block text-xs font-bold text-[#C8973E] mb-2 tracking-[0.15em] uppercase";
  const inputCls = "w-full rounded-xl border border-[#EADFCB] bg-white px-4 py-3 text-[#3D2810] text-base placeholder:text-[#B9A483] focus:outline-none focus:border-[#C8973E] focus:ring-1 focus:ring-[#C8973E]";
  const tombolUtama = "flex-1 h-14 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold disabled:opacity-40 transition";
  const punyaVarianHarga = (p: Paket) => varian.some((v) => v.menu_id === p.Id && v.harga_tambahan > 0);

  return (
    <div className="min-h-screen bg-[#FDF6EC] pb-32">
      {/* Kepala */}
      <div className="bg-[#1a0f07] text-white">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => (langkah === 1 ? router.push(`/pre-order?outlet=${outlet}`) : setLangkah((langkah - 1) as 1 | 2))} aria-label="Kembali" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-lg">←</button>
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

      {gagal ? (
        <div className="text-center py-16 px-6 animate-fadeInUp">
          <p className="text-[#8B7355]">Menu gagal dimuat. Periksa sinyal internet Anda.</p>
          <button onClick={cobaLagi} className="mt-4 h-12 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Coba lagi</button>
        </div>
      ) : loading ? (
        <p className="text-center text-[#8B7355] py-16 animate-fadeInUp">Memuat menu…</p>
      ) : langkah === 1 ? (
        /* ===== LANGKAH 1: JADWAL & DATA PEMESAN (bentuk sama dengan form reservasi) ===== */
        <div key="langkah-1" className="max-w-2xl mx-auto px-4 mt-6 animate-langkah">
          {keranjang.length > 0 && (
            <div role="status" className="mb-4 rounded-2xl bg-[#E6F1EA] border border-[#1F6B40]/25 px-4 py-3 text-sm text-[#1F6B40]">
              <p className="font-bold">✓ Menu sudah dipilih · {rp(subtotal)}</p>
              {keranjang.map((b) => <p key={b.key} className="mt-0.5">{b.jumlah}× {b.nama}{b.varianNama ? ` (${b.varianNama})` : ""}</p>)}
              <p className="mt-1 text-[#5C3D1A]">Isi jadwal dulu, setelah itu Anda bisa menambah menu lain.</p>
            </div>
          )}
          <div className="bg-white border border-[#C8973E]/12 rounded-3xl p-6 sm:p-8 shadow-lg shadow-[#C8973E]/5 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Kapan pesanan Anda {cara === "antar" ? "diantar" : "diambil"}?</h2>
              <p className="text-[#8B7355] text-sm mt-1">Pre Order paling cepat untuk {aturan.minHari <= 1 ? "besok" : `${aturan.minHari} hari lagi`}, paling jauh {aturan.maxHari} hari ke depan.</p>
            </div>
            <div className="bg-[#FDF6EC] border border-[#C8973E]/20 rounded-2xl p-4 flex items-center justify-between">
              <div><p className="text-xs text-[#8B7355]">Outlet</p><p className="font-bold text-[#5C3D1A]">Yassalam {OUTLET_LABEL[outlet]}</p></div>
              <span className="text-[#C8973E]">◈</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tgl" className={labelClass}>Tanggal</label>
                <input id="tgl" type="date" min={tglMin} max={tglMax} value={tanggal} onChange={(e) => { const t = e.target.value; setTanggal(t); if (jam && !jamBolehPada(t, jam)) setJam(""); }} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Jam</label>
                <div className="flex gap-2">
                  <select aria-label="Jam" value={jam.split(":")[0] || ""} onChange={(e) => setJam(gabungJam(e.target.value, jam.split(":")[1] || ""))} className={inputClass}>
                    <option value="">Jam</option>
                    {pilihanJamSaja.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                  <select aria-label="Menit" value={jam.split(":")[1] || ""} onChange={(e) => setJam(gabungJam(jam.split(":")[0] || pilihanJamSaja[0] || "", e.target.value))} className={inputClass}>
                    <option value="">Mnt</option>
                    {["00", "15", "30", "45"].map((m) => (
                      <option key={m} value={m} disabled={!!jam.split(":")[0] && !jamBoleh(`${jam.split(":")[0]}:${m}`)}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            {liburTerpilih && <p className="text-sm text-[#A33A2F] font-semibold -mt-2">Outlet libur di tanggal ini{liburTerpilih.alasan ? `: ${liburTerpilih.alasan}` : ""}. Pilih tanggal lain.</p>}
            <div>
              <label className={labelClass}>Cara Terima Pesanan</label>
              <div className="grid grid-cols-2 gap-3">
                {(["ambil", "antar"] as const).map((c) => (
                  <button key={c} onClick={() => setCara(c)} className={`py-3.5 rounded-xl font-bold border-2 transition-all text-[15px] ${cara === c ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-[#FEFCF8] border-[#E8DCC8] text-[#5C3D1A]"}`}>
                    {c === "ambil" ? "Ambil di outlet" : "Diantar"}
                  </button>
                ))}
              </div>
            </div>
            {cara === "antar" && (
              <div>
                <label htmlFor="alamat" className={labelClass}>Alamat Pengantaran</label>
                <textarea id="alamat" rows={2} value={alamat} onChange={(e) => setAlamat(e.target.value)} placeholder="Nama jalan, nomor rumah, patokan" className={inputClass + " resize-none"} />
                <p className="text-xs text-[#8B7355] mt-1.5">Ongkos kirim dikonfirmasi admin lewat WhatsApp.</p>
              </div>
            )}
            <div>
              <label htmlFor="nama" className={labelClass}>Nama Pemesan</label>
              <input id="nama" type="text" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Masukkan nama Anda" className={inputClass} autoComplete="name" />
            </div>
            <div>
              <label htmlFor="wa" className={labelClass}>No. WhatsApp</label>
              <input id="wa" type="tel" inputMode="numeric" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="081234567890" className={inputClass} autoComplete="tel" />
            </div>
            <div>
              <label htmlFor="cat" className={labelClass}>Catatan <span className="text-[#B8A88A] normal-case tracking-normal font-normal">(opsional)</span></label>
              <textarea id="cat" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: minta dikemas terpisah, dll." className={inputClass + " resize-none"} />
            </div>
          </div>
        </div>
      ) : langkah === 2 ? (
        /* ===== LANGKAH 2: MENU ===== */
        <div key="langkah-2" className="animate-langkah">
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
                      {/* Foto diperkecil server ke ukuran kotak 72 px (dulu foto asli sampai 1,3 MB) */}
                      {p.foto_url ? <Image src={p.foto_url} alt="" fill sizes="72px" className="object-cover" /> : <svg viewBox="0 0 24 24" className="w-7 h-7 text-[#D9C29A]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 13h16a8 8 0 0 1-16 0zM12 5v2M9 6l.5 1.5M15 6l-.5 1.5" /></svg>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#3D2810] leading-snug">{p.nama_paket}</p>
                      {p.deskripsi && <p className="text-xs text-[#8B7355] mt-0.5 line-clamp-1">{p.deskripsi}</p>}
                      <p className="text-sm font-bold text-[#A67B2E] mt-1">{punyaVarianHarga(p) ? "mulai " : ""}{rp(hargaMulai(p, varian))}</p>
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
        </div>
      ) : (
        /* ===== LANGKAH 3: DATA & PEMBAYARAN ===== */
        <div key="langkah-3" className="max-w-2xl mx-auto px-4 mt-6 space-y-7 animate-langkah">
          <section>
            <div className="flex items-end justify-between mb-3">
              <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Pesanan Anda</h2>
              <button onClick={() => setLangkah(2)} className="text-sm font-semibold text-[#A67B2E]">+ Tambah menu</button>
            </div>
            <div className="bg-white border border-[#EADFCB] rounded-2xl">
              <div className="px-4 py-3 flex items-center gap-2 text-sm text-[#5C3D1A] border-b border-[#F1E7D6]">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#A67B2E]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
                <span className="font-semibold">{tanggal ? `${tglBagian(tanggal).hari}, ${tglBagian(tanggal).tgl} ${tglBagian(tanggal).bulan}` : ""} · {jam.replace(":", ".")}</span>
                <span className="text-[#8B7355]">· {cara === "antar" ? "Diantar" : "Ambil sendiri"}</span>
              </div>
              <div className="px-4 py-2.5 text-sm border-b border-[#F1E7D6] flex justify-between gap-3"><span className="text-[#8B7355]">Atas nama</span><span className="font-semibold text-[#5C3D1A] text-right">{nama} · {wa}</span></div>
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

          <div className="bg-white border border-[#C8973E]/12 rounded-3xl p-6 sm:p-8 shadow-lg shadow-[#C8973E]/5 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">{lunasSaja ? "Pembayaran Lunas" : "Pembayaran Uang Muka"}</h2>
              <p className="text-[#8B7355] text-sm mt-1">{lunasSaja
                ? "Pesanan untuk besok wajib dibayar lunas. Uang muka 50% berlaku untuk pemesanan paling lambat H-2."
                : `Minimal 50% dari total. Pelunasan wajib paling lambat ${batasPelunasan(tanggal)} (H-1).`}</p>
            </div>
            {!lunasSaja && <div>
              <label className={labelClass}>Jumlah DP</label>
              <div className="grid grid-cols-3 gap-2">
                {([["50", "DP 50%"], ["lunas", "Lunas"], ["lain", "Nominal lain"]] as const).map(([k, t]) => (
                  <button key={k} onClick={() => setDpMode(k)} className={`py-3 rounded-xl text-sm font-bold border-2 transition-all ${dpMode === k ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-[#FEFCF8] border-[#E8DCC8] text-[#5C3D1A]"}`}>{t}</button>
                ))}
              </div>
              {dpMode === "lain" && (
                <input id="dpl" inputMode="numeric" value={dpLain} onChange={(e) => setDpLain(e.target.value)} placeholder={`Minimal ${rp(dpMin)}`} aria-label="Nominal DP" className={`${inputClass} mt-3`} />
              )}
            </div>}

            <div className="bg-[#FDF6EC] border-2 border-[#C8973E]/20 rounded-2xl p-5">
              <p className="text-xs font-bold text-[#C8973E] mb-3 tracking-[0.15em] uppercase">Transfer ke rekening berikut</p>
              <div className="bg-white rounded-xl p-4 border border-[#E8DCC8] space-y-3">
                <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <span className="text-[#8B7355]">Bank</span><span className="font-bold text-[#5C3D1A]">{aturan.bank}</span>
                  <span className="text-[#8B7355]">Atas nama</span><span className="font-bold text-[#5C3D1A]">{aturan.namaRek}</span>
                </div>
                <div className="bg-[#FDF6EC] rounded-lg px-4 py-3 flex items-center justify-between">
                  <span className="font-mono font-bold text-lg text-[#5C3D1A] tracking-wider">{aturan.nomor}</span>
                  <button onClick={salinNomor} className="text-xs font-bold text-[#C8973E] bg-white border border-[#C8973E]/30 rounded-lg px-3 py-1.5 hover:bg-[#C8973E] hover:text-white transition-all">{tersalin ? "Tersalin ✓" : "Salin"}</button>
                </div>
                <div className="bg-[#FDF6EC] rounded-lg px-4 py-3 flex items-end justify-between">
                  <div>
                    <p className="text-xs text-[#8B7355]">Jumlah transfer</p>
                    <p className="font-bold text-lg text-[#C8973E]">{rp(dp)}</p>
                  </div>
                  <p className="text-xs text-[#8B7355] text-right">{lunasSaja ? "Sisa" : "Lunasi maks. H-1"}<br /><span className="font-semibold text-[#5C3D1A]">{rp(Math.max(0, total - dp))}</span></p>
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="pengirim" className={labelClass}>Nama Rekening Pengirim <span className="text-red-500">*</span></label>
                <input id="pengirim" value={pengirim} onChange={(e) => setPengirim(e.target.value)} placeholder="Nama di rekening pengirim" className={inputClass} />
                <p className="text-xs text-[#8B7355] mt-1.5">Ditulis sesuai nama di rekening/m-banking pengirim, supaya admin mudah mencocokkan transfer.</p>
              </div>

              <div className="mt-4">
                <p className="text-xs font-bold text-[#C8973E] mb-2 tracking-[0.15em] uppercase">Upload Bukti Transfer <span className="text-red-500">*</span></p>
                <label htmlFor="bukti" className="block cursor-pointer bg-white border-2 border-dashed border-[#C8973E]/40 rounded-xl p-4 text-center hover:bg-[#FEFCF8] transition-all">
                  {bukti && buktiUrl ? (
                    <div className="flex items-center gap-3 text-left">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={buktiUrl} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#5C3D1A] text-sm">Bukti transfer terpilih</p>
                        <p className="text-xs text-[#8B7355] truncate">{bukti.name} · ketuk untuk ganti</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="font-semibold text-[#5C3D1A] text-sm">Ketuk untuk memilih foto</p>
                      <p className="text-xs text-[#8B7355] mt-0.5">Foto atau tangkapan layar m-banking</p>
                    </>
                  )}
                  <input id="bukti" type="file" accept="image/*" onChange={(e) => setBukti(e.target.files?.[0] ?? null)} className="sr-only" />
                </label>
              </div>
            </div>
          </div>
          {galat && <p role="alert" className="text-sm font-semibold text-[#A33A2F] bg-[#FAEAE7] rounded-xl p-3">{galat}</p>}
        </div>
      )}

      {/* Tombol bawah */}
      {!loading && !gagal && (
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
              <div className="relative w-full h-44 overflow-hidden rounded-t-3xl">
                <Image src={pilih.foto_url} alt="" fill sizes="(max-width: 640px) 100vw, 448px" className="object-cover" />
              </div>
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
              {grupLain.map((g) => (
                <div key={g.nama}>
                  <p className="text-sm font-bold text-[#5C3D1A] mb-2">{g.nama}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {g.opsi.map((o) => {
                      const on = pilihLain[g.nama] === o.Id;
                      return (
                        <button key={o.Id} onClick={() => setPilihLain((x) => ({ ...x, [g.nama]: o.Id }))} className={`text-left rounded-xl border px-3 py-2.5 transition ${on ? "border-[#1a0f07] bg-[#1a0f07] text-white" : "border-[#EADFCB] text-[#3D2810]"}`}>
                          <span className="block text-sm font-semibold leading-snug">{o.nama}</span>
                          {o.harga_tambahan > 0 && <span className={`block text-xs mt-0.5 ${on ? "text-[#E9C77E]" : "text-[#8B7355]"}`}>+{rp(o.harga_tambahan)}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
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
