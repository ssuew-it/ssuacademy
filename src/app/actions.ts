"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import {
  UserError,
  acceptConsent,
  submitQuest,
  type SubmitInput,
} from "@/lib/services/participant";
import { markBadgesSeen } from "@/lib/services/badges";
import { completeLesson, setupModuleTabs, type CompleteInput, type CompleteResult } from "@/lib/services/learn";
import { saveDeclarations, type DeclarationsInput } from "@/lib/services/development";
import { saveContentNote, type ContentNoteInput } from "@/lib/services/content-review";
import { addMember, removeMember, setReviewHelper, type AddMemberInput, type MemberRef } from "@/lib/services/members";
import { createRelayMailer } from "@/lib/services/reminders";
import { saveDeadline, saveTrialDates, sendTestMail, type DeadlineInput, type TrialDatesInput } from "@/lib/services/settings";
import { submitSurvey, type SurveyInput } from "@/lib/services/pilot";
import { saveRatings, type RatingsInput } from "@/lib/services/review";
import type { Pose } from "@/lib/domain/gamification";

export async function acceptConsentAction(): Promise<void> {
  await acceptConsent(getRepository(), await getSessionEmail());
  revalidatePath("/");
}

export type RatingsActionResult =
  | { ok: true; next: string | null }
  | { ok: false; error: string };

// Jak wyżej: autoryzacja (reviewer swojej Komisji) siedzi w serwisie.
export async function saveRatingsAction(input: RatingsInput): Promise<RatingsActionResult> {
  try {
    const res = await saveRatings(getRepository(), await getSessionEmail(), input);
    return { ok: true, next: res.nextSubmissionId };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    if (err instanceof ForbiddenError) return { ok: false, error: "Brak dostępu do tej akcji." };
    console.error("[saveRatingsAction]", err);
    return { ok: false, error: "Coś poszło nie tak po naszej stronie. Spróbuj za chwilę." };
  }
}

export type DeclarationsActionResult =
  | { ok: true; pointsEarned: number }
  | { ok: false; error: string };

export async function saveDeclarationsAction(input: DeclarationsInput): Promise<DeclarationsActionResult> {
  try {
    const res = await saveDeclarations(getRepository(), await getSessionEmail(), input);
    return { ok: true, pointsEarned: res.pointsEarned };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    if (err instanceof ForbiddenError) return { ok: false, error: "Brak dostępu do tej akcji." };
    console.error("[saveDeclarationsAction]", err);
    return { ok: false, error: "Coś poszło nie tak po naszej stronie. Spróbuj za chwilę." };
  }
}

export type ContentNoteActionResult = { ok: true } | { ok: false; error: string };

export async function saveContentNoteAction(input: ContentNoteInput): Promise<ContentNoteActionResult> {
  try {
    await saveContentNote(getRepository(), await getSessionEmail(), input);
    return { ok: true };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    if (err instanceof ForbiddenError) return { ok: false, error: "Brak dostępu do tej akcji." };
    console.error("[saveContentNoteAction]", err);
    return { ok: false, error: "Coś poszło nie tak po naszej stronie. Spróbuj za chwilę." };
  }
}

export type SurveyActionResult = { ok: true; pointsEarned: number } | { ok: false; error: string };

export async function submitSurveyAction(input: SurveyInput, committee?: string): Promise<SurveyActionResult> {
  try {
    const res = await submitSurvey(getRepository(), await getSessionEmail(), input, new Date(), committee);
    return { ok: true, pointsEarned: res.pointsEarned };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    if (err instanceof ForbiddenError) return { ok: false, error: "Brak dostępu do tej akcji." };
    console.error("[submitSurveyAction]", err);
    return { ok: false, error: "Coś poszło nie tak po naszej stronie. Spróbuj za chwilę." };
  }
}

export type SubmitActionResult =
  | {
      ok: true;
      pointsEarned: number;
      guide: { pose: Pose; text: string };
      streakDays: number;
      submitted: number;
      total: number;
    }
  | { ok: false; error: string };

// Server Action jest publicznym endpointem, więc cała autoryzacja siedzi w
// serwisie (authorize), a nie w UI. Tu tylko tłumaczymy błędy na komunikaty.
export async function submitQuestAction(input: SubmitInput): Promise<SubmitActionResult> {
  try {
    const res = await submitQuest(getRepository(), await getSessionEmail(), input);
    // Celowo BEZ revalidatePath: odświeżenie strony questa podmieniłoby ekran
    // "Quest oddany!" na komunikat blokady. Strony są dynamiczne (nie cache'owane),
    // więc lista questów i tak pobierze świeży stan po powrocie.
    const { pointsEarned, guide, streakDays, submitted, total } = res;
    return { ok: true, pointsEarned, guide, streakDays, submitted, total };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    if (err instanceof ForbiddenError) return { ok: false, error: "Brak dostępu do tej akcji." };
    console.error("[submitQuestAction]", err);
    return { ok: false, error: "Coś poszło nie tak po naszej stronie. Spróbuj za chwilę." };
  }
}

