import { z } from "zod";
import { authorize, writeLog } from "../auth/authorize.ts";
import { dayKey, isDateKey } from "../domain/time.ts";
import type { Repository } from "../repo/repository.ts";
import { UserError } from "./participant.ts";
import type { Mailer } from "./reminders.ts";

// Ustawienia pilotażu dla superadmina: termin questów i stan skrzynki do przypomnień.

export interface Settings {
  semester: string;
  /** YYYY-MM-DD albo pusty tekst, gdy termin nie jest ustawiony. */
  deadline: string;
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

  // Aplikacja czyta tylko pierwszy wiersz Konfiguracji, więc tylko jego zmieniamy.
  let first = true;
  const changed = await repo.update("config", () => first && !(first = false), { deadline });
  if (changed === 0) throw new UserError("Zakładka Konfiguracja jest pusta. Uzupełnij w niej semestr.");
  await writeLog(repo, actor.email, "SETTINGS:DEADLINE", deadline);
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
