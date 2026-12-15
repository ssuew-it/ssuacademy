"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/app/actions";

/** Logo w pasku górnym. Dotknięcie otwiera małe menu konta: strona główna i wylogowanie. */
export function AccountMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu konta"
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-xl"
      >
        <Image src="/brand/logo-icon.png" alt="" width={36} height={36} className="rounded-[0.6rem]" />
      </button>
      {open && (
        <div role="menu" className="card absolute left-0 top-12 z-30 flex w-56 flex-col gap-1.5 p-2 shadow-lg">
          <Link href="/" role="menuitem" className="btn-quiet w-full justify-start" onClick={() => setOpen(false)}>
            Strona główna
          </Link>
          <form action={signOutAction}>
            <button type="submit" role="menuitem" className="btn-quiet w-full justify-start">
              Wyloguj się
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
