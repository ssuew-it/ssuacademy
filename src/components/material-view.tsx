"use client";

import { useState } from "react";
import type { Material } from "@/lib/domain/materials";

/** Zdjęcie, film albo link przy zadaniu. Film łączy się z YouTube dopiero po kliknięciu. */
export function MaterialView({ material: m }: { material: Material }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  if (m.kind === "link")
    return (
      <a href={m.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center break-all font-semibold underline underline-offset-4">
        {m.label || "Otwórz materiał"}
      </a>
    );

  if (m.kind === "image") {
    if (failed)
      return (
        <p role="status" className="rounded-2xl border-2 border-line px-4 py-3 text-sm">
          Zdjęcie się nie wczytało. Odśwież stronę, a jeśli to nie pomoże, daj znać Członkowi Zarządu od swojej Komisji.
          {m.alt && <span className="mt-1 block text-muted">Na zdjęciu: {m.alt}</span>}
        </p>
      );
    return (
      <a href={m.src} target="_blank" rel="noreferrer" aria-label={`Powiększ zdjęcie${m.alt ? `: ${m.alt}` : ""}`} className="block">
        {/* Zdjęcie idzie przez trasę z uprawnieniami, więc optymalizator obrazów by go nie pobrał. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.src} alt={m.alt} onError={() => setFailed(true)} className="max-h-[70vh] w-full rounded-2xl border-2 border-line bg-surface object-contain" />
        <span className="mt-1 block text-sm text-muted">Stuknij, żeby powiększyć.</span>
      </a>
    );
  }

  const title = m.title || "Film do zadania";
  const shape = m.vertical ? "mx-auto aspect-[9/16] w-full max-w-64" : "aspect-video w-full";
  if (playing)
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${m.id}?autoplay=1&rel=0`}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className={`${shape} rounded-2xl border-2 border-line bg-black`}
      />
    );
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className={`${shape} flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-brand/25 bg-brand-soft p-4 text-center text-brand`}
    >
      <svg viewBox="0 0 48 48" aria-hidden className="h-14 w-14">
        <circle cx="24" cy="24" r="24" fill="currentColor" />
        <path d="M19 15l15 9-15 9z" fill="#fff" />
      </svg>
      <span className="font-extrabold">{title}</span>
      <span className="text-xs font-semibold">Włącz film (odtwarza YouTube)</span>
    </button>
  );
}
