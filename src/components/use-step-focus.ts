import { useEffect, useRef } from "react";

/**
 * Po zmianie kroku na tej samej stronie znika przycisk, który miał fokus, a przewinięcie zostaje
 * z poprzedniego ekranu. Przewija na górę i przenosi fokus na wskazany element (tabIndex={-1}).
 * Przy pierwszym pokazaniu nic nie robi.
 */
export function useStepFocus<T extends HTMLElement>(step: string | number) {
  const target = useRef<T>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    target.current?.focus({ preventScroll: true });
  }, [step]);
  return target;
}
