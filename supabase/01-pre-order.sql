-- Pre Order online (website) — dijalankan di Supabase WEBSITE RESERVASI (dctnmdntqkncmvysgozd), SQL Editor.
-- Pesanan dari halaman /pre-order disimpan di sini. Tablet POS mengambilnya lewat /api/pos/pre-order,
-- lalu kasir menerima (jadi PO di POS) atau menolaknya.
-- Aman dijalankan ulang.

create table if not exists "PreOrder" (
  "Id" bigint generated always as identity primary key,
  kode text generated always as ('W-' || lpad("Id"::text, 4, '0')) stored,
  token uuid not null default gen_random_uuid() unique,
  outlet text not null check (outlet in ('solo', 'jogja')),
  nama text not null,
  no_whatsapp text not null,
  tanggal date not null,
  jam time not null,
  cara text not null check (cara in ('ambil', 'antar')),
  alamat text,
  catatan text,
  subtotal integer not null check (subtotal > 0),
  pajak integer not null check (pajak >= 0),
  total integer not null check (total > 0),
  dp_amount integer not null check (dp_amount > 0),
  nama_pengirim text not null,
  bukti_transfer text not null,
  status text not null default 'menunggu' check (status in ('menunggu', 'diterima', 'ditolak', 'batal')),
  alasan_tolak text,
  pos_order_id text,
  pos_order_ref text,
  diproses_oleh text,
  diproses_at timestamptz,
  created_at timestamptz not null default now(),
  -- DP minimal 50% dari total, tidak boleh lebih dari total
  constraint preorder_dp_min check (dp_amount * 2 >= total and dp_amount <= total)
);

create table if not exists "PreOrderItem" (
  "Id" bigint generated always as identity primary key,
  preorder_id bigint not null references "PreOrder"("Id") on delete cascade,
  menu_id bigint not null,
  varian_id bigint,
  addon_ids bigint[] not null default '{}',
  nama text not null,
  varian_nama text,
  addon_nama text[] not null default '{}',
  pos_menu_id text,
  pos_varian_id text,
  pos_addon_ids text[] not null default '{}',
  jumlah integer not null check (jumlah between 1 and 500),
  harga_satuan integer not null check (harga_satuan >= 0),
  subtotal integer not null check (subtotal >= 0),
  catatan text
);

create index if not exists preorder_outlet_status_idx on "PreOrder" (outlet, status, tanggal);
create index if not exists preorderitem_preorder_idx on "PreOrderItem" (preorder_id);

-- Hanya server (service role) yang membaca & menulis: data pelanggan dan bukti transfer tidak boleh terbaca publik.
alter table "PreOrder" enable row level security;
alter table "PreOrderItem" enable row level security;
revoke all on "PreOrder" from anon, authenticated;
revoke all on "PreOrderItem" from anon, authenticated;

-- Pengaturan Pre Order (bisa diubah nanti)
insert into "AppSettings" (key, value)
select v.key, v.value
from (values ('po_min_hari', '1'), ('po_max_hari', '30')) as v(key, value)
where not exists (select 1 from "AppSettings" a where a.key = v.key);
