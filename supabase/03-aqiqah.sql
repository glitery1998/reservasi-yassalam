-- Pesanan Aqiqah online (halaman /aqiqah) — dijalankan di Supabase WEBSITE RESERVASI (dctnmdntqkncmvysgozd), SQL Editor.
-- Pesanan Aqiqah disimpan di tabel PreOrder yang sama (masuk ke tablet POS menu PO Online), ditandai jenis = 'aqiqah'
-- dan data anaknya disimpan di kolom aqiqah. Ringkasan data anak juga ditulis di awal kolom catatan ("[AQIQAH] ..."),
-- jadi tablet POS sudah bisa membacanya tanpa pembaruan aplikasi.
-- Sebelum SQL ini dijalankan pun website tetap bisa menerima pesanan Aqiqah (data anak hanya tersimpan di catatan).
-- Aman dijalankan ulang.

alter table "PreOrder" add column if not exists jenis text not null default 'po';
alter table "PreOrder" add column if not exists aqiqah jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'preorder_jenis_check') then
    alter table "PreOrder" add constraint preorder_jenis_check check (jenis in ('po', 'aqiqah'));
  end if;
end $$;

-- Pesanan Aqiqah yang masuk sebelum SQL ini dijalankan
update "PreOrder" set jenis = 'aqiqah' where jenis = 'po' and catatan like '[AQIQAH]%';

-- Batas tanggal pesan Aqiqah (hari dari hari ini). SOP: paling lambat H-3 → aqiqah_min_hari = 3.
-- aqiqah_max_hari kosong = ikut po_max_hari.
insert into "AppSettings" (key, value)
select v.key, v.value
from (values ('aqiqah_min_hari', '3'), ('aqiqah_max_hari', '')) as v(key, value)
where not exists (select 1 from "AppSettings" a where a.key = v.key);
update "AppSettings" set value = '3' where key = 'aqiqah_min_hari' and coalesce(value, '') = '';
