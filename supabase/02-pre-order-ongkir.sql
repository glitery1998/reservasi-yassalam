-- Pre Order online: ongkir pesanan yang diantar, diisi admin di tablet POS saat Terima (19 Des 2026)
alter table "PreOrder" add column if not exists ongkir integer not null default 0;
alter table "PreOrder" drop constraint if exists preorder_ongkir_cek;
alter table "PreOrder" add constraint preorder_ongkir_cek check (ongkir >= 0 and ongkir <= 10000000);
