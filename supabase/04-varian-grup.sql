-- Grup pilihan wajib tambahan per menu — dijalankan di Supabase WEBSITE RESERVASI (dctnmdntqkncmvysgozd), SQL Editor.
-- Contoh: paket Aqiqah punya 2 pilihan wajib di POS, ukuran (50/60/70 Pax, berharga) dan "Variant Nasi Aqiqah".
-- Varian utama tetap grup = null; pilihan wajib lainnya disimpan dengan nama grupnya, dan pelanggan wajib memilih satu per grup.
-- Setelah dijalankan, tekan Sinkron Website di dashboard backoffice. Aman dijalankan ulang.

alter table "MenuVarian" add column if not exists grup text;
