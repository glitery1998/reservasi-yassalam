import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://dctnmdntqkncmvysgozd.supabase.co";
const supabaseKey = "sb_publishable_ykMOpF6wTJ6-tTXPIsBUMg_WgPSnX8a";

// Dipakai halaman admin (login).
export const supabase = createClient(supabaseUrl, supabaseKey);

// Halaman pelanggan (beranda, Pre Order, Aqiqah, cek ketersediaan) membaca data tanpa sesi login. Klien `supabase` di atas
// ikut mengirim token login admin yang tersimpan di browser; bila token itu sudah ditolak server (logout dari perangkat lain,
// ganti password, jam komputer salah), semua permintaan gagal 401 dan halaman pelanggan tampil "gagal dimuat".
// Klien ini tidak pernah membaca maupun menyimpan sesi, jadi selalu sama dengan pelanggan biasa.
export const supabasePublik = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "sb-publik" },
});