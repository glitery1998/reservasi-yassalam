// Jam operasional outlet per kelompok hari, diatur di Admin → Pengaturan → Jam Operasional Outlet (tabel AppSettings).
//   Senin–Kamis  : jam_buka_<outlet> / jam_tutup_<outlet> (kunci lama, tetap dipakai)
//   Jumat–Minggu : jam_buka_akhir_pekan_<outlet> / jam_tutup_akhir_pekan_<outlet>; bila belum diisi sama dengan Senin–Kamis
// Dipakai tampilan Jam Operasional di beranda, pilihan jam reservasi, dan jam ambil Pre Order (browser & API).

export type Jam = { buka: string; tutup: string };
export type JadwalOutlet = { seninKamis: Jam; jumatMinggu: Jam };

export const JADWAL_AWAL: JadwalOutlet = {
  seninKamis: { buka: "09:00", tutup: "21:00" },
  jumatMinggu: { buka: "09:00", tutup: "22:00" },
};

export const LABEL_HARI = { seninKamis: "Senin – Kamis", jumatMinggu: "Jum'at – Minggu" } as const;

export const kunciJam = (outlet: string) => [
  `jam_buka_${outlet}`,
  `jam_tutup_${outlet}`,
  `jam_buka_akhir_pekan_${outlet}`,
  `jam_tutup_akhir_pekan_${outlet}`,
];

export function jadwalDari(map: Record<string, string | undefined>, outlet: string): JadwalOutlet {
  const seninKamis = {
    buka: map[`jam_buka_${outlet}`] || JADWAL_AWAL.seninKamis.buka,
    tutup: map[`jam_tutup_${outlet}`] || JADWAL_AWAL.seninKamis.tutup,
  };
  return {
    seninKamis,
    jumatMinggu: {
      buka: map[`jam_buka_akhir_pekan_${outlet}`] || seninKamis.buka,
      tutup: map[`jam_tutup_akhir_pekan_${outlet}`] || seninKamis.tutup,
    },
  };
}

/** Jumat, Sabtu, Minggu. tanggal "YYYY-MM-DD" (hari dihitung dari tanggalnya saja, tidak terpengaruh zona waktu) */
export function akhirPekan(tanggal: string) {
  const hari = new Date(`${tanggal}T00:00:00Z`).getUTCDay();
  return hari === 5 || hari === 6 || hari === 0;
}

export const kelompokHari = (tanggal: string) => (tanggal && akhirPekan(tanggal) ? "jumatMinggu" : "seninKamis");

export const jamPadaTanggal = (jadwal: JadwalOutlet, tanggal: string): Jam => jadwal[kelompokHari(tanggal)];

/** "09:00" → "09.00" untuk tampilan */
export const jamTitik = (jam: string) => jam.slice(0, 5).replace(":", ".");
