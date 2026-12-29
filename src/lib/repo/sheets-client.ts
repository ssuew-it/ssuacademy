import { getVercelOidcToken } from "@vercel/oidc";
import { ExternalAccountClient } from "google-auth-library";
import { google, type drive_v3, type sheets_v4 } from "googleapis";
import { withRetry } from "./retry.ts";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.readonly";

type Claims = { aud?: string; sub?: string; iat?: number; exp?: number };
function claimsOf(token: string): Claims {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()) as Claims;
  } catch {
    return {};
  }
}

// Token OIDC Vercela dla STS Google. Diagnostyka: zapisujemy claimy (nie sam token),
// a gdy `aud` wygląda na adres dostawcy WIF zamiast `https://vercel.com/<zespół>`,
// próbujemy tokenu ze zmiennej środowiskowej.
async function subjectToken(wifAudience: string): Promise<string> {
  const token = await getVercelOidcToken();
  const c = claimsOf(token);
  if (c.aud && c.aud !== "https://vercel.com/ssuew-it") {
    console.error("[wif] nietypowy aud tokenu", JSON.stringify({ aud: c.aud, sub: c.sub, iat: c.iat, exp: c.exp, wifAudience }));
    const fromEnv = process.env.VERCEL_OIDC_TOKEN;
    if (fromEnv && claimsOf(fromEnv).aud === "https://vercel.com/ssuew-it") return fromEnv;
  }
  return token;
}

// Autoryzacja do Google. Kolejność:
// 1. GCP_WIF_AUDIENCE + GCP_SERVICE_ACCOUNT_EMAIL: produkcja na Vercel. Token OIDC
//    Vercela jest wymieniany na krótkotrwały dostęp konta serwisowego (Workload
//    Identity Federation), więc w zmiennych środowiskowych nie ma klucza JSON.
// 2. GOOGLE_SERVICE_ACCOUNT_JSON: lokalny rozwój, klucz konta serwisowego.
// 3. Application Default Credentials (np. gcloud auth application-default login).
function googleAuth(scopes: string[]) {
  const audience = process.env.GCP_WIF_AUDIENCE;
  const serviceAccount = process.env.GCP_SERVICE_ACCOUNT_EMAIL;
  if (audience && serviceAccount) {
    const client = ExternalAccountClient.fromJSON({
      type: "external_account",
      audience,
      subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
      token_url: "https://sts.googleapis.com/v1/token",
      service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${serviceAccount}:generateAccessToken`,
      subject_token_supplier: { getSubjectToken: () => subjectToken(audience) },
      scopes,
    });
    if (!client) throw new Error("Nieprawidłowa konfiguracja Workload Identity Federation");
    // Wymiana tokenu w STS Google bywa sporadycznie odrzucana (invalid_grant), głównie tuż
    // po wdrożeniu. Przyczyna nie jest ustalona: pojedyncza powtórka po 0,5 s nie pomagała,
    // więc powtarzamy dłużej (łącznie ok. 5 s). Log pokazuje, czy i po ilu powtórkach się udało,
    // a przy trwałym błędzie opis z STS (bez tokenów).
    const original = client.getAccessToken.bind(client);
    client.getAccessToken = async () => {
      try {
        const { value, retries } = await withRetry(() => original(), [500, 1500, 3000]);
        if (retries > 0) console.warn(`[wif] wymiana tokenu udała się po ${retries} powtórkach`);
        return value;
      } catch (e) {
        const d = (e as { response?: { data?: { error?: string; error_description?: string } } }).response?.data;
        console.error("[wif] wymiana tokenu nie powiodła się", d?.error, d?.error_description);
        throw e;
      }
    };
    return client;
  }

  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  return new google.auth.GoogleAuth({
    scopes,
    ...(json ? { credentials: JSON.parse(json) } : {}),
  });
}

export function createSheetsClient(): sheets_v4.Sheets {
  return google.sheets({ version: "v4", auth: googleAuth([SHEETS_SCOPE]) });
}

/** Tylko odczyt: zdjęcia do zadań z folderu udostępnionego kontu aplikacji. */
export function createDriveClient(): drive_v3.Drive {
  return google.drive({ version: "v3", auth: googleAuth([DRIVE_SCOPE]) });
}

export function requireSpreadsheetId(): string {
  const id = process.env.SPREADSHEET_ID;
  if (!id) throw new Error("Brak zmiennej środowiskowej SPREADSHEET_ID");
  return id;
}
