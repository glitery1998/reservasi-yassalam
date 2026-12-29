// Tombol WhatsApp mengambang di kanan bawah ("Butuh bantuan?" + logo WA): dipakai halaman reservasi & Aqiqah.
// posisi: kelas jarak dari bawah, mis. "bottom-24 sm:bottom-6" bila halaman punya bilah tombol di bawah (HP).
export default function FloatingWA({ nomor, pesan, posisi = "bottom-6" }: { nomor: string; pesan: string; posisi?: string }) {
  return (
    <a href={`https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`}
      target="_blank" rel="noopener noreferrer" aria-label="Chat WhatsApp: butuh bantuan?"
      className={`fixed ${posisi} right-6 z-50 flex items-center gap-2.5 group`}
    >
      <span className="bg-white text-[#5C3D1A] text-sm font-semibold px-4 py-2.5 rounded-full shadow-lg shadow-black/10 whitespace-nowrap hidden sm:block group-hover:bg-[#FDF6EC] transition-all">
        Butuh bantuan?
      </span>
      <span className="w-14 h-14 shrink-0 bg-[#25D366] hover:bg-[#1DA851] rounded-full flex items-center justify-center shadow-xl shadow-black/20 transition-all active:scale-95">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="white" aria-hidden>
          <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.23 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.188 8.188 0 0 1-1.25-4.37c0-4.53 3.7-8.24 8.23-8.24zm-3.13 4.5c-.16 0-.42.06-.65.31-.22.25-.85.83-.85 2.02 0 1.19.87 2.34 1 2.5.13.16 1.66 2.65 4.1 3.6 2.03.8 2.44.64 2.88.6.44-.04 1.42-.58 1.62-1.14.2-.56.2-1.03.14-1.14-.06-.11-.23-.17-.48-.3-.25-.13-1.48-.73-1.71-.81-.23-.08-.4-.12-.56.12-.16.24-.64.81-.79.98-.14.16-.29.18-.54.06-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.14-.24-.02-.38.11-.5.11-.11.25-.29.37-.44.12-.14.16-.24.24-.4.08-.16.04-.31-.02-.44-.06-.13-.55-1.36-.77-1.85-.2-.48-.4-.42-.56-.42h-.5z"/>
        </svg>
      </span>
    </a>
  );
}
