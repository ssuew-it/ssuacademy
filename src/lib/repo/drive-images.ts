import { createDriveClient } from "./sheets-client.ts";

// Bez SVG: może zawierać skrypt.
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** Odpowiedź funkcji na Vercel może mieć najwyżej 4,5 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export async function readDriveImage(fileId: string): Promise<{ type: string; body: ArrayBuffer }> {
  const drive = createDriveClient();
  const { data } = await drive.files.get({ fileId, fields: "mimeType,size", supportsAllDrives: true });
  if (!IMAGE_TYPES.includes(data.mimeType ?? "")) throw new Error(`plik nie jest zdjęciem JPG, PNG, WebP ani GIF (${data.mimeType})`);
  if (Number(data.size) > MAX_IMAGE_BYTES) throw new Error(`zdjęcie jest większe niż 4 MB (${data.size} B)`);
  const file = await drive.files.get({ fileId, alt: "media", supportsAllDrives: true }, { responseType: "arraybuffer" });
  return { type: data.mimeType!, body: file.data as unknown as ArrayBuffer };
}
