import { tambahHari, tanggalPanjang } from "../aqiqah/sunnah";

// Aturan pembayaran Pre Order (keputusan pemilik 31 Des 2026), dipakai form, server, halaman status, WhatsApp, dan PDF.
// H-2 atau lebih: boleh DP minimal 50%, pelunasan wajib paling lambat H-1. Pesan untuk besok (H-1): wajib langsung lunas.
// Aqiqah tidak memakai aturan ini.
export const wajibLunas = (tanggal: string, hariIni: string) => !!tanggal && tanggal <= tambahHari(hariIni, 1);
export const batasPelunasan = (tanggal: string) => tanggalPanjang(tambahHari(tanggal, -1));
