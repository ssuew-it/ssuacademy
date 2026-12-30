const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Wykonuje `fn`, a przy błędzie powtarza po kolejnych przerwach z `delaysMs`.
 * Zwraca wynik i liczbę powtórek (do logu), a po wyczerpaniu rzuca ostatni błąd.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  delaysMs: number[],
  sleep: (ms: number) => Promise<void> = realSleep,
  /** Które błędy powtarzać. Domyślnie wszystkie. */
  retryable: (err: unknown) => boolean = () => true,
): Promise<{ value: T; retries: number }> {
  for (let attempt = 0; ; attempt++) {
    try {
      return { value: await fn(), retries: attempt };
    } catch (err) {
      if (attempt >= delaysMs.length || !retryable(err)) throw err;
      await sleep(delaysMs[attempt]);
    }
  }
}
