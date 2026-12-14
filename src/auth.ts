import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { isAllowedGoogleIdentity } from "@/lib/auth/identity";

const allowedDomain = process.env.ALLOWED_DOMAIN ?? "samorzad.ue.wroc.pl";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    Google({
      authorization: { params: { hd: allowedDomain, prompt: "select_account" } },
    }),
  ],
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { error: "/" },
  callbacks: {
    signIn({ profile }) {
      return isAllowedGoogleIdentity(profile, allowedDomain);
    },
  },
});
