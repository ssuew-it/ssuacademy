import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { readDriveImage } from "@/lib/repo/drive-images";
import { findMaterialFile } from "@/lib/services/materials";
import { getSessionEmail } from "@/lib/session";

const text = (status: number, body: string) => new Response(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ owner: string; id: string }> }): Promise<Response> {
  const { owner, id } = await params;
  if (owner !== "quest" && owner !== "scenario" && owner !== "step") return text(404, "Nie znaleziono");
  const email = await getSessionEmail();

  let fileId: string | null;
  try {
    fileId = await findMaterialFile(getRepository(), email, owner, id);
  } catch (err) {
    if (err instanceof ForbiddenError) return text(403, "Brak dostępu");
    throw err;
  }
  if (!fileId) return text(404, "Nie znaleziono");

  try {
    const { type, body } = await readDriveImage(fileId);
    return new Response(body, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
  } catch (err) {
    // Najczęściej: folder nie jest udostępniony kontu aplikacji albo Drive API jest wyłączone.
    console.error(`[materiał] ${owner} ${id}:`, err instanceof Error ? err.message : err);
    return text(502, "Nie udało się pobrać zdjęcia");
  }
}
