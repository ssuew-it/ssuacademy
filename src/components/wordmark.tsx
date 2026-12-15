/**
 * Napis logo. Skład w foncie Nunito (czarna, zaokrąglona), jeden kolor, ciasny rozstaw:
 * dyscyplina zamiast ozdób. Nie składamy go grafiką, żeby litery nigdy się nie psuły.
 */
export function Wordmark({ className = "text-4xl" }: { className?: string }) {
  return (
    <span
      className={`inline-block font-black leading-none tracking-[-0.03em] text-brand ${className}`}
      aria-label="ssuew academy"
    >
      <span aria-hidden>ssuew academy</span>
    </span>
  );
}
