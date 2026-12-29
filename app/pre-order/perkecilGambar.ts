// Dipakai halaman Pre Order dan Aqiqah sebelum mengunggah bukti transfer.

/** Perkecil foto bukti transfer supaya di bawah 4 MB dan cepat terkirim lewat sinyal HP. */
export async function perkecilGambar(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 900 * 1024) return file;
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new window.Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    URL.revokeObjectURL(url);
    const skala = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * skala);
    c.height = Math.round(img.height * skala);
    c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.82));
    return blob ? new File([blob], "bukti.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}
