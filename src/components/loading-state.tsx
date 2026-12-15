import { Mascot, type Pose } from "@/components/mascot";
import { Sky } from "@/components/sky";

/**
 * Ekran ładowania: maskotka, krótki komunikat i skaczące kropki.
 * `animated={false}` zostawia maskotkę statyczną (ekrany oceniania są spokojne).
 */
export function LoadingState({
  text,
  pose = "mysli",
  animated = true,
  withSky = false,
}: {
  text: string;
  pose?: Pose;
  animated?: boolean;
  /** Własne niebo, gdy strona nie ma jeszcze szkieletu uczestnika (np. strona główna). */
  withSky?: boolean;
}) {
  return (
    <>
      {withSky && <Sky />}
      <div role="status" className="mx-auto flex w-full flex-col items-center gap-3 py-16 text-center">
        <Mascot pose={pose} size={150} priority animated={animated} />
        <p className="text-base font-extrabold text-foreground">{text}</p>
        <span aria-hidden className="loading-dots">
          <i />
          <i />
          <i />
        </span>
      </div>
    </>
  );
}
