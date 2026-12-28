import { loopSrc, staticSrc, type PoseId } from "@/lib/mascot-assets";

/**
 * Ruszający się Nastukan bez JavaScriptu. Komponent <Mascot> włącza pętlę dopiero po hydratacji,
 * a zawartości <Suspense fallback> React przy pierwszym wejściu nie hydratuje, więc na ekranach
 * ładowania stałby w miejscu. O ograniczeniu ruchu decyduje tu <source media>.
 */
export function LoopingMascot({ pose, size }: { pose: PoseId; size: number }) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={staticSrc(pose)} />
      <img src={loopSrc(pose)} alt="" width={size} height={size} fetchPriority="high" style={{ width: size, height: size }} />
    </picture>
  );
}
