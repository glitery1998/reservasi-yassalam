"use client";
/* eslint-disable @next/next/no-img-element -- foto di public/foto-pre-order sudah WebP berukuran pas */
import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import FloatingWA from "../FloatingWA";
import { LatarGradasi, PilihOutlet } from "../LatarPembuka";
import SuaraKlik from "../aqiqah/SuaraKlik";
import { OUTLET_LABEL, WA_CS, outletValid, pola } from "../aqiqah/katalog";
import type { KendaliBuku } from "../aqiqah/KatalogFlipbook";
import { ATURAN_AWAL, dataPoSiap, hargaMulai, pilihanPaket, siapkanDataPo } from "./dataPo";
import type { DataPo, Paket } from "./dataPo";

// Halaman awal Pre Order (/pre-order?outlet=solo|jogja), susunannya mengikuti halaman reservasi & Aqiqah.
// Menu, harga, batas hari & jam diambil dari data yang sama dengan form (dataPo.ts), jadi tidak pernah berbeda.
// Menu yang diklik dibawa ke form (/pre-order/pesan?outlet=…&menu=<Id>).

const MenuFlipbook = dynamic(() => import("../MenuFlipbook"), { ssr: false });
const TOTAL_HALAMAN = 35; // sama dengan TOTAL_PAGES di MenuFlipbook (tidak diimpor supaya kode bukunya tetap dimuat belakangan)

const rp = (n: number) => "Rp " + n.toLocaleString("id-ID");
const jamTeks = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

const NASI = [
  { foto: "nasi-mandhi", nama: "Nasi Mandhi", asal: "Khas Yaman", isi: "Citarasa gurih kaldu daging dengan rempah yang ringan beraroma smokey, berpadu saffron.", badge: "Best seller" },
  { foto: "nasi-kabsah", nama: "Nasi Kabsah", asal: "Khas Jazirah Arab", isi: "Gurih berempah, perpaduan kaldu daging dan aneka rempah dengan pasta tomat." },
  { foto: "nasi-kabuli", nama: "Nasi Kabuli", asal: "Khas peranakan Arab", isi: "Kaya rempah kuat khas Yassalam dengan sensasi pedas hangat." },
];

// Nama menu di backoffice → baris kartu. Menu yang tidak aktif otomatis tidak ditampilkan.
const LAUK = [["Ayam (Dujjaj)", "Dujjaj"], ["Kambing (Lahm)", "Lahm"], ["Mix Ayam & Kambing", "Mix"]] as const;
const FAMILY = [["S", 5], ["M", 10]] as const;
const PERSONAL = [["Personal Ruz", "Nasi tanpa lauk"], ["Personal Dujjaj", "Dengan ayam"], ["Personal Lahm", "Dengan kambing"]] as const;

type Harga = { menu: Paket; satu: number; tiga: number | null };
/** Harga 1 jenis nasi & 3 rasa sebuah menu nasi; null bila menunya tidak ada/tidak aktif */
function hargaNasi(d: DataPo, cocok: (nama: string) => boolean): Harga | null {
  const menu = d.paket.find((p) => cocok(p.nama_paket.trim().toLowerCase()));
  if (!menu) return null;
  const { utama } = pilihanPaket(d.varian, menu.Id);
  const tiga = utama.find((v) => /3\s*rasa/i.test(v.nama));
  const satu = utama.filter((v) => v !== tiga).map((v) => v.harga_tambahan);
  return { menu, satu: menu.harga + (satu.length > 0 ? Math.min(...satu) : 0), tiga: tiga ? menu.harga + tiga.harga_tambahan : null };
}

const tombolEmas = "bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold";
const tombolGaris = "px-2 sm:px-4 py-4 rounded-xl border-2 border-[#C8973E]/40 text-[#C8973E] font-semibold text-sm sm:text-base whitespace-nowrap";
const kartuPutih = "bg-white rounded-3xl border border-[#EADFCB] shadow-lg shadow-[#C8973E]/5";

function KepalaBagian({ kecil, besar, isi }: { kecil: string; besar: string; isi?: string }) {
  return (
    <div className="text-center mb-8 sm:mb-10">
      <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">{kecil}</p>
      <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#5C3D1A] mt-2">{besar}</h2>
      <p className="text-[#C8973E]/50 mt-2">━━ ✦ ━━</p>
      {isi && <p className="text-[#8B7355] mt-3 max-w-2xl mx-auto leading-relaxed">{isi}</p>}
    </div>
  );
}

