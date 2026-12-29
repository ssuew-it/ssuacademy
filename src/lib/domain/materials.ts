// Zdjęcie albo film przy zadaniu. W arkuszu jest jeden link i opis dla osób,
// które nie widzą obrazu. Adres pliku z Dysku nie trafia do przeglądarki.

export type Material =
  | { kind: "image"; src: string; alt: string }
  | { kind: "video"; id: string; vertical: boolean; title: string }
  | { kind: "link"; href: string; label: string };

/** Stan miejsca na materiał, dla strony sprawdzania treści. */
export type MaterialSlot =
  | { state: "empty" }
  | { state: "invalid"; raw: string }
  | { state: "ok"; material: Material; needsDescription: boolean };

function httpsUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function driveFileId(raw: string | undefined): string | null {
  const url = httpsUrl((raw ?? "").trim());
  if (url?.hostname !== "drive.google.com") return null;
  const id = url.pathname.match(/\/file\/d\/([\w-]{10,})/)?.[1] ?? url.searchParams.get("id");
  return id && /^[\w-]{10,}$/.test(id) ? id : null;
}

function youtube(url: URL): { id: string; vertical: boolean } | null {
  const host = url.hostname.replace(/^(www|m)\./, "");
  const shorts = url.pathname.match(/^\/shorts\/([^/]+)/)?.[1];
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = url.pathname.slice(1);
  else if (host === "youtube.com") id = shorts ?? url.searchParams.get("v");
  return id && /^[\w-]{11}$/.test(id) ? { id, vertical: !!shorts } : null;
}

/** `imageSrc`: adres, pod którym aplikacja poda zdjęcie z Dysku po sprawdzeniu uprawnień. */
export function toMaterial(raw: string | undefined, description: string | undefined, imageSrc: string): Material | null {
  const value = (raw ?? "").trim();
  const text = (description ?? "").trim();
  // Plik z katalogu public aplikacji (dane demo).
  if (/^\/[^/\\]/.test(value)) return { kind: "image", src: value, alt: text };
  const url = httpsUrl(value);
  if (!url) return null;
  if (driveFileId(value)) return { kind: "image", src: imageSrc, alt: text };
  const film = youtube(url);
  if (film) return { kind: "video", ...film, title: text };
  return { kind: "link", href: url.href, label: text };
}

export function materialSlot(raw: string | undefined, description: string | undefined, imageSrc: string): MaterialSlot {
  if (!(raw ?? "").trim()) return { state: "empty" };
  const material = toMaterial(raw, description, imageSrc);
  return material ? { state: "ok", material, needsDescription: !(description ?? "").trim() } : { state: "invalid", raw: raw! };
}

export type MaterialOwner = "quest" | "scenario" | "step";

export const materialSrc = (owner: MaterialOwner, id: string) => `/api/material/${owner}/${encodeURIComponent(id)}`;
