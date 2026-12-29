import { z } from "zod";
import { authorize, writeLog } from "../auth/authorize.ts";
import { dayKey, isDateKey } from "../domain/time.ts";
import { SheetHeaderError } from "../repo/headers.ts";
import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";
import { UserError } from "./participant.ts";
import type { Mailer } from "./reminders.ts";

// Ustawienia pilotażu dla superadmina: termin questów i stan skrzynki do przypomnień.

export interface Settings {
  semester: string;
  /** YYYY-MM-DD albo pusty tekst, gdy termin nie jest ustawiony. */
  deadline: string;
  /** Osobne daty Świeżątek, w tym samym formacie. */
  trialStart: string;
  trialDeadline: string;
  mailReady: boolean;
  lastReminderAt: string | null;
}

export async function getSettings(
  repo: Repository,
  email: string | null | undefined,
  mailReady: boolean,
): Promise<Settings> {
  await authorize(repo, email, { role: "superadmin" }, "settings");
  const [config, log] = await Promise.all([repo.readAll("config"), repo.readAll("log")]);
  const sent = log.filter((l) => l.action.startsWith("REMINDER:")).map((l) => l.timestamp).sort();
  return {
    semester: config[0]?.semester ?? "",
    deadline: config[0]?.deadline.trim() ?? "",
    trialStart: config[0]?.trialStart?.trim() ?? "",
    trialDeadline: config[0]?.trialDeadline?.trim() ?? "",
    mailReady,
    lastReminderAt: sent.at(-1) ?? null,
  };
}

const deadlineSchema = z.object({ deadline: z.string().trim().refine((v) => v === "" || isDateKey(v)) });
export type DeadlineInput = z.input<typeof deadlineSchema>;

export async function saveDeadline(
  repo: Repository,
  email: string | null | undefined,
  input: DeadlineInput,
  now = new Date(),
): Promise<void> {
  const actor = await authorize(repo, email, { role: "superadmin" }, "settings:deadline");
  const parsed = deadlineSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Wybierz poprawną datę.");
  const { deadline } = parsed.data;
  if (deadline && deadline < dayKey(now)) throw new UserError("Ta data już minęła. Wybierz dzisiejszą albo późniejszą.");

  await updateConfig(repo, { deadline });
  await writeLog(repo, actor.email, "SETTINGS:DEADLINE", deadline);
}

/** Aplikacja czyta tylko pierwszy wiersz Konfiguracji, więc tylko jego zmieniamy. */
async function updateConfig(repo: Repository, patch: Partial<Row<"config">>): Promise<void> {
  let first = true;
  try {
    const changed = await repo.update("config", () => first && !(first = false), patch);
    if (changed === 0) throw new UserError("Zakładka Konfiguracja jest pusta. Uzupełnij w niej semestr.");
  } catch (err) {
    if (err instanceof SheetHeaderError) throw new UserError(`${err.message}. Dopisz je na końcu pierwszego wiersza arkusza.`);
    throw err;
  }
}

const dateField = z.string().trim().refine((v) => v === "" || isDateKey(v));
const trialSchema = z.object({ start: dateField, deadline: dateField });
export type TrialDatesInput = z.input<typeof trialSchema>;

/** Start i ostatni dzień zadań Świeżątek. Obie daty puste: zadania czekają. */
export async function saveTrialDates(
  repo: Repository,
  email: string | null | undefined,
  input: TrialDatesInput,
  now = new Date(),
): Promise<void> {
  const actor = await authorize(repo, email, { role: "superadmin" }, "settings:trial");
  const parsed = trialSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Wybierz poprawne daty.");
  const { start, deadline } = parsed.data;
  if (!start !== !deadline) throw new UserError("Podaj obie daty: start i ostatni dzień.");
  if (deadline < start) throw new UserError("Ostatni dzień nie może być przed startem.");
  if (deadline && deadline < dayKey(now)) throw new UserError("Ostatni dzień już minął. Wybierz dzisiejszą albo późniejszą datę.");
  await updateConfig(repo, { trialStart: start, trialDeadline: deadline });
  await writeLog(repo, actor.email, "SETTINGS:TRIAL_DATES", start && `${start}..${deadline}`);
}

/** Wiadomość próbna wyłącznie na adres osoby, która ją zleca. */
export async function sendTestMail(
  repo: Repository,
  email: string | null | undefined,
  mailer: Mailer | null,
): Promise<{ to: string }> {
  const actor = await authorize(repo, email, { role: "superadmin" }, "settings:test-mail");
  if (!mailer) throw new UserError("Skrzynka nie jest jeszcze podłączona.");
  try {
    await mailer.send({
      to: actor.email,
      subject: "SSU Academy: wiadomość próbna",
      body: "Cześć!\n\nTo wiadomość próbna. Skoro ją czytasz, przypomnienia o questach będą dochodzić.\n\nNastukan",
    });
  } catch (err) {
    console.error("[mail] wiadomość próbna nie wyszła", err);
    throw new UserError(
      /unauthorized/i.test(String(err))
        ? "Skrypt odrzucił sekret. Sprawdź, czy SECRET w skrypcie i MAIL_RELAY_SECRET na Vercel są takie same."
        : "Wiadomość nie wyszła. Sprawdź adres skryptu i to, czy wdrożenie ma dostęp „Wszyscy”.",
    );
  }
  await writeLog(repo, actor.email, "MAIL:TEST", "");
  return { to: actor.email };
}
