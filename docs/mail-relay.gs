/**
 * Przekaźnik maili SSU Academy (Google Apps Script).
 *
 * Dlaczego: przypomnienia mają wychodzić ze skrzynki kontakt@samorzad.ue.wroc.pl,
 * a aplikacja na Vercel nie dostaje dostępu do tego Gmaila. Ten skrypt należy do
 * konta kontakt@ i wysyła maile przez GmailApp tylko na żądanie z poprawnym sekretem.
 *
 * Wdrożenie (jednorazowo, na koncie kontakt@):
 *  1. script.google.com → Nowy projekt → wklej ten plik.
 *  2. Ustawienia projektu → Właściwości skryptu → dodaj SECRET = długi losowy ciąg.
 *  3. Wdróż → Nowe wdrożenie → Aplikacja internetowa:
 *       Wykonuj jako: Ja (kontakt@), Kto ma dostęp: Wszyscy.
 *     (Dostęp "Wszyscy" jest bezpieczny, bo bez SECRET skrypt nic nie robi.)
 *  4. Skopiuj adres /exec do zmiennej MAIL_RELAY_URL na Vercel, a SECRET do MAIL_RELAY_SECRET.
 */
function doPost(e) {
  var expected = PropertiesService.getScriptProperties().getProperty("SECRET");
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return ContentService.createTextOutput("ERR bad json");
  }
  if (!expected || data.secret !== expected) {
    return ContentService.createTextOutput("ERR unauthorized");
  }
  // Tylko adresy w domenie Samorządu, żeby przekaźnik nie służył do spamu.
  if (!/^[^@\s]+@samorzad\.ue\.wroc\.pl$/i.test(String(data.to))) {
    return ContentService.createTextOutput("ERR domain");
  }
  GmailApp.sendEmail(data.to, String(data.subject).slice(0, 200), String(data.body).slice(0, 5000), {
    name: "SSU Academy (Nastukan)",
  });
  return ContentService.createTextOutput("OK");
}

/**
 * Test ręczny (nie jest częścią przekaźnika): w edytorze skryptu wybierz funkcję
 * `testSend` i kliknij Uruchom. Za pierwszym razem Google poprosi o zgodę na wysyłanie
 * maili. Wysyła jedną wiadomość na adres konta, na którym działa skrypt (kontakt@).
 * Sprawdza zgodę i GmailApp, ale NIE sekret ani adres /exec (to sprawdza curl z README/RUNBOOK).
 */
function testSend() {
  var to = Session.getEffectiveUser().getEmail();
  GmailApp.sendEmail(to, "SSU Academy: test przekaźnika", "Jeśli to czytasz, GmailApp działa.", {
    name: "SSU Academy (Nastukan)",
  });
  Logger.log("Wysłano test na " + to);
}
