import { jsPDF } from "jspdf";
import { batasPelunasan } from "../../pre-order/aturanBayar";
import { PENANDA_AQIQAH, binBinti, catatanAqiqah, ortuCetak, tanggalPanjang, teksAnakKe } from "../../aqiqah/sunnah";
import { LOGO_PNG, LOGO_RASIO } from "./_logo";
import { OUTLET_LABEL, formatRupiah } from "./_po";
import type { ItemPo, PesananPo } from "./_pesanan";

// PDF konfirmasi pesanan (Pre Order & Aqiqah) untuk pelanggan: status, jadwal, data anak, isi pesanan dan pembayaran.
// Digambar langsung di server setiap dibuka, jadi isinya selalu sama dengan halaman status. A4, satuan mm.

type Warna = [number, number, number];
const GELAP: Warna = [26, 15, 7], EMAS: Warna = [200, 151, 62], TINTA: Warna = [61, 40, 16], LEMBUT: Warna = [125, 103, 76], GARIS: Warna = [232, 220, 200];
const HIJAU: Warna = [31, 107, 64], KREM: Warna = [253, 246, 236], MERAH: Warna = [154, 47, 37];
const STATUS: Record<string, { teks: string; warna: Warna; dasar: Warna }> = {
  menunggu: { teks: "MENUNGGU KONFIRMASI", warna: [122, 74, 10], dasar: [251, 240, 218] },
  diterima: { teks: "DIKONFIRMASI", warna: HIJAU, dasar: [230, 241, 234] },
  ditolak: { teks: "TIDAK DAPAT DIPROSES", warna: MERAH, dasar: [250, 234, 231] },
  batal: { teks: "DIBATALKAN", warna: [85, 85, 85], dasar: [238, 238, 238] },
};
// Nomor CS Pre Order per outlet (sama dengan app/api/_catatanWa.ts)
const CS: Record<string, string> = { solo: "0818 597 103", jogja: "0812 2266 6050" };
// Alamat outlet (sama dengan beranda)
const ALAMAT: Record<string, string> = { solo: "Jl. Kapten Mulyadi No. 193, Pasar Kliwon, Surakarta", jogja: "Jl. Timoho No. 56, Muja Muju, Umbulharjo, DIY" };

