import { committeesOf } from "../auth/authorize.ts";
import type { Repository } from "../repo/repository.ts";
import { committeeName } from "../content/committees.ts";
import { plural } from "../domain/plural.ts";
import { dateText, dayDiff, dayKey, isDateKey } from "../domain/time.ts";
import { isTrial, questsForTrack, scheduleFor } from "../domain/tracks.ts";

// Przypomnienia (SPEC sekcja 7):
//  - uczestnik bez ukończenia: mail przy T-7, T-3, T-1 dni do deadline'u,
//  - reviewer: mail o nieocenionych zgłoszeniach starszych niż 5 dni.
// Wysłane przypomnienia zapisujemy w zakładce Log (akcja REMINDER:*), dzięki czemu
// kolejne uruchomienia crona nie wysyłają tego samego dwa razy.
// Celowo NIE w Zdarzeniach: te liczą się do serii dni uczestnika.

export const REMINDER_TAGS = [7, 3, 1] as const;
export const REVIEW_AFTER_DAYS = 5;

export interface Mail {
  to: string;
  subject: string;
  body: string;
  /** Klucz dedupu zapisywany w Logu po wysłaniu. */
  action: string;
}

export interface Mailer {
  send(mail: { to: string; subject: string; body: string }): Promise<void>;
}

const isTrue = (v: string) => ["true", "tak", "1"].includes(v.trim().toLowerCase());
const roles = (v: string) => v.toUpperCase().split(/[,;\s]+/).filter(Boolean);

export async function planReminders(repo: Repository, now = new Date(), appUrl = ""): Promise<Mail[]> {
  const [config, members, quests, submissions, ratings, log] = await Promise.all([
    repo.readAll("config"),
    repo.readAll("members"),
    repo.readAll("quests"),
    repo.readAll("submissions"),
    repo.readAll("ratings"),
    repo.readAll("log"),
  ]);
  const cfg = config[0];
  const semester = cfg?.semester || "";
  const today = dayKey(now);
  const sent = new Set(log.filter((l) => l.action.startsWith("REMINDER:") && l.object === semester).map((l) => `${l.email.toLowerCase()}|${l.action}`));
  const mails: Mail[] = [];
  const link = appUrl ? `\n\nWejdź: ${appUrl}` : "";

  // --- uczestnicy
  for (const track of ["", "ŚWIEŻĄTKO"]) {
    const { deadline, open } = scheduleFor(cfg, track, today);
    const daysLeft = open && isDateKey(deadline) ? dayDiff(today, deadline) : -1;
    if (daysLeft < 0 || daysLeft > REMINDER_TAGS[0]) continue;
    // Tylko najciaśniejszy próg, który już obowiązuje (np. 2 dni do końca = T-3).
    const tag = [...REMINDER_TAGS].reverse().find((t) => t >= daysLeft)!;
    const action = `REMINDER:T-${tag}`;
    for (const m of members) {
      if (!isTrue(m.active) || !roles(m.roles).includes("UCZESTNIK") || isTrial(m.track) !== isTrial(track)) continue;
      const email = m.email.toLowerCase();
      const mine = committeesOf(m.committee);
      const total = questsForTrack(quests, track).filter((q) => mine.includes(q.committee.trim().toUpperCase()) && isTrue(q.active));
      if (total.length === 0) continue;
      const done = new Set(submissions.filter((s) => s.email.toLowerCase() === email && s.semester === semester).map((s) => s.questId));
      const left = total.filter((q) => !done.has(q.id)).length;
      if (left === 0 || sent.has(`${email}|${action}`)) continue;
      mails.push({
        to: email,
        action,
        subject: `SSU Academy: ${daysLeft === 0 ? "dziś ostatni dzień" : `${plural(daysLeft, "został", "zostały", "zostało")} ${daysLeft} ${daysLeft === 1 ? "dzień" : "dni"}`} na questy`,
        body: `Cześć${m.fullName ? " " + m.fullName.split(" ")[0] : ""}!\n\nMasz jeszcze ${left} ${plural(left, "quest", "questy", "questów")} do oddania. Termin mija ${dateText(deadline)}.\n\nJeden zajmuje kilkanaście minut, więc spokojnie zrobisz wszystko za jednym posiedzeniem.${link}\n\nNastukan`,
      });
    }
  }

  // --- reviewerzy
  const rated = new Set(ratings.map((r) => r.submissionId));
  for (const m of members) {
    const r = roles(m.roles);
    if (!isTrue(m.active) || !(r.includes("REVIEWER") || r.includes("ZASTEPCA_REVIEWERA"))) continue;
    const email = m.email.toLowerCase();
    // Reviewer ocenia tylko w głównej Komisji (patrz resolveActor).
    const committee = committeesOf(m.committee)[0] ?? "";
    const recent = log.some(
      (l) =>
        l.email.toLowerCase() === email &&
        l.action === "REMINDER:REVIEW" &&
        l.object === semester &&
        dayDiff(dayKey(l.timestamp), today) < REVIEW_AFTER_DAYS,
    );
    if (recent) continue;
    // Oddelegowany uczestnik ocenia questy, które sam oddał, i zadania Świeżątek (patrz review.ts).
    const own = new Set(
      submissions.filter((s) => s.email.toLowerCase() === email && s.semester === semester).map((s) => s.questId),
    );
    const mayReview = (questId: string) => r.includes("REVIEWER") || !r.includes("UCZESTNIK") || own.has(questId) || (!isTrial(m.track) && isTrial(quests.find((q) => q.id === questId)?.track));
    const waiting = submissions.filter((s) => {
      const q = quests.find((x) => x.id === s.questId);
      return (
        q &&
        q.committee.toUpperCase() === committee &&
        s.semester === semester &&
        s.email.toLowerCase() !== email &&
        !rated.has(s.id) &&
        mayReview(s.questId) &&
        dayDiff(dayKey(s.submittedAt), today) >= REVIEW_AFTER_DAYS
      );
    }).length;
    if (waiting === 0) continue;
    mails.push({
      to: email,
      action: "REMINDER:REVIEW",
      subject: `SSU Academy: ${waiting} ${plural(waiting, "praca czeka", "prace czekają", "prac czeka")} na ocenę`,
      body: `Cześć!\n\nW Komisji ${committeeName(committee)} ${plural(waiting, "czeka", "czekają", "czeka")} na ocenę ${waiting} ${plural(waiting, "praca", "prace", "prac")}, i to już co najmniej ${REVIEW_AFTER_DAYS} dni. Nazwisk nie zobaczysz, a jedna ocena to kilka minut.${link}\n\nNastukan`,
    });
  }
  return mails;
}

