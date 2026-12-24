/** Nazwy Komisji do pokazania w interfejsie. Klucze to wartości z kolumny `komisja`. */
const NAMES: Record<string, string> = {
  PROMOCJA: "Promocja",
  KZ: "Kontakty Zewnętrzne",
  DIJK: "Dydaktyka",
  HR: "HR",
  FINANSE: "Finanse",
  ADMINISTRACJA: "Administracja",
};

export const committeeName = (id: string) => NAMES[id] ?? id;

/** Adres z wybraną Komisją. Działa też w komponentach klienckich. */
export const withCommittee = (path: string, id: string) => (id ? `${path}?k=${encodeURIComponent(id)}` : path);
