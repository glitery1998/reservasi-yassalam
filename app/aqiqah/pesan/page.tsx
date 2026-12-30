"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { ATURAN_AWAL, dataPoSiap, hargaMulai, jamAmbilPada, menitDari, pilihanPaket, siapkanDataPo, todayJakarta } from "../../pre-order/dataPo";
import type { DataPo, Libur, Opsi, Paket } from "../../pre-order/dataPo";
import { perkecilGambar } from "../../pre-order/perkecilGambar";
import { kirimPesanan } from "../../pre-order/kirimPesanan";
import LayarMengirim from "../../pre-order/LayarMengirim";
import type { Kemajuan } from "../../pre-order/LayarMengirim";
import { AQIQAH_MIN_HARI, DALIL, JAM_AQIQAH, MAKS_TAMBAHAN, binBinti, ekorPaket, hariMinggu, hitungHariKetujuh, kambingSunnah, ortuCetak, tambahHari, tanggalPanjang, teksAnakKe, teksTambahan } from "../sunnah";
import type { HitungAqiqah, JenisKelamin } from "../sunnah";
import { OUTLET_LABEL, WA_CS, paketDariNama } from "../katalog";
import PratinjauDesain from "./PratinjauDesain";
import FloatingWA from "../../FloatingWA";

// Pesan Aqiqah online (/aqiqah/pesan?outlet=solo|jogja, dibuka dari halaman depan /aqiqah): alurnya sama dengan Pre Order
// (data anak → jadwal → paket → pratinjau pesanan & hangtag/stiker → DP + bukti transfer), pesanan masuk ke tablet POS (PO Online) dan WhatsApp CS Pre Order.
// Paket diambil dari kategori "Aqiqah" di backoffice POS (lihat dataPo.ts).
// Isian awal dari "Hitung Hari ke-7" di halaman depan: ?lahir=YYYY-MM-DD&jam=HH:MM&jk=L|P

type Baris = { key: string; menuId: number; nama: string; varianId: number | null; varianLainIds: number[]; varianNama: string | null; addonIds: number[]; addonNama: string[]; addonJumlah?: number[]; satuan: number; jumlah: number; catatan: string; ekor: number };
type Saran = { status: "tepat" | "lewat" | "dekat" | "libur" | "minggu" | "jauh"; tanggal: string | null };

/** Jumlah tiap tambahan untuk satu paket (urut sama dengan addonIds) */
const jumlahTambahan = (b: Baris, i: number) => b.addonJumlah?.[i] ?? 1;

