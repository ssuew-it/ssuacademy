// Weryfikacja tożsamości Google po stronie serwera. Sam parametr `hd` w żądaniu
// logowania to tylko podpowiedź dla UI, więc domenę sprawdzamy w zwróconym profilu.
export function isAllowedGoogleIdentity(
  profile: { email?: string | null; email_verified?: boolean | null; hd?: unknown } | undefined,
  allowedDomain: string,
): boolean {
  if (!profile?.email || profile.email_verified !== true) return false;
  const domain = allowedDomain.trim().toLowerCase();
  const email = profile.email.trim().toLowerCase();
  const hd = typeof profile.hd === "string" ? profile.hd.toLowerCase() : "";
  return email.endsWith(`@${domain}`) && hd === domain;
}
