import { google, type sheets_v4 } from "googleapis";

// Autoryzacja do Google Sheets. Kolejność:
// 1. GOOGLE_SERVICE_ACCOUNT_JSON (lokalny rozwój, klucz konta serwisowego),
// 2. Application Default Credentials (na Vercel: Workload Identity Federation
//    przez OIDC, bez długowiecznego klucza w zmiennych środowiskowych).
export function createSheetsClient(): sheets_v4.Sheets {
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const auth = new google.auth.GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    ...(json ? { credentials: JSON.parse(json) } : {}),
  });
  return google.sheets({ version: "v4", auth });
}

export function requireSpreadsheetId(): string {
  const id = process.env.SPREADSHEET_ID;
  if (!id) throw new Error("Brak zmiennej środowiskowej SPREADSHEET_ID");
  return id;
}
