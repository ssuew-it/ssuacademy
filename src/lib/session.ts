import { connection } from "next/server";
import { auth } from "@/auth";

/**
 * E-mail zalogowanej osoby. Lokalnie (NODE_ENV !== "production") można ustawić
 * DEV_FAKE_EMAIL, żeby przeglądać aplikację bez logowania Google. Na Vercel
 * (także w podglądach) NODE_ENV to "production", więc obejście nie działa.
 */
export async function getSessionEmail(): Promise<string | null> {
  // Wszystko po tej linii działa w czasie żądania (potrzebne m.in. dla new Date()
  // w serwisach, także gdy sesja jest podstawiona przez DEV_FAKE_EMAIL).
  await connection();
  if (process.env.NODE_ENV !== "production" && process.env.DEV_FAKE_EMAIL) {
    return process.env.DEV_FAKE_EMAIL.trim().toLowerCase();
  }
  const session = await auth();
  return session?.user?.email?.toLowerCase() ?? null;
}
