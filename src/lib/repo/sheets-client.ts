import { getVercelOidcToken } from "@vercel/oidc";
import { ExternalAccountClient } from "google-auth-library";
import { google, type sheets_v4 } from "googleapis";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

// Autoryzacja do Google Sheets. Kolejność:
// 1. GCP_WIF_AUDIENCE + GCP_SERVICE_ACCOUNT_EMAIL: produkcja na Vercel. Token OIDC
//    Vercela jest wymieniany na krótkotrwały dostęp konta serwisowego (Workload
//    Identity Federation), więc w zmiennych środowiskowych nie ma klucza JSON.
// 2. GOOGLE_SERVICE_ACCOUNT_JSON: lokalny rozwój, klucz konta serwisowego.
// 3. Application Default Credentials (np. gcloud auth application-default login).
export function createSheetsClient(): sheets_v4.Sheets {
  const audience = process.env.GCP_WIF_AUDIENCE;
  const serviceAccount = process.env.GCP_SERVICE_ACCOUNT_EMAIL;
  if (audience && serviceAccount) {
    const client = ExternalAccountClient.fromJSON({
      type: "external_account",
      audience,
      subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
      token_url: "https://sts.googleapis.com/v1/token",
      service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${serviceAccount}:generateAccessToken`,
      subject_token_supplier: {
        getSubjectToken: async () => {
          const t = await getVercelOidcToken();
          // TYMCZASOWA DIAGNOSTYKA WIF (do usunięcia): claimy tokenu + odpowiedź STS przy błędzie
          try {
            const c = JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString());
            console.log("[wif-diag] claims", JSON.stringify({ iss: c.iss, sub: c.sub, aud: c.aud, iat: c.iat, exp: c.exp, now: Math.floor(Date.now() / 1000) }));
            const r = await fetch("https://sts.googleapis.com/v1/token", {
              method: "POST",
              headers: { "content-type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams({
                grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
                audience: audience!,
                scope: SCOPES[0],
                requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
                subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
                subject_token: t,
              }),
            });
            if (!r.ok) console.log("[wif-diag] sts", r.status, await r.text());
            else console.log("[wif-diag] sts ok");
          } catch (e) {
            console.log("[wif-diag] diag failed", String(e));
          }
          return t;
        },
      },
      scopes: SCOPES,
    });
    if (!client) throw new Error("Nieprawidłowa konfiguracja Workload Identity Federation");
    return google.sheets({ version: "v4", auth: client });
  }

  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const auth = new google.auth.GoogleAuth({
    scopes: SCOPES,
    ...(json ? { credentials: JSON.parse(json) } : {}),
  });
  return google.sheets({ version: "v4", auth });
}

export function requireSpreadsheetId(): string {
  const id = process.env.SPREADSHEET_ID;
  if (!id) throw new Error("Brak zmiennej środowiskowej SPREADSHEET_ID");
  return id;
}
