/** Polska odmiana po liczebniku: 1 quest, 2 questy, 5 questów, 12 questów, 22 questy. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  return n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? few : many;
}
