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
      subject_token_supplier: { getSubjectToken: getVercelOidcToken },
      scopes: SCOPES,
    });
    if (!client) throw new Error("Nieprawidłowa konfiguracja Workload Identity Federation");
    // Wymiana tokenu w STS Google bywa sporadycznie odrzucana (invalid_grant) tuż po
    // wdrożeniu. Jedna powtórka z świeżym tokenem Vercela to usuwa, a przy trwałym błędzie
    // do logu trafia opis z STS (bez tokenów).
    const original = client.getAccessToken.bind(client);
    client.getAccessToken = async () => {
      try {
        return await original();
      } catch {
        await new Promise((r) => setTimeout(r, 500));
        try {
          return await original();
        } catch (e) {
          const d = (e as { response?: { data?: { error?: string; error_description?: string } } }).response?.data;
          console.error("[wif] wymiana tokenu nie powiodła się", d?.error, d?.error_description);
          throw e;
        }
      }
    };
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
