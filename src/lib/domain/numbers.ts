/** Liczba po polsku: spacje w tysiącach, przecinek, „zł” albo „%” na końcu. */
export function parseNumber(raw: string): number | null {
  let v = raw.replace(/\s/g, "").replace(/(zł|pln|%)$/i, "").replace("−", "-");
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null;
}

const money = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });

/** Kwota jak w programie księgowym: 1 230,00. */
export const formatMoney = (n: number) => money.format(n);