// Zapis "odznaki pokazano". Bez revalidatePath: pop-in ma się domknąć bez przeładowania strony.
// Serwis sam sprawdza, że id są zdobyte, więc podrobione id nic nie zapisze.
export async function markBadgesSeenAction(ids: string[]): Promise<{ ok: boolean }> {
  try {
    await markBadgesSeen(getRepository(), await getSessionEmail(), Array.isArray(ids) ? ids.map(String) : []);
    return { ok: true };
  } catch (err) {
    console.error("[markBadgesSeenAction]", err);
    return { ok: false };
  }
}

// Wylogowanie z menu konta (logo w pasku górnym). Po wylogowaniu wracamy na ekran powitalny.
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}

export type CompleteLessonActionResult = ({ ok: true } & CompleteResult) | { ok: false; error: string };

// Ukończenie lekcji: serwis sprawdza blokadę kolejności, a powtórki nie dają punktów.
export async function completeLessonAction(input: CompleteInput): Promise<CompleteLessonActionResult> {
  try {
    const res = await completeLesson(getRepository(), await getSessionEmail(), input);
    return { ok: true, ...res };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    if (err instanceof ForbiddenError) return { ok: false, error: "Brak dostępu do tej akcji." };
    console.error("[completeLessonAction]", err);
    return { ok: false, error: "Coś poszło nie tak po naszej stronie. Spróbuj za chwilę." };
  }
}

// Przycisk superadmina na /admin/modules: tworzy brakujące zakładki modułów w arkuszu.
// Wynik wraca w adresie, żeby strona mogła go pokazać (inaczej klik wyglądałby jak "nic się nie dzieje").
export async function setupModuleTabsAction(): Promise<void> {
  let target = "/admin/modules?setup=error";
  try {
    const { done } = await setupModuleTabs(getRepository(), await getSessionEmail());
    target = `/admin/modules?setup=${encodeURIComponent(Object.entries(done).map(([k, v]) => `${k}:${v}`).join(","))}`;
  } catch (err) {
    if (err instanceof ForbiddenError) target = "/admin/modules?setup=forbidden";
    else {
      console.error("[setupModuleTabsAction]", err);
      const quota = err instanceof Error && /quota|429/i.test(err.message);
      target = `/admin/modules?setup=${quota ? "quota" : "error"}`;
    }
  }
  revalidatePath("/admin/modules");
  redirect(target);
}

export type SimpleResult = { ok: true } | { ok: false; error: string };

/** Wspólne tłumaczenie błędów dla akcji Zarządu. Autoryzacja siedzi w serwisach. */
async function guarded<T extends object>(name: string, run: () => Promise<T>): Promise<({ ok: true } & T) | { ok: false; error: string }> {
  try {
    return { ok: true, ...(await run()) };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    if (err instanceof ForbiddenError) return { ok: false, error: "Brak dostępu do tej akcji." };
    console.error(`[${name}]`, err);
    return { ok: false, error: "Coś poszło nie tak po naszej stronie. Spróbuj za chwilę." };
  }
}

export async function addMemberAction(input: AddMemberInput): Promise<SimpleResult> {
  return guarded("addMemberAction", async () => {
    await addMember(getRepository(), await getSessionEmail(), input);
    revalidatePath("/members");
    return {};
  });
}

export async function removeMemberAction(input: MemberRef): Promise<SimpleResult> {
  return guarded("removeMemberAction", async () => {
    await removeMember(getRepository(), await getSessionEmail(), input);
    revalidatePath("/members");
    return {};
  });
}

export async function setReviewHelperAction(input: MemberRef & { on: boolean }): Promise<SimpleResult> {
  return guarded("setReviewHelperAction", async () => {
    await setReviewHelper(getRepository(), await getSessionEmail(), input);
    revalidatePath("/members");
    return {};
  });
}

export async function saveDeadlineAction(input: DeadlineInput): Promise<SimpleResult> {
  return guarded("saveDeadlineAction", async () => {
    await saveDeadline(getRepository(), await getSessionEmail(), input);
    revalidatePath("/admin/settings");
    return {};
  });
}

export async function saveTrialDatesAction(input: TrialDatesInput): Promise<SimpleResult> {
  return guarded("saveTrialDatesAction", async () => {
    await saveTrialDates(getRepository(), await getSessionEmail(), input);
    revalidatePath("/admin/settings");
    return {};
  });
}

export async function sendTestMailAction(): Promise<{ ok: true; to: string } | { ok: false; error: string }> {
  return guarded("sendTestMailAction", async () => sendTestMail(getRepository(), await getSessionEmail(), createRelayMailer()));
}