const rp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const jamTeks = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
const tglPendek = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}`;
};
/** Jam sekarang di WIB ("14:05"), untuk menolak jam lahir yang belum terjadi */
const jamSekarangJakarta = () => new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });

// Isian form disimpan di tab ini supaya tidak hilang saat halaman dimuat ulang; hilang sendiri saat tab ditutup atau pesanan terkirim.
// Foto bukti transfer tidak bisa disimpan peramban, jadi perlu dipilih lagi.
const KUNCI_ISIAN = "yassalam_isian_aqiqah";
type Isian = {
  outlet: string; dariDepan: string; langkah: 1 | 2 | 3 | 4 | 5; namaAnak: string; jk: JenisKelamin | ""; anakKe: string; namaAyah: string; namaIbu: string; namaOrtu: string;
  tglLahir: string; jamLahir: string; tanggal: string; tanggalDipilih: boolean; jam: string; cara: "ambil" | "antar" | ""; alamat: string; keranjang: Baris[];
  nama: string; wa: string; catatan: string; dpMode: "50" | "lunas" | "lain"; dpLain: string; pengirim: string;
};
function bacaIsian(outlet: string | null, dariDepan: string): Partial<Isian> {
  try {
    const d = JSON.parse(sessionStorage.getItem(KUNCI_ISIAN) ?? "null") as Isian | null;
    if (!d || !outlet) return {};
    // Pindah outlet: paket, jadwal & harga berbeda, jadi hanya data orangnya yang dipakai lagi
    const x: Partial<Isian> = d.outlet === outlet ? { ...d } : { ...d, langkah: 1, keranjang: [], tanggal: "", tanggalDipilih: false, jam: "" };
    // Baru datang dari "Hitung Hari ke-7" dengan data lahir lain: data barunya yang dipakai
    if (dariDepan && d.dariDepan !== dariDepan) { delete x.tglLahir; delete x.jamLahir; delete x.jk; x.langkah = 1; x.tanggalDipilih = false; }
    return x;
  } catch { return {}; }
}

function AqiqahForm() {
  const router = useRouter();
  const params = useSearchParams();
  const outlet = params.get("outlet") === "jogja" ? "jogja" : params.get("outlet") === "solo" ? "solo" : null;

  const dariDepan = ["lahir", "jam", "jk"].some((k) => params.get(k)) ? ["lahir", "jam", "jk"].map((k) => params.get(k) ?? "").join("|") : "";
  const [simpan] = useState(() => bacaIsian(outlet, dariDepan));
  const [langkahPilih, setLangkah] = useState<1 | 2 | 3 | 4 | 5>(simpan.langkah ?? 1);
  // Data yang sudah disiapkan beranda (saat tombol Aqiqah ditekan) langsung dipakai, tanpa "Memuat paket…"
  const [awal] = useState(() => (outlet ? dataPoSiap(outlet) : null));
  const [loading, setLoading] = useState(!awal);
  const [gagal, setGagal] = useState(false);
  const [percobaan, setPercobaan] = useState(0);
  const [paket, setPaket] = useState<Paket[]>(awal?.aqiqah.paket ?? []);
  const [varian, setVarian] = useState<Opsi[]>(awal?.varian ?? []);
  const [addon, setAddon] = useState<Opsi[]>(awal?.addon ?? []);
  const [aturan, setAturan] = useState(awal?.aturan ?? ATURAN_AWAL);
  const [batasHari, setBatasHari] = useState({ min: awal?.aqiqah.minHari ?? AQIQAH_MIN_HARI, max: awal?.aqiqah.maxHari ?? ATURAN_AWAL.maxHari });
  const [libur, setLibur] = useState<Libur[]>(awal?.libur ?? []);

  // Data anak (tanggal/jam lahir & jenis kelamin bisa sudah diisi dari "Hitung Hari ke-7" di halaman depan)
  const [namaAnak, setNamaAnak] = useState(simpan.namaAnak ?? "");
  const [jk, setJk] = useState<JenisKelamin | "">(() => simpan.jk ?? (params.get("jk") === "L" ? "L" : params.get("jk") === "P" ? "P" : ""));
  const [anakKe, setAnakKe] = useState(simpan.anakKe ?? "");
  const [namaAyah, setNamaAyah] = useState(simpan.namaAyah ?? "");
  const [namaIbu, setNamaIbu] = useState(simpan.namaIbu ?? "");
  const [namaOrtu, setNamaOrtu] = useState(simpan.namaOrtu ?? "");
  const [tglLahir, setTglLahir] = useState(() => simpan.tglLahir ?? (/^\d{4}-\d{2}-\d{2}$/.test(params.get("lahir") ?? "") ? params.get("lahir")! : ""));
  const [jamLahir, setJamLahir] = useState(() => simpan.jamLahir ?? (/^\d{2}:\d{2}$/.test(params.get("jam") ?? "") ? params.get("jam")! : ""));
  const [lihatDalil, setLihatDalil] = useState(false);

  // Jadwal
  const [tanggal, setTanggal] = useState(simpan.tanggal ?? "");
  // true setelah pelanggan memilih sendiri tanggal di langkah Jadwal (pilihan itu tidak dikosongkan otomatis)
  const [tanggalDipilih, setTanggalDipilih] = useState(simpan.tanggalDipilih ?? false);
  // Pesan saat pelanggan memilih hari Minggu / hari libur (tanggalnya tidak diterima)
  const [tolakTanggal, setTolakTanggal] = useState("");
  const [jam, setJam] = useState(simpan.jam ?? "");
  // Belum dipilih sampai pelanggan memilih sendiri di langkah Jadwal
  const [cara, setCara] = useState<"ambil" | "antar" | "">(simpan.cara ?? "");
  const [alamat, setAlamat] = useState(simpan.alamat ?? "");

  // Paket
  const [keranjang, setKeranjang] = useState<Baris[]>(simpan.keranjang ?? []);
  const [pilih, setPilih] = useState<Paket | null>(null);
  const [pilihVarian, setPilihVarian] = useState<number | null>(null);
  // Pilihan wajib tambahan per grup (mis. "Variant Nasi Aqiqah"): nama grup → Id pilihan
  const [pilihLain, setPilihLain] = useState<Record<string, number>>({});
  // Id tambahan → jumlahnya untuk satu paket; tidak ada di sini = tidak dipilih (0 = kolom jumlah sedang dikosongkan)
  const [pilihAddon, setPilihAddon] = useState<Record<number, number>>({});
  const [pilihJumlah, setPilihJumlah] = useState(1);
  const [pilihCatatan, setPilihCatatan] = useState("");

  // Pemesan & bayar
  const [nama, setNama] = useState(simpan.nama ?? "");
  const [wa, setWa] = useState(simpan.wa ?? "");
  const [catatan, setCatatan] = useState(simpan.catatan ?? "");
  const [dpMode, setDpMode] = useState<"50" | "lunas" | "lain">(simpan.dpMode ?? "50");
  const [dpLain, setDpLain] = useState(simpan.dpLain ?? "");
  const [pengirim, setPengirim] = useState(simpan.pengirim ?? "");
  const [bukti, setBukti] = useState<File | null>(null);
  const [buktiUrl, setBuktiUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!bukti) return;
    const u = URL.createObjectURL(bukti);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBuktiUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [bukti]);
  // Terisi selama pesanan dikirim (layar kemajuan tampil sampai halaman status terbuka)
  const [kemajuan, setKemajuan] = useState<Kemajuan | null>(null);
  const mengirim = kemajuan !== null;
  // Kunci kiriman: tetap sama bila isi yang sama dikirim ulang, supaya server tidak membuat pesanan dobel
  const kunciKirim = useRef({ isi: "", kunci: "" });
  const [galat, setGalat] = useState("");
  const [tersalin, setTersalin] = useState(false);

  const hariIni = todayJakarta();
  const tglMin = tambahHari(hariIni, batasHari.min);
  const tglMax = tambahHari(hariIni, batasHari.max);
  const liburPada = (t: string) => libur.find((l) => l.tanggal_mulai <= t && l.tanggal_selesai >= t);
  const tanggalTutup = (t: string) => hariMinggu(t) || !!liburPada(t);
  // Tanggal pertama yang benar-benar bisa dipilih (H-3 bisa jatuh di hari Minggu / libur)
  let tglCepat = tglMin;
  while (tglCepat < tglMax && tanggalTutup(tglCepat)) tglCepat = tambahHari(tglCepat, 1);
  // Diambil maupun diantar: 10.00–15.00 (dan tidak di luar jam buka outlet)
  const jamTersedia = (t: string) => {
    const b = jamAmbilPada(aturan, t);
    return { buka: Math.max(b.buka, JAM_AQIQAH.buka), tutup: Math.min(b.tutup, JAM_AQIQAH.tutup) };
  };
  const jamBolehPada = (t: string, j: string) => { const m = menitDari(j); const b = jamTersedia(t); return m !== null && m >= b.buka && m <= b.tutup; };
  const jamBoleh = (j: string) => jamBolehPada(tanggal, j);
  const kurangJadwal =
    !cara ? "cara terima pesanan" :
    cara === "antar" && alamat.trim().length < 10 ? "alamat pengantaran" :
    !tanggal || tanggal < tglMin || tanggal > tglMax || tanggalTutup(tanggal) ? "tanggal" :
    !jam || !jamBoleh(jam) ? "jam" : "";
  // Jadwal yang tersimpan bisa jadi tidak berlaku lagi (mis. sudah lewat H-3): kembali ke langkah Jadwal sebelum pelanggan membayar
  const langkah = !loading && langkahPilih > 2 && kurangJadwal ? 2 : langkahPilih;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [langkah]);

  const terkirim = useRef(false);
  useEffect(() => {
    if (!outlet || terkirim.current) return;
    const d: Isian = { outlet, dariDepan: dariDepan || (simpan.dariDepan ?? ""), langkah, namaAnak, jk, anakKe, namaAyah, namaIbu, namaOrtu, tglLahir, jamLahir, tanggal, tanggalDipilih, jam, cara, alamat, keranjang, nama, wa, catatan, dpMode, dpLain, pengirim };
    try { sessionStorage.setItem(KUNCI_ISIAN, JSON.stringify(d)); } catch { /* penyimpanan peramban dimatikan: form tetap jalan */ }
  }, [outlet, dariDepan, simpan, langkah, namaAnak, jk, anakKe, namaAyah, namaIbu, namaOrtu, tglLahir, jamLahir, tanggal, tanggalDipilih, jam, cara, alamat, keranjang, nama, wa, catatan, dpMode, dpLain, pengirim]);

  useEffect(() => {
    if (!outlet) return;
    let batal = false;
    const pasang = (d: DataPo) => {
      setAturan(d.aturan);
      setBatasHari({ min: d.aqiqah.minHari, max: d.aqiqah.maxHari });
      setLibur(d.libur);
      setVarian(d.varian);
      setAddon(d.addon);
      setPaket(d.aqiqah.paket);
      // Keranjang yang tersimpan dicocokkan dengan menu terbaru: harga ikut yang sekarang, paket yang sudah tidak ada dikeluarkan
      setKeranjang((k) => k.flatMap((b) => {
        const p = d.aqiqah.paket.find((x) => x.Id === b.menuId);
        const idVarian = [...(b.varianId ? [b.varianId] : []), ...b.varianLainIds];
        const v = d.varian.filter((x) => idVarian.includes(x.Id)), a = d.addon.filter((x) => b.addonIds.includes(x.Id));
        if (!p || v.length !== idVarian.length || a.length !== b.addonIds.length) return [];
        return [{ ...b, satuan: p.harga + v.reduce((t, x) => t + x.harga_tambahan, 0) + a.reduce((t, x) => t + x.harga_tambahan * jumlahTambahan(b, b.addonIds.indexOf(x.Id)), 0) }];
      }));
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

  function pilihTanggal(t: string) {
    setTanggalDipilih(true);
    // Hanya tanggal dalam batas yang ditolak di sini, supaya tahun yang sedang diketik tidak terhapus
    if (t >= tglMin && t <= tglMax && tanggalTutup(t)) {
      const alasan = liburPada(t)?.alasan;
      setTanggal("");
      setTolakTanggal(hariMinggu(t) ? `${tanggalPanjang(t)} tidak bisa dipilih. Pilih hari Senin–Sabtu.` : `Outlet libur ${tanggalPanjang(t)}${alasan ? ` (${alasan})` : ""}. Pilih tanggal lain.`);
      return;
    }
    setTolakTanggal("");
    setTanggal(t);
    if (jam && !jamBolehPada(t, jam)) setJam("");
  }
  const jamHari = jamTersedia(tanggal);
  const pilihanJamSaja = useMemo(() => {
    const out: string[] = [];
    for (let h = Math.floor(jamHari.buka / 60); h <= Math.floor(jamHari.tutup / 60); h++) {
      const hh = String(h).padStart(2, "0");
      if (["00", "15", "30", "45"].some((m) => jamBoleh(`${hh}:${m}`))) out.push(hh);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jamHari.buka, jamHari.tutup]);
  const gabungJam = (h: string, m: string) => {
    if (!h) return "";
    if (m && jamBoleh(`${h}:${m}`)) return `${h}:${m}`;
    const ok = ["00", "15", "30", "45"].find((x) => jamBoleh(`${h}:${x}`));
    return ok ? `${h}:${ok}` : "";
  };

  /* ---- Panduan sunnah ---- */
  // Waktu lahir harus sudah terjadi (bukan besok, bukan jam yang belum lewat hari ini)
  const lahirValid = (t: string, j: string) => !!t && !!j && t >= "1940-01-01" && (t < hariIni || (t === hariIni && j <= jamSekarangJakarta()));
  const hitungLahir = (t: string, j: string) => (outlet && lahirValid(t, j) ? hitungHariKetujuh(t, j, outlet) : null);
  const hitung = hitungLahir(tglLahir, jamLahir);
  function saranDari(h: HitungAqiqah | null): Saran | null {
    if (!h) return null;
    const k = h.hariKetujuh;
    if (k > tglMax) return { status: "jauh", tanggal: null };
    if (k >= tglMin) return hariMinggu(k) ? { status: "minggu", tanggal: null } : liburPada(k) ? { status: "libur", tanggal: null } : { status: "tepat", tanggal: k };
    // Hari ke-7 sudah lewat: tanggal tidak diisikan, pelanggan memilih sendiri
    if (k < hariIni) return { status: "lewat", tanggal: null };
    return { status: "dekat", tanggal: tanggalTutup(tglCepat) ? null : tglCepat };
  }
  const saran = saranDari(hitung);
  // Tanggal acara otomatis diisi hari ke-7 (atau tanggal terdekat yang bisa) setiap data lahir berubah; pelanggan tetap boleh menggantinya.
  // Bila hari ke-7 sudah lewat / jatuh di hari Minggu atau libur, tanggal isian otomatis sebelumnya dikosongkan supaya pelanggan memilih sendiri.
  function ubahLahir(t: string, j: string) {
    setTglLahir(t);
    setJamLahir(j);
    const s = saranDari(hitungLahir(t, j));
    setTolakTanggal("");
    if (s?.tanggal) {
      setTanggal(s.tanggal);
      if (jam && !jamBolehPada(s.tanggal, jam)) setJam("");
    } else if (s && !tanggalDipilih) {
      setTanggal("");
    }
  }
  // Tanggal & jam lahir dari halaman depan: tanggal acara diisi hari ke-7 sekali, setelah aturan tanggal & libur termuat
  const isianAwal = useRef(simpan.tglLahir === undefined && !!(tglLahir && jamLahir));
  useEffect(() => {
    if (loading || !isianAwal.current) return;
    isianAwal.current = false;
    ubahLahir(tglLahir, jamLahir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);
  const rekomendasi = jk ? kambingSunnah(jk) : null;
  const adaKambing = paket.some((p) => ekorPaket(p.nama_paket, p.deskripsi) > 0);
  const totalEkor = keranjang.reduce((s, b) => s + b.ekor * b.jumlah, 0);

  /* ---- Ringkasan & validasi ---- */
  const subtotal = keranjang.reduce((s, b) => s + b.satuan * b.jumlah, 0);
  const total = subtotal; // tanpa pajak, sama seperti Pre Order
  const dpMin = Math.ceil(total / 2);
  const dpLainAngka = Number(dpLain.replace(/[^0-9]/g, "")) || 0;
  const dp = dpMode === "50" ? dpMin : dpMode === "lunas" ? total : dpLainAngka;
  const jumlahItem = keranjang.reduce((s, b) => s + b.jumlah, 0);

  const kurangAnak =
    namaAnak.trim().length < 2 ? "nama lengkap anak" :
    !tglLahir ? "tanggal lahir" :
    !jamLahir ? "jam lahir" :
    !hitung ? "waktu lahir (tidak boleh setelah saat ini)" :
    !jk ? "jenis kelamin anak" :
    !anakKe ? "anak ke-berapa" :
    namaAyah.trim().length < 2 ? "nama ayah" :
    namaIbu.trim().length < 2 ? "nama ibu" : "";
  // Paket Regular (thinwall) memakai stiker tutup, paket lain memakai hangtag; sertifikat & stiker dus untuk semua paket
  const jenisDipilih = keranjang.map((b) => paketDariNama(b.nama)?.id ?? "");
  const adaStiker = jenisDipilih.some((id) => id.startsWith("reguler"));
  // Paket Regular mendapat hangtag bila tambahan "Hang Tag" dipilih
  const adaHangtag = jenisDipilih.some((id) => id && !id.startsWith("reguler")) || keranjang.some((b) => b.addonNama.some((n) => /hang\s*tag/i.test(n)));

  function bukaPilih(p: Paket) {
    setPilih(p);
    const { utama, grup } = pilihanPaket(varian, p.Id);
    const v = utama[0] ?? null;
    setPilihVarian(v?.Id ?? null);
    setPilihLain(Object.fromEntries(grup.map((g) => [g.nama, g.opsi[0].Id])));
    setPilihAddon({});
    setPilihJumlah(jumlahSaran(p, v?.nama ?? null));
    setPilihCatatan("");
  }
  // Jumlah awal: cukup untuk memenuhi sunnah (mis. paket 1 ekor untuk anak laki-laki → 2), dikurangi kambing yang sudah dipilih
  function jumlahSaran(p: Paket, varianNama: string | null) {
    const ekor = ekorPaket(p.nama_paket, p.deskripsi, varianNama);
    const sisa = (rekomendasi ?? 0) - totalEkor;
    return ekor > 0 && sisa > 0 ? Math.ceil(sisa / ekor) : 1;
  }

  function tambahKeKeranjang() {
    if (!pilih) return;
    const v = varian.find((x) => x.Id === pilihVarian) ?? null;
    const adds = addon.filter((a) => a.menu_id === pilih.Id && pilihAddon[a.Id] > 0);
    const lain = pilihanPaket(varian, pilih.Id).grup.map((g) => g.opsi.find((o) => o.Id === pilihLain[g.nama]) ?? g.opsi[0]);
    const satuan = pilih.harga + (v?.harga_tambahan || 0) + lain.reduce((s, o) => s + o.harga_tambahan, 0) + adds.reduce((s, a) => s + a.harga_tambahan * pilihAddon[a.Id], 0);
    const key = `${pilih.Id}|${v?.Id ?? ""}|${lain.map((o) => o.Id).join(",")}|${adds.map((a) => `${a.Id}x${pilihAddon[a.Id]}`).sort().join(",")}|${pilihCatatan.trim()}`;
    const ekor = ekorPaket(pilih.nama_paket, pilih.deskripsi, v?.nama);
    setKeranjang((k) => {
      const ada = k.find((b) => b.key === key);
      if (ada) return k.map((b) => (b.key === key ? { ...b, jumlah: b.jumlah + pilihJumlah } : b));
      return [...k, { key, menuId: pilih.Id, nama: pilih.nama_paket, varianId: v?.Id ?? null, varianLainIds: lain.map((o) => o.Id), varianNama: [v?.nama, ...lain.map((o) => o.nama)].filter(Boolean).join(" · ") || null, addonIds: adds.map((a) => a.Id), addonNama: adds.map((a) => a.nama), addonJumlah: adds.map((a) => pilihAddon[a.Id]), satuan, jumlah: pilihJumlah, catatan: pilihCatatan.trim(), ekor }];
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

  function keBayar() {
    // Nama pemesan biasanya ayah si anak: diisi otomatis, tetap bisa diganti
    if (!nama.trim()) setNama(namaAyah.trim());
    setLangkah(5);
  }

  async function kirim() {
    setGalat("");
    if (kurangAnak) { setLangkah(1); return setGalat(`Lengkapi ${kurangAnak}.`); }
    if (kurangJadwal) { setLangkah(2); return setGalat(`Lengkapi ${kurangJadwal}.`); }
    if (nama.trim().length < 2) return setGalat("Isi nama pemesan.");
    if (!/^[0-9]{10,15}$/.test(wa.replace(/[^0-9]/g, ""))) return setGalat("No. WhatsApp harus 10–15 digit angka.");
    if (dp < dpMin) return setGalat(`DP minimal ${rp(dpMin)} (50% dari total).`);
    if (dp > total) return setGalat("Nominal DP melebihi total pesanan.");
    if (pengirim.trim().length < 2) return setGalat("Isi nama pengirim sesuai rekening yang dipakai transfer.");
    if (!bukti) return setGalat("Unggah foto bukti transfer.");
    setKemajuan({ tahap: "siap", persen: 0 });
    try {
      const pesanan = {
        jenis: "aqiqah",
        aqiqah: { namaAnak: namaAnak.trim(), jenisKelamin: jk, anakKe: Number(anakKe), namaAyah: namaAyah.trim(), namaIbu: namaIbu.trim(), namaOrtuCetak: namaOrtu.trim(), tanggalLahir: tglLahir, jamLahir },
        outlet, tanggal, jam, cara, alamat: cara === "antar" ? alamat.trim() : "", nama: nama.trim(), noWhatsapp: wa.replace(/[^0-9]/g, ""),
        catatan: catatan.trim(), namaPengirim: pengirim.trim(), dpAmount: dp,
        items: keranjang.map((b) => ({ menuId: b.menuId, varianId: b.varianId, varianLainIds: b.varianLainIds, addonIds: b.addonIds.flatMap((id, i) => Array<number>(jumlahTambahan(b, i)).fill(id)), jumlah: b.jumlah, catatan: b.catatan })),
      };
      const isi = JSON.stringify(pesanan);
      if (kunciKirim.current.isi !== isi) kunciKirim.current = { isi, kunci: crypto.randomUUID?.() ?? "" };
      const fd = new FormData();
      fd.append("data", JSON.stringify({ ...pesanan, kunci: kunciKirim.current.kunci }));
      fd.append("file", await perkecilGambar(bukti));
      setKemajuan({ tahap: "unggah", persen: 0 });
      const json = await kirimPesanan(fd, (persen) => setKemajuan({ tahap: persen === 100 ? "simpan" : "unggah", persen }));
      if (!json?.success) {
        setGalat(json?.error || "Pesanan gagal dikirim. Periksa sinyal lalu coba lagi.");
        setKemajuan(null);
        return;
      }
      terkirim.current = true;
      setKemajuan({ tahap: "selesai", persen: 100, kode: json.kode });
      try { sessionStorage.removeItem(KUNCI_ISIAN); } catch { /* diabaikan */ }
      router.push(`/pre-order/${json.token}`);
    } catch {
      setGalat("Pesanan gagal dikirim karena koneksi terputus. Coba lagi.");
      setKemajuan(null);
    }
  }

  if (!outlet) {
    return (
      <div className="min-h-screen bg-[#FDF6EC] flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-[#5C3D1A] font-serif text-xl font-bold">Pilih outlet dulu</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button onClick={() => router.replace("/aqiqah/pesan?outlet=solo")} className="py-4 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Solo</button>
            <button onClick={() => router.replace("/aqiqah/pesan?outlet=jogja")} className="py-4 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Yogyakarta</button>
          </div>
        </div>
      </div>
    );
  }

  const { utama: opsiVarian, grup: grupLain } = pilih ? pilihanPaket(varian, pilih.Id) : { utama: [] as Opsi[], grup: [] as { nama: string; opsi: Opsi[] }[] };
  const opsiAddon = pilih ? addon.filter((a) => a.menu_id === pilih.Id) : [];
  const satuanPilih = pilih ? pilih.harga + (varian.find((v) => v.Id === pilihVarian)?.harga_tambahan || 0) + grupLain.reduce((s, g) => s + (g.opsi.find((o) => o.Id === pilihLain[g.nama])?.harga_tambahan || 0), 0) + opsiAddon.reduce((s, a) => s + a.harga_tambahan * (pilihAddon[a.Id] ?? 0), 0) : 0;
  const inputClass = "w-full px-4 py-3.5 rounded-xl border-2 border-[#E8DCC8] focus:border-[#C8973E] bg-[#FEFCF8] outline-none text-[#5C3D1A] placeholder-[#C8B89A] transition-all text-[15px]";
  const labelClass = "block text-xs font-bold text-[#C8973E] mb-2 tracking-[0.15em] uppercase";
  const inputCls = "w-full rounded-xl border border-[#EADFCB] bg-white px-4 py-3 text-[#3D2810] text-base placeholder:text-[#B9A483] focus:outline-none focus:border-[#C8973E] focus:ring-1 focus:ring-[#C8973E]";
  const tombolUtama = "flex-1 h-14 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold disabled:opacity-40 transition";
  const kartu = "bg-white border border-[#C8973E]/12 rounded-3xl p-6 sm:p-8 shadow-lg shadow-[#C8973E]/5 space-y-5";
  const punyaVarianHarga = (p: Paket) => varian.some((v) => v.menu_id === p.Id && v.harga_tambahan > 0);
  const sebutanAnak = jk === "P" ? "perempuan" : "laki-laki";
  const linkCs = (teks: string) => `https://wa.me/${WA_CS[outlet]}?text=${encodeURIComponent(teks)}`;
  const namaLengkap = `${namaAnak.trim() || "Nama anak"} ${jk ? binBinti(jk) : "bin/binti"} ${namaAyah.trim() || "Nama ayah"}`;

  // Status jumlah kambing dibanding sunnah (2 ekor untuk laki-laki, 1 ekor untuk perempuan)
  const infoKambing = !rekomendasi || !adaKambing ? null
    : totalEkor === 0 ? { ok: false, teks: `Belum ada kambing dipilih. Sunnah untuk anak ${sebutanAnak}: ${rekomendasi} ekor.` }
    : totalEkor === rekomendasi ? { ok: true, teks: `${totalEkor} ekor kambing, sesuai sunnah untuk anak ${sebutanAnak}.` }
    : totalEkor < rekomendasi ? { ok: false, teks: `${totalEkor} ekor dipilih. Sunnah untuk anak laki-laki 2 ekor; bila belum mampu, 1 ekor tetap sah menurut banyak ulama.` }
    : { ok: true, teks: `${totalEkor} ekor dipilih (sunnah untuk anak ${sebutanAnak}: ${rekomendasi} ekor).` };

  const kosong = !loading && !gagal && paket.length === 0;

  return (
    <div className="min-h-screen bg-[#FDF6EC] pb-32">
      {/* Kepala */}
      <div className="bg-[#1a0f07] text-white">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => (langkah === 1 ? router.push(`/aqiqah?outlet=${outlet}`) : setLangkah((langkah - 1) as 1 | 2 | 3 | 4))} aria-label="Kembali" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-lg">←</button>
          <Image src="/logo.PNG" alt="Yassalam" width={36} height={36} />
          <div className="flex-1 min-w-0">
            <p className="font-serif text-[#C8973E] text-lg leading-tight">Aqiqah</p>
            <p className="text-xs text-white/70">Yassalam {OUTLET_LABEL[outlet]}</p>
          </div>
        </div>
        {!kosong && (
          <div className="max-w-2xl mx-auto px-4 pb-4">
            <div className="grid grid-cols-5 gap-1.5">
              {["Data Anak", "Jadwal", "Paket", "Pratinjau", "Bayar"].map((t, i) => (
                <div key={t}>
                  <div className={`h-1 rounded-full ${langkah >= i + 1 ? "bg-[#C8973E]" : "bg-white/15"}`} />
                  <p className={`mt-1.5 text-[11px] font-semibold ${langkah === i + 1 ? "text-[#E9C77E]" : "text-white/50"}`}>{t}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {gagal ? (
        <div className="text-center py-16 px-6 animate-fadeInUp">
          <p className="text-[#8B7355]">Paket gagal dimuat. Periksa sinyal internet Anda.</p>
          <button onClick={cobaLagi} className="mt-4 h-12 px-6 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Coba lagi</button>
        </div>
      ) : loading ? (
        <p className="text-center text-[#8B7355] py-16 animate-fadeInUp">Memuat paket Aqiqah…</p>
      ) : kosong ? (
        /* Belum ada paket Aqiqah di POS untuk outlet ini: arahkan ke CS */
        <div className="max-w-2xl mx-auto px-4 mt-8 animate-langkah">
          <div className={`${kartu} text-center`}>
            <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Pesan Aqiqah lewat CS kami</h2>
            <p className="text-[#8B7355] text-sm">Paket Aqiqah Yassalam {OUTLET_LABEL[outlet]} belum tersedia untuk dipesan online. CS kami siap membantu memilih paket dan menjadwalkan aqiqah putra-putri Anda.</p>
            <a href={linkCs(`Halo Yassalam, saya ingin order Aqiqah untuk outlet ${OUTLET_LABEL[outlet]}.`)} target="_blank" rel="noreferrer"
              className="flex items-center justify-center h-14 rounded-xl bg-gradient-to-r from-[#C8973E] to-[#A67B2E] text-white font-bold">Chat CS Aqiqah</a>
            <button onClick={() => router.push(`/aqiqah?outlet=${outlet}`)} className="text-sm font-semibold text-[#A67B2E]">← Kembali</button>
          </div>
        </div>
      ) : langkah === 1 ? (
        /* ===== LANGKAH 1: DATA ANAK & SARAN SUNNAH ===== */
        <div key="langkah-1" className="max-w-2xl mx-auto px-4 mt-6 space-y-5 animate-langkah">
          <div className={kartu}>
            <div>
              <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Data Anak</h2>
              <p className="text-[#8B7355] text-sm mt-1">Dari tanggal & jam lahir, sistem menghitung hari ke-7 dan jumlah kambing sesuai sunnah.</p>
            </div>
            <div>
              <label htmlFor="anak" className={labelClass}>Nama Lengkap Anak</label>
              <input id="anak" type="text" value={namaAnak} onChange={(e) => setNamaAnak(e.target.value)} placeholder="Nama lengkap anak" className={inputClass} autoComplete="off" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="tgllahir" className={labelClass}>Tanggal Lahir</label>
                <input id="tgllahir" type="date" max={hariIni} value={tglLahir} onChange={(e) => ubahLahir(e.target.value, jamLahir)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="jamlahir" className={labelClass}>Jam Lahir</label>
                <input id="jamlahir" type="time" value={jamLahir} onChange={(e) => ubahLahir(tglLahir, e.target.value)} className={inputClass} />
              </div>
            </div>
            {tglLahir && jamLahir && !hitung && <p className="text-sm text-[#A33A2F] font-semibold -mt-2">Waktu lahir tidak boleh setelah saat ini.</p>}
            <div>
              <label className={labelClass}>Jenis Kelamin</label>
              <div className="grid grid-cols-2 gap-3">
                {([["L", "Laki-laki"], ["P", "Perempuan"]] as const).map(([k, t]) => (
                  <button key={k} onClick={() => setJk(k)} className={`py-3.5 rounded-xl font-bold border-2 transition-all text-[15px] ${jk === k ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-[#FEFCF8] border-[#E8DCC8] text-[#5C3D1A]"}`}>{t}</button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="anakke" className={labelClass}>Anak Ke-</label>
              <select id="anakke" value={anakKe} onChange={(e) => setAnakKe(e.target.value)} className={inputClass}>
                <option value="">Pilih anak ke-berapa</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{jk ? teksAnakKe(jk, n) : `Anak ke-${n}`}</option>
                ))}
              </select>
              <p className="text-xs text-[#8B7355] mt-1.5">Dicetak di hangtag & stiker, contohnya &quot;{jk === "P" ? "Putri" : "Putra"} Ke-{anakKe || 1}&quot;.</p>
            </div>

            {/* Saran sunnah otomatis: ringkas, dalil dibuka lewat tombol */}
            {(hitung || jk) && (
              <div className="rounded-2xl bg-[#FDF6EC] border border-[#C8973E]/25 p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-[#C8973E] tracking-[0.15em] uppercase">Saran sunnah</p>
                  <button onClick={() => setLihatDalil(true)} className="text-xs font-bold text-[#A67B2E] underline underline-offset-2">Lihat dalil</button>
                </div>
                <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <span className="text-[#8B7355]">Hari ke-7</span>
                  {hitung ? <span className="font-bold text-[#5C3D1A]">{tanggalPanjang(hitung.hariKetujuh)}</span> : <span className="text-[#B8A88A]">isi tanggal & jam lahir</span>}
                  <span className="text-[#8B7355]">Kambing</span>
                  {rekomendasi ? <span className="font-bold text-[#5C3D1A]">{rekomendasi} ekor</span> : <span className="text-[#B8A88A]">pilih jenis kelamin</span>}
                </div>
                {hitung?.setelahMaghrib && <p className="text-xs text-[#8B7355] mt-2">Lahir setelah Maghrib (±{hitung.maghrib}), jadi dihitung mulai hari berikutnya.</p>}
                {hitung?.dekatMaghrib && <p className="text-xs text-[#7A4A0A] mt-1">Jam lahir dekat waktu Maghrib, mohon cocokkan dengan jadwal sholat setempat.</p>}
                {saran?.status === "lewat" && <p className="text-xs text-[#7A4A0A] mt-2 leading-relaxed">Hari ke-7 sudah lewat. Aqiqah tetap boleh dilaksanakan setelahnya menurut banyak ulama, antara lain mazhab Syafi’i.</p>}
              </div>
            )}
          </div>

          <div className={kartu}>
            <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Data Orang Tua</h2>
            <div>
              <label htmlFor="ayah" className={labelClass}>Nama Ayah</label>
              <input id="ayah" type="text" value={namaAyah} onChange={(e) => setNamaAyah(e.target.value)} placeholder="Nama ayah kandung" className={inputClass} autoComplete="off" />
              {/* Keterangan bahasa sehari-hari: bin/binti dijelaskan artinya, supaya tidak disangka harus diketik sendiri */}
              {namaAnak.trim() && namaAyah.trim() && jk ? (
                <p className="text-xs text-[#8B7355] mt-1.5 leading-relaxed">
                  Aqiqah atas nama <span className="font-semibold text-[#5C3D1A]">{namaAnak.trim()} {binBinti(jk)} {namaAyah.trim()}</span>, artinya {namaAnak.trim()} {jk === "L" ? "putra" : "putri"} dari Bapak {namaAyah.trim()}.
                </p>
              ) : (
                <p className="text-xs text-[#8B7355] mt-1.5 leading-relaxed">
                  Cukup tulis nama ayah saja. Sistem otomatis menyusun nama aqiqah anak, contohnya <span className="font-semibold text-[#5C3D1A]">Muhammad bin Ahmad</span> (artinya Muhammad putra dari Ahmad). Untuk anak perempuan memakai <i>binti</i>, artinya putri dari.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="ibu" className={labelClass}>Nama Ibu</label>
              <input id="ibu" type="text" value={namaIbu} onChange={(e) => setNamaIbu(e.target.value)} placeholder="Nama ibu kandung" className={inputClass} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="ortu" className={labelClass}>Nama Orang Tua di Hangtag & Stiker <span className="text-[#B8A88A] normal-case tracking-normal font-normal">(opsional)</span></label>
              <input id="ortu" type="text" maxLength={80} value={namaOrtu} onChange={(e) => setNamaOrtu(e.target.value)} placeholder={`${namaAyah.trim() || "Nama ayah"} & ${namaIbu.trim() || "Nama ibu"}`} className={inputClass} autoComplete="off" />
              <p className="text-xs text-[#8B7355] mt-1.5">Boleh nama panggilan. Bila dikosongkan, yang dicetak nama ayah & ibu di atas.</p>
            </div>
          </div>

          {galat && <p role="alert" className="text-sm font-semibold text-[#A33A2F] bg-[#FAEAE7] rounded-xl p-3">{galat}</p>}
        </div>
      ) : langkah === 2 ? (
        /* ===== LANGKAH 2: JADWAL (pilih diambil/diantar dulu, lalu tanggal & jam) ===== */
        <div key="langkah-2" className="max-w-2xl mx-auto px-4 mt-6 space-y-5 animate-langkah">
          <div className={kartu}>
            <div>
              <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Jadwal Aqiqah</h2>
              <p className="text-[#8B7355] text-sm mt-1">Pesanan Aqiqah paling lambat H-{batasHari.min} sebelum acara (paling cepat {tanggalPanjang(tglCepat)}). Hari Minggu tidak melayani pengambilan maupun pengantaran.</p>
            </div>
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
            {cara && (
              <>
              {saran && saran.status !== "tepat" && (
                <div className="rounded-2xl bg-[#FBF0DA] border border-[#E9C77E] p-4 text-sm text-[#7A4A0A] leading-relaxed">
                  {saran.status === "lewat" && <>Hari ke-7 ({tanggalPanjang(hitung!.hariKetujuh)}) sudah lewat. Aqiqah tetap boleh dilaksanakan setelahnya menurut banyak ulama, antara lain mazhab Syafi’i. Silakan pilih tanggal {cara === "antar" ? "diantar" : "diambil"}.</>}
                  {saran.status === "dekat" && <>Hari ke-7 jatuh pada {tanggalPanjang(hitung!.hariKetujuh)}, sedangkan pesanan Aqiqah paling lambat H-{batasHari.min} (paling cepat {tanggalPanjang(tglCepat)}). Untuk tetap di hari ke-7, silakan <a href={linkCs(`Halo Yassalam, saya ingin order Aqiqah di outlet ${OUTLET_LABEL[outlet]} untuk hari ke-7 (${tanggalPanjang(hitung!.hariKetujuh)}).`)} target="_blank" rel="noreferrer" className="font-bold underline">hubungi CS kami</a>. Aqiqah setelah hari ke-7 tetap sah menurut banyak ulama.</>}
                  {saran.status === "minggu" && <>Hari ke-7 jatuh pada {tanggalPanjang(hitung!.hariKetujuh)}, sedangkan hari Minggu kami tidak melayani pengambilan maupun pengantaran. Silakan pilih hari Senin–Sabtu; aqiqah setelah hari ke-7 tetap sah menurut banyak ulama.</>}
                  {saran.status === "libur" && <>Outlet libur pada hari ke-7 ({tanggalPanjang(hitung!.hariKetujuh)}). Silakan pilih tanggal lain; aqiqah setelah hari ke-7 tetap sah menurut banyak ulama.</>}
                  {saran.status === "jauh" && <>Hari ke-7 ({tanggalPanjang(hitung!.hariKetujuh)}) di luar batas pesan online. Silakan <a href={linkCs(`Halo Yassalam, saya ingin order Aqiqah di outlet ${OUTLET_LABEL[outlet]} untuk ${tanggalPanjang(hitung!.hariKetujuh)}.`)} target="_blank" rel="noreferrer" className="font-bold underline">hubungi CS kami</a>.</>}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tgl" className={labelClass}>Tanggal</label>
                  <input id="tgl" type="date" min={tglMin} max={tglMax} value={tanggal} onChange={(e) => pilihTanggal(e.target.value)} className={inputClass} />
                  {tolakTanggal && <p role="alert" className="text-sm text-[#A33A2F] font-semibold mt-1.5">{tolakTanggal}</p>}
                  {hitung && tanggal && !tanggalTutup(tanggal) && (
                    tanggal === hitung.hariKetujuh
                      ? <p className="text-xs text-[#1F6B40] font-semibold mt-1.5">✓ Tepat hari ke-7 sesuai sunnah</p>
                      : <p className="text-xs text-[#8B7355] mt-1.5">Hari ke-7: {tanggalPanjang(hitung.hariKetujuh)}</p>
                  )}
                </div>
                <div>
                  <p className={labelClass}>Jam</p>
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
                  <p className="text-xs text-[#8B7355] mt-1.5">{cara === "antar" ? "Pengantaran" : "Pengambilan"} hanya pukul {jamTeks(jamHari.buka)}–{jamTeks(jamHari.tutup)}.</p>
                </div>
              </div>
              </>
            )}
          </div>
          {galat && <p role="alert" className="text-sm font-semibold text-[#A33A2F] bg-[#FAEAE7] rounded-xl p-3">{galat}</p>}
        </div>
      ) : langkah === 3 ? (
        /* ===== LANGKAH 3: PAKET ===== */
        <div key="langkah-3" className="max-w-2xl mx-auto px-4 mt-6 space-y-4 animate-langkah">
          <div>
            <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Pilih Paket Aqiqah</h2>
            <p className="text-[#8B7355] text-sm mt-1">Untuk {namaLengkap}.</p>
          </div>
          {infoKambing && (
            <p className={`text-sm font-semibold rounded-xl p-3 ${infoKambing.ok ? "bg-[#E6F1EA] text-[#1F6B40]" : "bg-[#FBF0DA] text-[#7A4A0A]"}`}>{infoKambing.ok ? "✓ " : ""}{infoKambing.teks}</p>
          )}
          <div className="bg-white border border-[#EADFCB] rounded-2xl divide-y divide-[#F1E7D6] overflow-hidden">
            {paket.map((p) => {
              const diKeranjang = keranjang.filter((b) => b.menuId === p.Id).reduce((s, b) => s + b.jumlah, 0);
              const ekor = ekorPaket(p.nama_paket, p.deskripsi);
              const sesuai = !!rekomendasi && ekor > 0 && ekor === rekomendasi;
              const kali = rekomendasi && ekor > 0 && ekor < rekomendasi && rekomendasi % ekor === 0 ? rekomendasi / ekor : 0;
              return (
                <button key={p.Id} onClick={() => bukaPilih(p)} className="w-full text-left p-3 flex gap-3 items-center hover:bg-[#FDF9F2] transition">
                  <div className="relative w-[72px] h-[72px] rounded-xl bg-[#F6EBD8] overflow-hidden shrink-0 flex items-center justify-center">
                    {p.foto_url ? <Image src={p.foto_url} alt="" fill sizes="72px" className="object-cover" /> : <svg viewBox="0 0 24 24" className="w-7 h-7 text-[#D9C29A]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 13h16a8 8 0 0 1-16 0zM12 5v2M9 6l.5 1.5M15 6l-.5 1.5" /></svg>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[#3D2810] leading-snug">{p.nama_paket}</p>
                    {p.deskripsi && <p className="text-xs text-[#8B7355] mt-0.5 line-clamp-2">{p.deskripsi}</p>}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-sm font-bold text-[#A67B2E]">{punyaVarianHarga(p) ? "mulai " : ""}{rp(hargaMulai(p, varian))}</span>
                      {sesuai && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E6F1EA] text-[#1F6B40]">Sesuai sunnah</span>}
                      {kali > 0 && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FBF0DA] text-[#7A4A0A]">Pilih {kali}× untuk sunnah</span>}
                    </div>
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
      ) : langkah === 4 ? (
        /* ===== LANGKAH 4: PRATINJAU PESANAN & DESAIN CETAK ===== */
        <div key="langkah-4" className="max-w-2xl mx-auto px-4 mt-6 space-y-7 animate-langkah">
          <section>
            <div className="flex items-end justify-between mb-3">
              <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Pratinjau Pesanan</h2>
              <button onClick={() => setLangkah(3)} className="text-sm font-semibold text-[#A67B2E]">+ Tambah paket</button>
            </div>
            <div className="bg-white border border-[#EADFCB] rounded-2xl">
              <div className="px-4 py-3 border-b border-[#F1E7D6] text-sm">
                <p className="font-bold text-[#3D2810]">{namaLengkap}</p>
                <p className="text-xs text-[#8B7355] mt-0.5">{jk ? teksAnakKe(jk, Number(anakKe)) || (jk === "P" ? "Perempuan" : "Laki-laki") : ""} · ibu {namaIbu.trim()} · lahir {tglLahir ? tanggalPanjang(tglLahir) : ""}, {jamLahir.replace(":", ".")}</p>
                <p className="text-xs text-[#8B7355] mt-0.5">Nama orang tua di hangtag & stiker: <span className="font-semibold text-[#5C3D1A]">{ortuCetak({ namaAyah: namaAyah.trim(), namaIbu: namaIbu.trim(), namaOrtuCetak: namaOrtu })}</span></p>
              </div>
              <div className="px-4 py-3 flex items-center gap-2 text-sm text-[#5C3D1A] border-b border-[#F1E7D6]">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#A67B2E]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
                <span className="font-semibold">{tanggal ? tglPendek(tanggal) : ""} · {jam.replace(":", ".")}</span>
                <span className="text-[#8B7355]">· {cara === "antar" ? "Diantar" : "Ambil sendiri"}</span>
                {hitung && tanggal === hitung.hariKetujuh && <span className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E6F1EA] text-[#1F6B40]">Hari ke-7</span>}
              </div>
              <div className="divide-y divide-[#F1E7D6]">
                {keranjang.map((b) => (
                  <div key={b.key} className="px-4 py-3">
                  <div className="flex gap-3 items-center">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#3D2810] text-sm">{b.nama}</p>
                      {(b.varianNama || b.addonNama.length > 0 || b.catatan) && (
                        <p className="text-xs text-[#8B7355] mt-0.5">{[b.varianNama, ...b.addonNama.map((n, i) => teksTambahan(n, jumlahTambahan(b, i), b.jumlah)), b.catatan && `"${b.catatan}"`].filter(Boolean).join(" · ")}</p>
                      )}
                      <p className="text-sm text-[#A67B2E] font-bold mt-0.5">{rp(b.satuan * b.jumlah)}</p>
                    </div>
                    <div className="flex items-center rounded-full border border-[#EADFCB]">
                      <button onClick={() => ubahJumlah(b.key, -1)} aria-label={`Kurangi ${b.nama}`} className="w-9 h-9 text-[#5C3D1A] text-lg">−</button>
                      <span className="w-6 text-center font-bold text-sm text-[#3D2810]">{b.jumlah}</span>
                      <button onClick={() => ubahJumlah(b.key, 1)} aria-label={`Tambah ${b.nama}`} className="w-9 h-9 text-[#5C3D1A] text-lg">+</button>
                    </div>
                  </div>
                  {paketDariNama(b.nama) && (
                    <ul className="mt-2 rounded-xl bg-[#FDF9F2] px-3 py-2.5 text-xs text-[#5C3D1A] space-y-1">
                      {paketDariNama(b.nama)!.isi.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="text-[#C8973E]">✓</span>{x}</li>)}
                    </ul>
                  )}
                  </div>
                ))}
              </div>
              {infoKambing && <p className={`px-4 py-2.5 text-xs font-semibold border-t border-[#F1E7D6] ${infoKambing.ok ? "text-[#1F6B40]" : "text-[#7A4A0A]"}`}>{infoKambing.ok ? "✓ " : ""}{infoKambing.teks}</p>}
              <div className="px-4 py-3 flex justify-between items-center border-t border-[#F1E7D6] bg-[#FDF9F2] rounded-b-2xl">
                <span className="text-sm text-[#8B7355]">Total · {jumlahItem} item</span>
                <span className="font-bold text-lg text-[#3D2810]">{rp(total)}</span>
              </div>
            </div>
          </section>
          {jk && keranjang.length > 0 && (
            <section>
              <div className="flex items-end justify-between mb-1">
                <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Tampilan {[adaHangtag && "Hangtag", adaStiker && "Stiker"].filter(Boolean).join(", ") || "Stiker"} & Sertifikat</h2>
                <button onClick={() => setLangkah(1)} className="shrink-0 text-sm font-semibold text-[#A67B2E]">Ubah data</button>
              </div>
              <p className="text-sm text-[#8B7355] mb-3">Periksa ejaan nama, tanggal lahir, dan nama orang tua. Ketuk gambar untuk memperbesar.</p>
              <PratinjauDesain hangtag={adaHangtag} stiker={adaStiker} tanggalAcara={tanggal}
                anak={{ namaAnak: namaAnak.trim(), jenisKelamin: jk, anakKe: Number(anakKe) || null, namaAyah: namaAyah.trim(), namaIbu: namaIbu.trim(), namaOrtuCetak: namaOrtu.trim(), tanggalLahir: tglLahir, jamLahir }} />
              <p className="text-xs text-[#8B7355] mt-3">Gambar ini contoh tampilan. Ukuran dan jenis huruf pada hasil cetak bisa sedikit berbeda.</p>
            </section>
          )}
        </div>
      ) : (
        /* ===== LANGKAH 5: PEMESAN & PEMBAYARAN ===== */
        <div key="langkah-5" className="max-w-2xl mx-auto px-4 mt-6 space-y-7 animate-langkah">
          <div className="bg-white border border-[#EADFCB] rounded-2xl px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold text-[#3D2810]">{keranjang.map((b) => `${b.jumlah}× ${b.nama}`).join(", ")}</p>
              <button onClick={() => setLangkah(4)} className="shrink-0 text-sm font-semibold text-[#A67B2E]">Lihat pratinjau</button>
            </div>
            <p className="text-xs text-[#8B7355] mt-1">{namaAnak.trim()} · {tanggal ? tglPendek(tanggal) : ""} · {jam.replace(":", ".")} · {cara === "antar" ? "Diantar" : "Ambil sendiri"}</p>
            <div className="flex justify-between items-center mt-2 pt-2 border-t border-[#F1E7D6]">
              <span className="text-sm text-[#8B7355]">Total</span>
              <span className="font-bold text-lg text-[#3D2810]">{rp(total)}</span>
            </div>
          </div>

          <div className={kartu}>
            <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Data Pemesan</h2>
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
              <textarea id="cat" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: masak tidak pedas, kemasan box untuk dibagikan, dll." className={inputClass + " resize-none"} />
            </div>
          </div>

          <div className={kartu}>
            <div>
              <h2 className="text-xl font-bold text-[#5C3D1A] font-serif">Pembayaran Uang Muka</h2>
              <p className="text-[#8B7355] text-sm mt-1">Minimal 50% dari total. Sisanya dibayar saat pesanan {cara === "antar" ? "diantar" : "diambil"}.</p>
            </div>
            <div>
              <label className={labelClass}>Jumlah DP</label>
              <div className="grid grid-cols-3 gap-2">
                {([["50", "DP 50%"], ["lunas", "Lunas"], ["lain", "Nominal lain"]] as const).map(([k, t]) => (
                  <button key={k} onClick={() => setDpMode(k)} className={`py-3 rounded-xl text-sm font-bold border-2 transition-all ${dpMode === k ? "bg-[#C8973E] border-[#C8973E] text-white" : "bg-[#FEFCF8] border-[#E8DCC8] text-[#5C3D1A]"}`}>{t}</button>
                ))}
              </div>
              {dpMode === "lain" && (
                <input id="dpl" inputMode="numeric" value={dpLain} onChange={(e) => setDpLain(e.target.value)} placeholder={`Minimal ${rp(dpMin)}`} aria-label="Nominal DP" className={`${inputClass} mt-3`} />
              )}
            </div>

            <div className="bg-[#FDF6EC] border-2 border-[#C8973E]/20 rounded-2xl p-5">
              <p className="text-xs font-bold text-[#C8973E] mb-3 tracking-[0.15em] uppercase">Transfer ke rekening berikut</p>
              <div className="bg-white rounded-xl p-4 border border-[#E8DCC8] space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {/bca/i.test(aturan.bank) && <img src="/logo-bca.svg" alt="Bank BCA" width={115} height={36} className="h-9 w-auto" />}
                <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  {!/bca/i.test(aturan.bank) && <><span className="text-[#8B7355]">Bank</span><span className="font-bold text-[#5C3D1A]">{aturan.bank}</span></>}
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
                  <p className="text-xs text-[#8B7355] text-right">Sisa saat {cara === "antar" ? "diantar" : "diambil"}<br /><span className="font-semibold text-[#5C3D1A]">{rp(Math.max(0, total - dp))}</span></p>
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
      {!loading && !gagal && !kosong && (
        <div className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-[#EADFCB] z-20">
          <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
            {langkah === 1 && (
              <div className="min-w-0 max-w-[45%]">
                {kurangAnak ? (
                  <p className="text-xs text-[#8B7355] leading-snug">Lengkapi {kurangAnak}</p>
                ) : hitung && (
                  <>
                    <p className="text-xs text-[#8B7355]">Hari ke-7</p>
                    <p className="font-bold text-[#5C3D1A]">{tglPendek(hitung.hariKetujuh)}</p>
                  </>
                )}
              </div>
            )}
            {langkah === 2 && (
              <div className="min-w-0 max-w-[45%]">
                {kurangJadwal ? (
                  <p className="text-xs text-[#8B7355] leading-snug">Lengkapi {kurangJadwal}</p>
                ) : (
                  <>
                    <p className="text-xs text-[#8B7355]">{tglPendek(tanggal)}</p>
                    <p className="font-bold text-[#5C3D1A]">{jam.replace(":", ".")} · {cara === "ambil" ? "Ambil" : "Diantar"}</p>
                  </>
                )}
              </div>
            )}
            {langkah === 3 && (
              <div className="flex-1 min-w-0">
                <p className="text-xs text-[#8B7355]">{jumlahItem > 0 ? `${jumlahItem} item${adaKambing ? ` · ${totalEkor} ekor` : ""}` : "Belum ada paket"}</p>
                <p className="font-bold text-[#5C3D1A]">{rp(subtotal)}</p>
              </div>
            )}
            {langkah === 4 && (
              <div className="min-w-0">
                <p className="text-xs text-[#8B7355]">Total</p>
                <p className="font-bold text-[#5C3D1A]">{rp(total)}</p>
              </div>
            )}
            {langkah === 5 && (
              <div className="min-w-0">
                <p className="text-xs text-[#8B7355]">Transfer</p>
                <p className="font-bold text-[#5C3D1A]">{rp(dp)}</p>
              </div>
            )}
            {langkah === 1 && <button disabled={!!kurangAnak} onClick={() => { setGalat(""); setLangkah(2); }} className={tombolUtama}>Lanjut</button>}
            {langkah === 2 && <button disabled={!!kurangJadwal} onClick={() => { setGalat(""); setLangkah(3); }} className={tombolUtama}>Lanjut pilih paket</button>}
            {langkah === 3 && <button disabled={keranjang.length === 0} onClick={() => { setGalat(""); setLangkah(4); }} className={`${tombolUtama} max-w-[200px]`}>Lihat pratinjau</button>}
            {langkah === 4 && <button disabled={keranjang.length === 0} onClick={keBayar} className={tombolUtama}>Sudah benar, bayar</button>}
            {langkah === 5 && <button disabled={mengirim || keranjang.length === 0} onClick={kirim} className={tombolUtama}>{mengirim ? "Mengirim…" : "Kirim Pesanan Aqiqah"}</button>}
          </div>
        </div>
      )}

      {/* Tombol WA bantuan seperti halaman reservasi (nomor CS Pre Order outlet), di atas bilah tombol bawah;
          disembunyikan saat jendela dalil / pilih paket terbuka supaya tidak menutupi tombolnya */}
      {!lihatDalil && !pilih && !mengirim && <FloatingWA nomor={WA_CS[outlet]} pesan="Halo Yassalam, saya butuh bantuan pesan Aqiqah" posisi={!loading && !gagal && !kosong ? "bottom-24" : "bottom-6"} />}

      {kemajuan && <LayarMengirim kemajuan={kemajuan} />}

      {/* Jendela dalil */}
      {lihatDalil && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center" onClick={() => setLihatDalil(false)}>
          <div role="dialog" aria-modal="true" aria-label="Dalil aqiqah" className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[85vh] overflow-y-auto p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center gap-3">
              <p className="font-bold text-[#3D2810] text-lg">Dalil Aqiqah</p>
              <button onClick={() => setLihatDalil(false)} aria-label="Tutup" className="shrink-0 w-9 h-9 rounded-full bg-[#F1E7D6] text-[#5C3D1A]">✕</button>
            </div>
            {DALIL.map((d) => (
              <div key={d.sumber} className="rounded-2xl bg-[#FDF6EC] p-4 space-y-2">
                <p className="text-xs font-bold text-[#C8973E] tracking-[0.15em] uppercase">{d.judul}</p>
                <p dir="rtl" lang="ar" className="text-lg leading-loose text-right text-[#3D2810]">{d.arab}</p>
                <p className="text-sm text-[#5C3D1A] leading-relaxed">“{d.arti}”</p>
                <p className="text-xs text-[#8B7355]">{d.sumber} · <span className="font-bold text-[#1F6B40]">{d.derajat}</span></p>
              </div>
            ))}
            <p className="text-xs text-[#8B7355] leading-relaxed">Hari lahir dihitung hari pertama, dan hari berganti saat Maghrib.</p>
          </div>
        </div>
      )}

      {/* Jendela pilih paket */}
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
                  {pilih.deskripsi && <p className="text-sm text-[#8B7355] mt-1 whitespace-pre-line">{pilih.deskripsi}</p>}
                </div>
                <button onClick={() => setPilih(null)} aria-label="Tutup" className="shrink-0 w-9 h-9 rounded-full bg-[#F1E7D6] text-[#5C3D1A]">✕</button>
              </div>
              {opsiVarian.length > 0 && (
                <div>
                  <p className="text-sm font-bold text-[#5C3D1A] mb-2">Pilih varian</p>
                  <div className="grid grid-cols-2 gap-2">
                    {opsiVarian.map((v) => (
                      <button key={v.Id} onClick={() => { setPilihVarian(v.Id); setPilihJumlah(jumlahSaran(pilih, v.nama)); }} className={`text-left rounded-xl border px-3 py-2.5 transition ${pilihVarian === v.Id ? "border-[#1a0f07] bg-[#1a0f07] text-white" : "border-[#EADFCB] text-[#3D2810]"}`}>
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
                      const n = pilihAddon[a.Id];
                      const on = n !== undefined;
                      const ubah = (x: number) => setPilihAddon((p) => ({ ...p, [a.Id]: Math.min(MAKS_TAMBAHAN, Math.max(0, x)) }));
                      const lepas = () => setPilihAddon((p) => Object.fromEntries(Object.entries(p).filter(([id]) => Number(id) !== a.Id)));
                      return (
                        <div key={a.Id} className={`rounded-xl border transition ${on ? "border-[#C8973E] bg-[#FBF3E4]" : "border-[#EADFCB]"}`}>
                        <button onClick={() => (on ? lepas() : ubah(1))} aria-pressed={on} className="w-full flex items-center justify-between gap-3 px-3 py-2.5">
                          <span className="flex items-center gap-3">
                            <span className={`w-5 h-5 rounded-md border flex items-center justify-center text-xs ${on ? "bg-[#C8973E] border-[#C8973E] text-white" : "border-[#D9C7A6]"}`}>{on ? "✓" : ""}</span>
                            <span className="text-sm font-semibold text-[#3D2810]">{a.nama}</span>
                          </span>
                          <span className="text-xs text-[#8B7355]">{a.harga_tambahan > 0 ? `+${rp(a.harga_tambahan)}` : "Gratis"}</span>
                        </button>
                        {on && (
                          <div className="flex items-center justify-between gap-3 px-3 pb-3">
                            <div className="flex items-center rounded-full border border-[#E0CFAE] bg-white">
                              <button onClick={() => (n <= 1 ? lepas() : ubah(n - 1))} aria-label={`Kurangi ${a.nama}`} className="w-10 h-10 text-[#5C3D1A] text-lg">−</button>
                              <input type="text" inputMode="numeric" aria-label={`Jumlah ${a.nama}`} value={n || ""} onFocus={(e) => e.target.select()} onChange={(e) => ubah(Number(e.target.value.replace(/[^0-9]/g, "")) || 0)} onBlur={() => { if (!n) ubah(1); }} className="w-12 h-10 text-center font-bold text-[#3D2810] bg-transparent outline-none" />
                              <button onClick={() => ubah(n + 1)} aria-label={`Tambah ${a.nama}`} className="w-10 h-10 text-[#5C3D1A] text-lg">+</button>
                            </div>
                            <p className="text-right text-xs text-[#8B7355]">
                              {pilihJumlah > 1 && <span className="block">per paket, {pilihJumlah} paket = {n * pilihJumlah}</span>}
                              {a.harga_tambahan > 0 && <span className="block text-sm font-bold text-[#A67B2E]">+{rp(a.harga_tambahan * n * pilihJumlah)}</span>}
                            </p>
                          </div>
                        )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {(() => {
                const ekor = ekorPaket(pilih.nama_paket, pilih.deskripsi, varian.find((v) => v.Id === pilihVarian)?.nama);
                if (!rekomendasi || ekor === 0) return null;
                const jadi = totalEkor + ekor * pilihJumlah;
                return (
                  <p className={`text-xs font-semibold rounded-xl px-3 py-2 ${jadi === rekomendasi ? "bg-[#E6F1EA] text-[#1F6B40]" : "bg-[#FBF0DA] text-[#7A4A0A]"}`}>
                    {jadi === rekomendasi ? "✓ " : ""}Total jadi {jadi} ekor kambing · sunnah untuk anak {sebutanAnak}: {rekomendasi} ekor
                  </p>
                );
              })()}
              <input id="ccat" value={pilihCatatan} onChange={(e) => setPilihCatatan(e.target.value)} placeholder="Catatan paket (opsional)" aria-label="Catatan paket" className={inputCls} />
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

export default function AqiqahPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FDF6EC]" />}>
      <AqiqahForm />
    </Suspense>
  );
}
