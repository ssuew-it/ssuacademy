import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LessonPlayer } from "@/components/lesson-player";
import { LoadingState } from "@/components/loading-state";
import { Mascot } from "@/components/mascot";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { UserError } from "@/lib/services/participant";
import { getLesson, type LessonView } from "@/lib/services/learn";

export default function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan szuka lekcji…" />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { id } = await params;
  const { preview } = await searchParams;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let view: LessonView;
  try {
    view = await getLesson(getRepository(), email, decodeURIComponent(id), { preview: preview === "1" });
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/learn");
    if (err instanceof UserError) return <Blocked text={err.message} />;
    throw err;
  }
  return <LessonPlayer lesson={view.lesson} moduleId={view.moduleId} repeat={view.repeat} preview={view.preview} />;
}

function Blocked({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-4 pt-10 text-center">
      <Mascot pose="mysli" size={160} animated />
      <p>{text}</p>
      <Link href="/learn" className="font-semibold underline underline-offset-4">
        Wróć do modułów
      </Link>
    </div>
  );
}