function gulirKe(e: MouseEvent, id: string) {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function HalamanPreOrder() {
  const outlet = outletValid(useSearchParams().get("outlet"));
  return (
    <>
      <SuaraKlik />
      {outlet ? <Landing key={outlet} outlet={outlet} /> : <PilihOutlet judul="Pre Order Yassalam" layanan="Pre Order" alamat="/pre-order" />}
    </>
  );
}

/** Kartu Family S / M: pilih lauk lalu pesan */
function KartuFamily({ data, ukuran, porsi, onPesan }: { data: DataPo; ukuran: string; porsi: number; onPesan: (menu: number) => void }) {
  const [pilih, setPilih] = useState(0);
  const baris = LAUK.flatMap(([label, kunci]) => {
    const h = hargaNasi(data, (n) => n.startsWith(`family ${ukuran} ${kunci}`.toLowerCase()));
    return h ? [{ label, ...h }] : [];
  });
  if (baris.length === 0) return null;
  const aktif = baris[Math.min(pilih, baris.length - 1)];
  return (
    <div className={`${kartuPutih} overflow-hidden flex flex-col`}>
      <img src={`/foto-pre-order/family-${ukuran.toLowerCase()}.webp`} alt={`Paket Family ${ukuran}`} width={1200} height={750} loading="lazy" decoding="async" className="w-full aspect-[16/10] object-cover" />
      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-serif text-2xl font-bold text-[#3D2810]">Family {ukuran}</h3>
          <span className="text-sm font-bold rounded-full px-3 py-1 bg-[#1a0f07] text-[#E9C77E]">{porsi} porsi</span>
        </div>
        <div className="mt-4 text-sm" role="radiogroup" aria-label={`Lauk Family ${ukuran}`}>
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-2 sm:gap-x-6 text-xs font-semibold text-[#8B7355] pb-2 px-2" aria-hidden>
            <span>Pilih lauk</span><span className="w-[76px] text-right">1 jenis nasi</span><span className="w-[76px] text-right">3 rasa nasi</span>
          </div>
          {baris.map((b, i) => {
            const on = b === aktif;
            return (
              <button key={b.label} role="radio" aria-checked={on} onClick={() => setPilih(i)}
                className={`w-full grid grid-cols-[1fr_auto_auto] gap-x-2 sm:gap-x-6 items-center text-left px-2 py-2.5 rounded-xl border-2 transition ${on ? "border-[#C8973E] bg-[#FBF3E4]" : "border-transparent"}`}>
                <span className="font-semibold text-[#5C3D1A] leading-snug">{b.label}</span>
                <span className="w-[76px] text-right font-bold text-[#A67B2E] whitespace-nowrap">{rp(b.satu)}</span>
                <span className="w-[76px] text-right font-bold text-[#A67B2E] whitespace-nowrap">{b.tiga === null ? "–" : rp(b.tiga)}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-auto pt-5">
          <button onClick={() => onPesan(aktif.menu.Id)} className={`${tombolEmas} w-full h-12 rounded-xl`}>Pesan Family {ukuran}</button>
        </div>
      </div>
    </div>
  );
}

const Mangkuk = () => (
  <svg viewBox="0 0 24 24" className="w-12 h-12 text-[#D9C29A]" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden><path d="M4 13h16a8 8 0 0 1-16 0zM12 5v2M9 6l.5 1.5M15 6l-.5 1.5" /></svg>
);

function Landing({ outlet }: { outlet: "solo" | "jogja" }) {
  const router = useRouter();
  const [data, setData] = useState<DataPo | null>(() => dataPoSiap(outlet));
  const [gagal, setGagal] = useState(false);
  const [percobaan, setPercobaan] = useState(0);
  const [kat, setKat] = useState<number | null>(null);
  const [halBuku, setHalBuku] = useState(0);
  const kendaliBuku = useRef<KendaliBuku | null>(null);

  useEffect(() => {
    let batal = false;
    siapkanDataPo(outlet).then(
      (d) => { if (!batal) { setData(d); setGagal(false); } },
      () => { if (!batal) setGagal(true); },
    );
    return () => { batal = true; };
  }, [outlet, percobaan]);
  useEffect(() => { router.prefetch(`/pre-order/pesan?outlet=${outlet}`); }, [router, outlet]);

  function bukaPesan(menu?: number) {
    void siapkanDataPo(outlet);
    router.push(`/pre-order/pesan?outlet=${outlet}${menu ? `&menu=${menu}` : ""}`);
  }

  const aturan = data?.aturan ?? ATURAN_AWAL;
  const batas = aturan.minHari <= 0 ? "hari ini" : `H-${aturan.minHari}`;
  const batasLengkap = aturan.minHari <= 0 ? "bisa untuk hari ini" : `pesan paling lambat H-${aturan.minHari}`;
  const samaJam = aturan.buka === aturan.bukaAkhirPekan && aturan.tutup === aturan.tutupAkhirPekan;
  const jamBiasa = `${jamTeks(aturan.buka)}–${jamTeks(aturan.tutup)}`;
  const jamPekan = `${jamTeks(aturan.bukaAkhirPekan)}–${jamTeks(aturan.tutupAkhirPekan)}`;

  const katAktif = data ? (data.kategori.find((k) => k.Id === kat) ?? data.kategori[0]) : undefined;
  // Menu berfoto lebih dulu, selebihnya urutan backoffice
  const daftar = data && katAktif
    ? data.paket.filter((p) => p.kategori_id === katAktif.Id).sort((a, b) => Number(!!b.foto_url) - Number(!!a.foto_url))
    : [];
  const jumlahMenu = data ? data.paket.filter((p) => data.kategori.some((k) => k.Id === p.kategori_id)).length : null;
  const personal = data ? PERSONAL.flatMap(([nama, ket]) => {
    const h = hargaNasi(data, (n) => n === nama.toLowerCase());
    return h ? [{ nama, ket, ...h }] : [];
  }) : [];

  const halKiri = Math.floor(halBuku / 2) * 2;
  const labelBuku = halKiri === 0 ? `Sampul · hal. 1 dari ${TOTAL_HALAMAN}` : `hal. ${halKiri}–${Math.min(halKiri + 1, TOTAL_HALAMAN)} dari ${TOTAL_HALAMAN}`;

  const langkah = [
    ["Pilih jadwal", "Tentukan tanggal & jam, lalu pilih ambil di outlet atau diantar. Isi nama dan nomor WhatsApp."],
    ["Pilih menu", "Pilih menu, jenis nasi, dan jumlahnya. Bisa tambah catatan untuk setiap menu."],
    ["Bayar DP", "DP minimal 50% atau langsung lunas lewat transfer, lalu unggah foto bukti transfer. Pesan untuk besok (H-1) wajib lunas."],
    ["Konfirmasi admin", "Admin mengecek pembayaran, lalu rincian pesanan (PDF) dikirim ke WhatsApp Anda."],
  ];
  const tanya = [
    ["Kapan paling lambat memesan?", aturan.minHari <= 0 ? `Bisa dipesan untuk hari yang sama, sampai ${aturan.maxHari} hari ke depan.` : `Paling lambat H-${aturan.minHari}, dan bisa dipesan sampai ${aturan.maxHari} hari ke depan.`],
    ["Jam berapa pesanan bisa diambil atau diantar?", samaJam ? `Setiap hari pukul ${jamBiasa}.` : `Senin–Kamis pukul ${jamBiasa}, Jumat–Minggu pukul ${jamPekan}.`],
    ["Apakah bisa diantar?", "Bisa. Pilih “Diantar” lalu isi alamat lengkap. Ongkos kirim dikonfirmasi admin lewat WhatsApp."],
    ["Berapa DP-nya? Boleh langsung lunas?", "DP minimal 50% dari total, dibayar lewat transfer saat memesan. Pelunasan wajib paling lambat H-1. Kalau memesan di H-1 (untuk besok), pembayarannya wajib langsung lunas."],
    ["Family S dan Family M untuk berapa orang?", "Family S untuk 5 porsi, Family M untuk 10 porsi. Lauknya bisa ayam, kambing, atau campuran keduanya."],
    ["Bisa pilih lebih dari satu rasa nasi?", "Bisa. Pilih 3 rasa untuk mendapatkan Mandhi, Kabsah, dan Kabuli sekaligus dalam satu hidangan."],
    ["Bagaimana kalau jadwalnya mau diubah?", "Bisa, paling lambat H-1 sebelum tanggal pesanan diambil atau diantar. Hubungi CS outlet lewat WhatsApp, admin akan membantu mengubah jadwalnya."],
  ];

  const belumAda = gagal && !data ? (
    <div className="text-center py-8">
      <p className="text-[#8B7355]">Menu gagal dimuat. Periksa sinyal internet Anda.</p>
      <button onClick={() => { setGagal(false); setPercobaan((n) => n + 1); }} className={`${tombolEmas} mt-4 h-12 px-6 rounded-xl`}>Coba lagi</button>
    </div>
  ) : <p className="text-center text-[#8B7355] py-8">Memuat menu…</p>;

  return (
    <div className="min-h-screen bg-[#FDF6EC] text-[#3D2810]">
      {/* ===== PEMBUKA (sama dengan halaman reservasi & Aqiqah) ===== */}
      <section className="relative h-[90vh] min-h-[560px] bg-[#1a0f07] flex items-center justify-center overflow-hidden">
        <LatarGradasi />
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#C8973E] to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a0f07]/45 via-transparent to-[#1a0f07]/10" />
        <Link href="/" className="absolute top-4 left-4 sm:top-6 sm:left-6 z-20 flex items-center gap-2 text-sm font-bold text-[#C8973E] bg-[#1a0f07] border border-[#C8973E]/50 rounded-full px-5 py-3 sm:px-4 sm:py-2 shadow-lg">
          <span aria-hidden>←</span> <span>Beranda</span>
        </Link>
        <div className="relative text-center px-6 max-w-2xl z-10">
          <Image src="/logo.PNG" alt="Yassalam" width={150} height={150} priority style={{ height: "auto" }} className="mx-auto drop-shadow-2xl animate-fadeInUp" />
          <p className="text-[#C8973E]/40 mt-5 text-sm tracking-[0.5em] animate-fadeInUp" style={{ animationDelay: "0.2s" }}>━━━ ✦ ━━━</p>
          <h1 className="italic text-[#C8973E] mt-5 text-3xl font-serif animate-fadeInUp" style={{ animationDelay: "0.3s" }}>Pre Order Yassalam</h1>
          <p className="text-[#E9C77E]/90 mt-2 text-sm tracking-wide animate-fadeInUp" style={{ animationDelay: "0.35s" }}>Pesan Hari Ini, Siap di Hari Pilihan Anda</p>
          <p className="text-gray-400 mt-4 max-w-md mx-auto text-sm leading-relaxed animate-fadeInUp" style={{ animationDelay: "0.4s" }}>Nikmati hidangan khas Timur Tengah untuk keluarga, kantor, atau acara Anda. Pilih menu dan jadwalnya, lalu ambil di outlet atau kami antar.</p>
          <div className="mt-9 grid grid-cols-3 gap-2.5 sm:gap-3 max-w-lg mx-auto animate-fadeInUp" style={{ animationDelay: "0.5s" }}>
            <button onClick={() => bukaPesan()} className={`${tombolEmas} px-2 sm:px-4 py-4 rounded-xl text-sm sm:text-base shadow-xl shadow-[#C8973E]/20 whitespace-nowrap active:scale-[0.98] transition`}>Pre Order</button>
            <a href="#menu" onClick={(e) => gulirKe(e, "menu")} className={tombolGaris}>Lihat Menu</a>
            <a href="#cara" onClick={(e) => gulirKe(e, "cara")} className={tombolGaris}>Cara Pesan</a>
          </div>
          <p className="mt-5 text-xs text-white/45 animate-fadeInUp" style={{ animationDelay: "0.6s" }}>Yassalam {OUTLET_LABEL[outlet]} · {jumlahMenu !== null && <><b className="text-[#E9C77E]">{jumlahMenu} menu</b> · </>}{batasLengkap}</p>
        </div>
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 animate-bounce z-10" aria-hidden>
          <div className="w-6 h-10 border-2 border-[#C8973E]/30 rounded-full flex justify-center pt-2"><div className="w-1.5 h-3 bg-[#C8973E]/50 rounded-full" /></div>
        </div>
      </section>

      {/* ===== TIGA NASI (buku menu hal. 4) ===== */}
      <section className="py-16 sm:py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <KepalaBagian kecil="Hidangan Utama" besar="Tiga Nasi Khas Timur Tengah" isi="Pilih salah satu, atau nikmati ketiganya sekaligus dalam satu hidangan." />
          <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
            {NASI.map((n) => (
              <div key={n.nama} className="bg-white rounded-3xl overflow-hidden border border-[#C8973E]/15 shadow-lg shadow-[#C8973E]/5">
                <img src={`/foto-pre-order/${n.foto}.webp`} alt={n.nama} width={600} height={400} loading="lazy" decoding="async" className="w-full aspect-[3/2] object-cover" />
                <div className="p-5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-serif text-xl font-bold text-[#5C3D1A]">{n.nama}</h3>
                    {n.badge && <span className="text-[11px] font-bold rounded-full px-2.5 py-1 bg-[#C8973E] text-white">{n.badge}</span>}
                  </div>
                  <p className="text-xs font-semibold text-[#A67B2E] mt-1">{n.asal}</p>
                  <p className="text-sm text-[#8B7355] mt-2 leading-relaxed">{n.isi}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FAMILY & PERSONAL (harga dari sistem) ===== */}
      <section className="py-16 sm:py-20 px-4 bg-white/60 border-y border-[#EADFCB]">
        <div className="max-w-6xl mx-auto">
          <KepalaBagian kecil="Paling Pas untuk Acara" besar="Paket Family & Personal" isi="Disajikan dengan Nasi Mandhi, Kabsah, atau Kabuli sesuai pilihan Anda." />
          {data ? (
            <>
              <div className="grid md:grid-cols-2 gap-6">
                {FAMILY.map(([u, porsi]) => <KartuFamily key={u} data={data} ukuran={u} porsi={porsi} onPesan={bukaPesan} />)}
              </div>
              {personal.length > 0 && (
                <div className={`${kartuPutih} mt-6 p-5 sm:p-6`}>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl font-bold text-[#3D2810]">Personal</h3>
                    <span className="text-sm font-bold rounded-full px-3 py-1 bg-[#1a0f07] text-[#E9C77E]">1 porsi</span>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3 mt-4">
                    {personal.map((p) => (
                      <button key={p.nama} onClick={() => bukaPesan(p.menu.Id)} className="text-left rounded-2xl bg-[#FDF6EC] border border-[#F1E7D6] hover:border-[#C8973E] transition p-4">
                        <span className="flex items-start justify-between gap-2">
                          <span><b className="block text-[#5C3D1A]">{p.nama}</b><span className="block text-xs text-[#8B7355] mt-0.5">{p.ket}</span></span>
                          <span aria-hidden className="shrink-0 w-9 h-9 rounded-full border border-[#C8973E] text-[#A67B2E] text-xl leading-none flex items-center justify-center">+</span>
                        </span>
                        <span className="mt-3 text-sm text-[#8B7355] flex justify-between"><span>1 jenis nasi</span><b className="text-[#A67B2E]">{rp(p.satu)}</b></span>
                        {p.tiga !== null && <span className="mt-1 text-sm text-[#8B7355] flex justify-between"><span>3 rasa nasi</span><b className="text-[#A67B2E]">{rp(p.tiga)}</b></span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : belumAda}
        </div>
      </section>

      {/* ===== SEMUA MENU (data yang sama dengan form) ===== */}
      <section id="menu" className="py-16 sm:py-20 px-4 scroll-mt-4">
        <div className="max-w-6xl mx-auto">
          <KepalaBagian kecil="Menu Pre Order" besar="Pilih Menu Favorit Anda" />
          {data && katAktif ? (
            <>
              <div className="sticky top-0 z-20 bg-[#FDF6EC] py-3 -mx-4 px-4">
                <div className="flex gap-2 overflow-x-auto lg:flex-wrap lg:justify-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Kategori menu">
                  {data.kategori.map((k) => (
                    <button key={k.Id} role="tab" aria-selected={k.Id === katAktif.Id}
                      onClick={(e) => { setKat(k.Id); e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }}
                      className={`shrink-0 px-4 h-10 rounded-full text-sm font-semibold border transition ${k.Id === katAktif.Id ? "bg-[#1a0f07] text-white border-[#1a0f07]" : "bg-white text-[#8B7355] border-[#EADFCB]"}`}>{k.nama}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 mt-3">
                {daftar.map((p) => {
                  const { utama, grup } = pilihanPaket(data.varian, p.Id);
                  const bedaHarga = new Set(utama.map((v) => v.harga_tambahan)).size > 1 || grup.some((g) => new Set(g.opsi.map((o) => o.harga_tambahan)).size > 1);
                  return (
                    <button key={p.Id} onClick={() => bukaPesan(p.Id)} className="text-left bg-white rounded-2xl overflow-hidden border border-[#EADFCB] shadow-md shadow-[#C8973E]/5 flex flex-col hover:border-[#C8973E] transition">
                      <span className="relative w-full aspect-square bg-[#F6EBD8] flex items-center justify-center overflow-hidden">
                        {p.foto_url ? <Image src={p.foto_url} alt="" fill sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw" className="object-cover" /> : <Mangkuk />}
                      </span>
                      <span className="p-3 sm:p-4 flex-1 flex flex-col w-full">
                        <b className="text-[#3D2810] leading-snug text-sm sm:text-base">{p.nama_paket}</b>
                        {utama.length > 0 && <span className="text-xs text-[#8B7355] mt-1">{utama.map((v) => v.nama).join(" · ")}</span>}
                        <span className="mt-auto pt-3 flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#A67B2E]">{bedaHarga && <span className="block text-[11px] font-normal text-[#8B7355]">mulai</span>}{rp(hargaMulai(p, data.varian))}</span>
                          <span aria-hidden className="shrink-0 w-9 h-9 rounded-full border border-[#C8973E] text-[#A67B2E] text-xl leading-none flex items-center justify-center">+</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : belumAda}
        </div>
      </section>

      {/* ===== BUKU MENU (buku yang sama dengan halaman reservasi) ===== */}
      <section className="pt-14 pb-10 md:py-20 px-4 bg-[#FDF6EC] border-t border-[#EADFCB]">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-6 md:gap-12 items-center">
          <div className="order-2 md:order-1">
            <p className="text-[#C8973E] text-sm tracking-[0.3em] uppercase font-semibold">Buku Menu</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#5C3D1A] font-serif mt-3 leading-snug">Hidangan Resto Yassalam untuk Momen Anda</h2>
            <p className="text-[#C8973E]/40 mt-4 mb-5">━━ ✦ ━━</p>
            <p className="text-[#8B7355] leading-relaxed text-[15px]">Lewat Pre Order, hidangan yang biasa Anda nikmati di resto kami siapkan sesuai jadwal Anda: untuk makan bersama keluarga, rapat kantor, pengajian, hingga syukuran di rumah.</p>
            <p className="text-[#8B7355] leading-relaxed text-[15px] mt-4">Mulai dari nasi dalam nampan untuk disantap bersama, shawarma dan kebab, hingga kunafa dan minuman khas Yassalam. Buka buku menu kami untuk melihat semuanya.</p>
            <div className="mt-8 flex items-center gap-6">
              {jumlahMenu !== null && (
                <>
                  <div className="flex items-center gap-3"><p className="text-4xl font-bold text-[#C8973E] font-serif leading-none">{jumlahMenu}</p><p className="text-xs text-[#8B7355] leading-tight">Pilihan<br />Menu</p></div>
                  <div className="h-10 w-px bg-[#C8973E]/20" />
                </>
              )}
              <div className="flex items-center gap-3"><p className="text-4xl font-bold text-[#C8973E] font-serif leading-none">{batas}</p><p className="text-xs text-[#8B7355] leading-tight">Paling Lambat<br />Memesan</p></div>
            </div>
          </div>
          <div className="order-1 md:order-2">
            <div className="overflow-hidden bg-[#FDF6EC]"><MenuFlipbook kendaliRef={kendaliBuku} onBalik={setHalBuku} /></div>
            <div className="flex items-center justify-center gap-3 mt-1">
              <button onClick={() => kendaliBuku.current?.mundur()} aria-label="Halaman sebelumnya" className="w-11 h-11 rounded-full bg-white border border-[#EADFCB] text-[#5C3D1A] text-2xl leading-none shadow-sm">‹</button>
              <span className="text-xs text-[#8B7355] min-w-[130px] text-center">{labelBuku}</span>
              <button onClick={() => kendaliBuku.current?.maju()} aria-label="Halaman berikutnya" className="w-11 h-11 rounded-full bg-white border border-[#EADFCB] text-[#5C3D1A] text-2xl leading-none shadow-sm">›</button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== CARA PESAN ===== */}
      <section id="cara" className="py-16 sm:py-20 px-4 bg-white/60 border-y border-[#EADFCB] scroll-mt-4">
        <div className="max-w-6xl mx-auto">
          <KepalaBagian kecil="Alur Pemesanan" besar="Pesan Online dalam 4 Langkah" />
          <ol className="grid sm:grid-cols-4 gap-4">
            {langkah.map(([j, t], i) => (
              <li key={j} className="bg-white rounded-3xl p-5 border border-[#C8973E]/15 shadow-lg shadow-[#C8973E]/5">
                <span className="w-9 h-9 rounded-full bg-[#1a0f07] text-[#E9C77E] font-bold flex items-center justify-center">{i + 1}</span>
                <p className="font-bold text-[#5C3D1A] mt-3">{j}</p>
                <p className="text-sm text-[#8B7355] mt-1 leading-relaxed">{t}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ===== TANYA JAWAB ===== */}
      <section className="py-16 sm:py-20 px-4">
        <div className="max-w-3xl mx-auto">
          <KepalaBagian kecil="Tanya Jawab" besar="Yang Sering Ditanyakan" />
          <div className="space-y-3">
            {[
              ...tanya.map(([q, a]) => ({ q, a: <>{a}</> })),
              { q: "Mau pesan Aqiqah, apakah di sini?", a: <>Aqiqah punya halaman sendiri karena ada data anak dan hangtag. <Link href={`/aqiqah?outlet=${outlet}`} className="underline text-[#A67B2E]">Buka halaman Aqiqah</Link>.</> },
            ].map(({ q, a }) => (
              <details key={q} className="group bg-white rounded-2xl border border-[#EADFCB] px-5 py-4">
                <summary className="flex items-center justify-between gap-4 font-semibold text-[#5C3D1A] cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  {q}<span className="text-[#C8973E] text-xl transition group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="text-sm text-[#8B7355] mt-3 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ===== AJAKAN PESAN ===== */}
      <section className="relative bg-[#1a0f07] px-4 py-16 text-center overflow-hidden">
        <div className="absolute inset-0 opacity-[0.08]" style={pola} />
        <div className="relative max-w-3xl mx-auto">
          <h2 className="font-serif italic text-[#C8973E] text-3xl sm:text-4xl">Sudah tahu mau pesan apa?</h2>
          <p className="text-white/70 mt-3 text-sm">Pilih jadwal dan menu, lalu bayar DP minimal 50% atau langsung lunas (pesan H-1 wajib lunas). Admin akan mengonfirmasi lewat WhatsApp.</p>
          <div className="mt-7 grid sm:grid-cols-2 gap-3 max-w-lg mx-auto">
            <button onClick={() => bukaPesan()} className={`${tombolEmas} py-4 rounded-xl`}>Pre Order Sekarang</button>
            <a href={`https://wa.me/${WA_CS[outlet]}?text=${encodeURIComponent(`Halo Yassalam, saya ingin bertanya tentang Pre Order di outlet ${OUTLET_LABEL[outlet]}.`)}`} target="_blank" rel="noopener noreferrer" className="py-4 rounded-xl border-2 border-[#25D366] text-[#25D366] font-bold">Chat CS Pre Order</a>
          </div>
        </div>
      </section>
      <footer className="bg-[#1a0f07] border-t border-[#C8973E]/10 py-8 px-4 text-center pb-28 sm:pb-8">
        <p className="text-[#C8973E]/30 text-sm">━━ ✦ ━━</p>
        <p className="text-[#C8973E]/40 text-xs mt-3">© 2026 Yassalam Arabian Resto & Catering · Instagram @yassalamcatering</p>
      </footer>

      {/* ===== BAR BAWAH (HP) ===== */}
      <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden bg-white border-t border-[#EADFCB]">
        <div className="px-4 py-3 flex items-center gap-3">
          <div><p className="text-xs text-[#8B7355]">Pesan paling lambat</p><p className="font-bold text-[#5C3D1A]">{batas}</p></div>
          <button onClick={() => bukaPesan()} className={`${tombolEmas} flex-1 h-12 rounded-xl`}>Pre Order Sekarang</button>
        </div>
      </div>
      <FloatingWA nomor={WA_CS[outlet]} pesan="Halo Yassalam, saya butuh bantuan Pre Order" posisi="bottom-24 sm:bottom-6" />
    </div>
  );
}
