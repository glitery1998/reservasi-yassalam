// Kirim pesanan + foto bukti transfer ke /api/pre-order. Memakai XMLHttpRequest karena fetch tidak memberi tahu kemajuan unggahan.

export type HasilKirim = { success?: boolean; error?: string; token?: string; kode?: string } | null;

/** persen: kemajuan unggahan 0–100; 100 berarti semua data sudah sampai dan server sedang menyimpan. Gagal koneksi / lewat 90 detik = reject. */
export function kirimPesanan(isi: FormData, saatUnggah: (persen: number) => void): Promise<HasilKirim> {
  return new Promise((selesai, gagal) => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/pre-order");
    x.timeout = 90_000;
    x.upload.onprogress = (e) => { if (e.lengthComputable) saatUnggah(Math.min(99, Math.round((e.loaded / e.total) * 100))); };
    x.upload.onload = () => saatUnggah(100);
    x.onload = () => {
      try { selesai(JSON.parse(x.responseText) as HasilKirim); } catch { selesai(null); }
    };
    x.onerror = x.ontimeout = x.onabort = () => gagal(new Error("koneksi"));
    x.send(isi);
  });
}
