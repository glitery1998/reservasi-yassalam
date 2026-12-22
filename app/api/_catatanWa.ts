// Catatan wajib di akhir setiap WhatsApp ke pelanggan (reservasi & Pre Order): nomor pengirim (Fonnte)
// hanya untuk notifikasi otomatis, balasan ke nomor ini tidak dibaca. Pelanggan diarahkan ke WA CS outlet
// sesuai keperluan (nomor dari pemilik, 22 Des 2026). Pesan ke admin/pemilik tidak memakai catatan ini.

export type KeperluanWa = "reservasi" | "po";

const WA_CS_OUTLET: Record<string, { nama: string; reservasi: string; po: string }> = {
  solo: { nama: "Solo", reservasi: "6281222666068", po: "62818597103" },
  jogja: { nama: "Yogyakarta", reservasi: "6281222666030", po: "6281222666050" },
};

export function catatanNotifikasi(outlet: string, keperluan: KeperluanWa) {
  const cs = WA_CS_OUTLET[outlet];
  const label = keperluan === "po" ? "Pre Order" : "Reservasi";
  return (
    `⚠️ *Nomor ini khusus untuk notifikasi otomatis dan tidak menerima balasan.* ` +
    `Mohon tidak membalas pesan ini, karena balasan Anda tidak akan terbaca.\n\n` +
    (cs
      ? `Untuk pertanyaan atau perubahan, silakan hubungi CS ${label} Yassalam ${cs.nama}:\nhttps://wa.me/${cs[keperluan]}`
      : `Untuk pertanyaan atau perubahan, silakan hubungi CS ${label} outlet Yassalam.`)
  );
}

/** Pesan ke pelanggan + garis pemisah + catatan notifikasi. */
export function denganCatatan(pesan: string, outlet: string, keperluan: KeperluanWa) {
  return `${pesan.trimEnd()}\n\n──────────────\n${catatanNotifikasi(outlet, keperluan)}`;
}