export interface ReminderRun {
  planned: number;
  sent: number;
  failed: number;
  dryRun: boolean;
}

/** dryRun: tylko zapisuje w Logu, co by poszło (bez wysyłki i bez dedupu). */
export async function runReminders(
  repo: Repository,
  mailer: Mailer | null,
  now = new Date(),
  appUrl = "",
): Promise<ReminderRun> {
  const mails = await planReminders(repo, now, appUrl);
  const semester = (await repo.readAll("config"))[0]?.semester || "";
  if (!mailer) {
    return { planned: mails.length, sent: 0, failed: 0, dryRun: true };
  }
  let sent = 0;
  let failed = 0;
  for (const mail of mails) {
    try {
      await mailer.send({ to: mail.to, subject: mail.subject, body: mail.body });
      // Log dopiero po udanej wysyłce, żeby nieudana próba zadziałała ponownie.
      await repo.append("log", { timestamp: now.toISOString(), email: mail.to, action: mail.action, object: semester });
      sent++;
    } catch (err) {
      failed++;
      console.error("[reminders] wysyłka nie powiodła się", mail.action, err);
    }
  }
  return { planned: mails.length, sent, failed, dryRun: false };
}

/**
 * Mailer przez mały web app Google Apps Script należący do kontaktu@ (GmailApp),
 * czyli maile wychodzą ze skrzynki instytucjonalnej, bez dostępu do Gmaila z Vercel.
 * Kod skryptu: docs/mail-relay.gs.
 */
export function createRelayMailer(env: Record<string, string | undefined> = process.env): Mailer | null {
  const url = env.MAIL_RELAY_URL;
  const secret = env.MAIL_RELAY_SECRET;
  if (!url || !secret) return null;
  return {
    async send(mail) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ ...mail, secret }),
        redirect: "follow",
      });
      const text = await res.text();
      if (!res.ok || !text.startsWith("OK")) throw new Error(`relay: ${res.status} ${text.slice(0, 100)}`);
    },
  };
}
