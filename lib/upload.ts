"use client";

import { photoUploads } from "@/app/actions";

/** Zmenší fotky v prohlížeči a nahraje je přes presigned URL do Object Storage; vrací klíče. */
export async function uploadPhotos(files: File[]) {
  const uploads = await photoUploads(files.length);
  return Promise.all(
    uploads.map(async ({ key, url }, i) => {
      const body = await shrinkImage(files[i]);
      const res = await fetch(url, { method: "PUT", body, headers: { "Content-Type": "image/jpeg" } });
      if (!res.ok) throw new Error("Nahrání fotky se nepovedlo");
      return key;
    }),
  );
}

/** Vybrané soubory z <input type="file" name=…>. */
export const filesFrom = (form: FormData, name: string) =>
  form.getAll(name).filter((f): f is File => f instanceof File && f.size > 0);

/** Zmenší fotku na nejvýš 1600 px (JPEG), ať se rychle nahraje i z mobilu. */
async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.82));
}
