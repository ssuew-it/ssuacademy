import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Mascot } from "@/components/mascot";
import { ReviewForm } from "@/components/review-form";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { UserError } from "@/lib/services/participant";
import { getSubmissionForReview, type ReviewSubmission } from "@/lib/services/review";

export default function ReviewSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan szuka zgłoszenia…" animated={false} />}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let submission: ReviewSubmission | null = null;
  let message: string | null = null;
  try {
    submission = await getSubmissionForReview(getRepository(), email, decodeURIComponent(id));
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    if (err instanceof UserError) message = err.message;
    else throw err;
  }

  if (!submission) {
    return (
      <div className="flex flex-col items-center gap-4 pt-10 text-center">
        <Mascot pose="mysli" size={160} />
        <p>{message ?? "Nie znaleziono zgłoszenia."}</p>
        <Link href="/review" className="font-semibold underline underline-offset-4">
          Wróć do kolejki
        </Link>
      </div>
    );
  }
  // key: osobny stan formularza dla każdego zgłoszenia, żeby oceny nie przeciekły do następnego.
  return <ReviewForm key={submission.id} submission={submission} />;
}