/** Huruf bawaan PDF hanya mengenal huruf Latin: tanda khusus diganti padanannya, emoji & huruf lain dibuang */
const aman = (t: string) =>
  t.replace(/[‘’ʼ`]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/\u00a0/g, " ").normalize("NFC")
    .replace(/[^\n\x20-\x7e\xa1-\xff]/g, (c) => c.normalize("NFD").replace(/[^\x20-\x7e]/g, "")).trim();

const waktuWib = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 7 * 3600000).toISOString();
  return `${tanggalPanjang(d.slice(0, 10))}, ${d.slice(11, 16).replace(":", ".")} WIB`;
};

export const namaPdf = (po: Pick<PesananPo, "kode">) => `Konfirmasi-Pesanan-Yassalam-${po.kode.replace(/[^A-Za-z0-9-]/g, "")}.pdf`;

export function buatPdfPesanan(po: PesananPo, items: ItemPo[]): ArrayBuffer {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const M = 16, KANAN = 210 - M, LEBAR = KANAN - M, BAWAH = 272;
  let y = 0;
  const huruf = (ukuran: number, warna: Warna, tebal = false) => { pdf.setFont("helvetica", tebal ? "bold" : "normal"); pdf.setFontSize(ukuran); pdf.setTextColor(...warna); };
  const muat = (tinggi: number) => { if (y + tinggi > BAWAH) { pdf.addPage(); y = 20; } };
  const judul = (t: string) => { muat(16); huruf(8.5, EMAS, true); pdf.setCharSpace(0.4); pdf.text(t.toUpperCase(), M, y); pdf.setCharSpace(0); y += 2; pdf.setDrawColor(...GARIS); pdf.setLineWidth(0.3); pdf.line(M, y, KANAN, y); y += 5.5; };
  /** Label di kiri, isi di kanannya (turun baris sendiri bila panjang) */
  const baris = (label: string, isi: string, tebal = false) => {
    huruf(9.5, TINTA, tebal);
    const t = pdf.splitTextToSize(aman(isi), LEBAR - 44) as string[];
    muat(t.length * 4.6 + 1.4);
    pdf.text(t, M + 44, y);
    huruf(9.5, LEMBUT); pdf.text(label, M, y);
    y += t.length * 4.6 + 1.4;
  };

  const aqiqah = po.jenis === "aqiqah" || catatanAqiqah(po.catatan);
  const antar = po.cara === "antar";
  const ongkir = antar ? po.ongkir ?? 0 : 0;
  const totalAkhir = po.total + ongkir;
  const sisa = Math.max(0, totalAkhir - po.dp_amount);
  const st = STATUS[po.status] ?? STATUS.menunggu;
  const [barisAwal, ...barisLain] = (po.catatan ?? "").split("\n");
  const ringkasanAnak = catatanAqiqah(po.catatan) ? barisAwal.slice(PENANDA_AQIQAH.length).trim() : "";
  const catatan = ringkasanAnak ? barisLain.join("\n").trim() : (po.catatan ?? "").trim();

  // Kepala
  pdf.setFillColor(...GELAP); pdf.rect(0, 0, 210, 36, "F");
  pdf.setFillColor(...EMAS); pdf.rect(0, 36, 210, 1, "F");
  pdf.addImage(LOGO_PNG, "PNG", M, 5, 26 / LOGO_RASIO, 26);
  huruf(15, [233, 199, 126], true); pdf.text(`Konfirmasi ${aqiqah ? "Pesanan Aqiqah" : "Pre Order"}`, M + 25, 12.5);
  huruf(9.5, [225, 215, 200]); pdf.text(`Yassalam Arabian Resto & Catering - ${OUTLET_LABEL[po.outlet] ?? po.outlet}`, M + 25, 18.5);
  huruf(9, [225, 215, 200]); pdf.text(ALAMAT[po.outlet] ?? "", M + 25, 24.5);
  huruf(9, [233, 199, 126], true); pdf.text(`WhatsApp CS: ${CS[po.outlet] ?? "-"}`, M + 25, 30);
  huruf(8.5, [225, 215, 200]); pdf.text("No. pesanan", KANAN, 14, { align: "right" });
  huruf(15, [255, 255, 255], true); pdf.text(aman(po.kode), KANAN, 21, { align: "right" });

  // Status
  y = 45;
  pdf.setFillColor(...st.dasar); pdf.roundedRect(M, y, LEBAR, 19, 2.5, 2.5, "F");
  huruf(8, st.warna); pdf.text("Status pesanan", M + 5, y + 6.5);
  huruf(13, st.warna, true); pdf.text(st.teks, M + 5, y + 13.5);
  if (po.status === "diterima") {
    huruf(8, st.warna); pdf.text("Pembayaran", KANAN - 5, y + 6.5, { align: "right" });
    huruf(13, st.warna, true); pdf.text(sisa > 0 ? "DP DITERIMA" : "LUNAS", KANAN - 5, y + 13.5, { align: "right" });
  }
  y += 28;

  judul("Pemesan & jadwal");
  baris("Nama pemesan", po.nama, true);
  baris(antar ? "Diantar" : "Diambil di outlet", `${tanggalPanjang(po.tanggal)}, pukul ${po.jam.slice(0, 5).replace(":", ".")} WIB`, true);
  if (antar && po.alamat) baris("Alamat", po.alamat);
  baris("Dipesan", waktuWib(po.created_at));
  if (po.status === "diterima" && po.diproses_at) baris("Dikonfirmasi", waktuWib(po.diproses_at));
  if (po.status === "ditolak" && po.alasan_tolak) baris("Alasan", po.alasan_tolak);
  y += 4;

  const a = po.aqiqah;
  if (aqiqah && (a?.namaAnak || ringkasanAnak)) {
    judul("Data aqiqah");
    if (a?.namaAnak) {
      baris("Nama anak", `${a.namaAnak} ${binBinti(a.jenisKelamin)} ${a.namaAyah}`, true);
      baris("Jenis kelamin", `${a.jenisKelamin === "L" ? "Laki-laki" : "Perempuan"}${a.anakKe ? ` (${teksAnakKe(a.jenisKelamin, a.anakKe)})` : ""}`);
      baris("Lahir", `${tanggalPanjang(a.tanggalLahir)}, pukul ${a.jamLahir.replace(":", ".")}${a.setelah_maghrib ? " (setelah Maghrib)" : ""}`);
      if (a.hari_ketujuh) baris("Hari ke-7", tanggalPanjang(a.hari_ketujuh));
      baris("Ayah & ibu", `${a.namaAyah} & ${a.namaIbu}`);
      baris("Nama yang dicetak", ortuCetak(a));
    } else baris("Data anak", ringkasanAnak);
    y += 4;
  }

  judul("Isi pesanan");
  for (const it of items) {
    const rinci = [it.varian_nama, ...(it.addon_nama ?? []).map((x) => `+ ${x}`), it.catatan && `Catatan: ${it.catatan}`].filter(Boolean).map((x) => aman(String(x)));
    huruf(10, TINTA, true);
    const nama = pdf.splitTextToSize(aman(`${it.jumlah} x ${it.nama}`), LEBAR - 42) as string[];
    huruf(9, LEMBUT);
    const ket = rinci.flatMap((r) => pdf.splitTextToSize(r, LEBAR - 46) as string[]);
    muat(nama.length * 4.8 + ket.length * 4.3 + 4);
    huruf(10, TINTA, true); pdf.text(nama, M, y); pdf.text(formatRupiah(it.subtotal), KANAN, y, { align: "right" });
    y += nama.length * 4.8;
    if (ket.length > 0) { huruf(9, LEMBUT); pdf.text(ket, M + 4, y); y += ket.length * 4.3; }
    y += 2.5;
  }
  if (catatan) baris("Catatan pemesan", catatan);
  y += 3;

  muat(52);
  judul("Pembayaran");
  const uang = (label: string, n: number, warna: Warna = TINTA, tebal = false) => { huruf(tebal ? 10.5 : 9.5, warna, tebal); pdf.text(label, M, y); pdf.text(formatRupiah(n), KANAN, y, { align: "right" }); y += 6; };
  uang("Subtotal", po.subtotal);
  if (po.pajak > 0) uang("Pajak", po.pajak);
  if (antar && po.status === "diterima") { if (ongkir > 0) uang("Ongkos kirim", ongkir); else { huruf(9.5, TINTA); pdf.text("Ongkos kirim", M, y); pdf.text("Gratis", KANAN, y, { align: "right" }); y += 6; } }
  uang("Total", totalAkhir, TINTA, true);
  uang(`${po.status === "diterima" ? "Sudah dibayar" : "Ditransfer"} (a.n. ${aman(po.nama_pengirim)})`, po.dp_amount, HIJAU, true);
  pdf.setFillColor(...KREM); pdf.roundedRect(M, y - 1.5, LEBAR, 12, 2, 2, "F");
  huruf(11, TINTA, true);
  pdf.text(sisa <= 0 ? "Sisa pembayaran" : aqiqah ? `Sisa dibayar saat ${antar ? "diantar" : "diambil"}` : `Pelunasan paling lambat ${batasPelunasan(po.tanggal)}`, M + 4, y + 6);
  pdf.text(sisa > 0 ? formatRupiah(sisa) : "LUNAS", KANAN - 4, y + 6, { align: "right" });

  const n = pdf.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    pdf.setPage(i);
    pdf.setDrawColor(...GARIS); pdf.setLineWidth(0.3); pdf.line(M, 279, KANAN, 279);
    huruf(8.5, LEMBUT);
    pdf.text(`Pertanyaan atau perubahan: WhatsApp CS Yassalam ${OUTLET_LABEL[po.outlet] ?? ""} ${CS[po.outlet] ?? ""}`, M, 284.5);
    pdf.text(n > 1 ? `Halaman ${i} dari ${n}` : "Jazakumullah khairan", KANAN, 284.5, { align: "right" });
  }
  pdf.setProperties({ title: `Konfirmasi ${po.kode}`, author: "Yassalam Arabian Resto & Catering" });
  return pdf.output("arraybuffer");
}
