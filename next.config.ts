import type { NextConfig } from "next";

// Gambar statis (halaman buku menu, maskot panduan, logo): disimpan peramban 1 hari, lalu tetap dipakai
// sambil diperiksa ulang di belakang layar (sampai 30 hari). Bila halaman menu diganti dengan nama berkas
// yang sama, pengunjung lama melihat versi baru paling lambat 1 hari kemudian.
const SIMPAN_GAMBAR_STATIS = "public, max-age=86400, stale-while-revalidate=2592000";

const nextConfig: NextConfig = {
  images: {
    // Foto meja & menu di Storage selalu punya nama baru tiap diunggah (cap waktu + kode acak), jadi hasil
    // perkecilan aman disimpan 31 hari: foto tidak diproses ulang tiap 4 jam (lebih cepat & hemat Vercel)
    minimumCacheTTL: 2678400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "dctnmdntqkncmvysgozd.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "dutickjjoxzhbkgadnsd.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  // Form Aqiqah pindah dari /aqiqah?outlet=… ke /aqiqah/pesan?outlet=… (/aqiqah kini halaman depan Aqiqah).
  // Link lama (mis. yang sudah dibagikan) tetap membuka form; parameter outlet ikut terbawa.
  async redirects() {
    return [{ source: "/aqiqah", has: [{ type: "query", key: "outlet" }], destination: "/aqiqah/pesan", permanent: false }];
  },
  async headers() {
    return [
      { source: "/menu/:berkas*", headers: [{ key: "Cache-Control", value: SIMPAN_GAMBAR_STATIS }] },
      { source: "/katalog-aqiqah/:berkas*", headers: [{ key: "Cache-Control", value: SIMPAN_GAMBAR_STATIS }] },
      ...["/guide_point_v2.webp", "/guide_celebrate.webp", "/logo-500.webp"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: SIMPAN_GAMBAR_STATIS }],
      })),
    ];
  },
};

export default nextConfig;
