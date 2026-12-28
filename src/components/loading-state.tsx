import { LoopingMascot } from "@/components/looping-mascot";
import { Mascot, type Pose } from "@/components/mascot";
import { Sky } from "@/components/sky";

/**
 * Ekran ładowania: maskotka, krótki komunikat i skaczące kropki. Gdy trwa to dłużej, dochodzą
 * kolejne zdania (klasy late-1 i late-2). Wszystko działa bez JavaScriptu, bo przy pierwszym
 * wejściu ten ekran pokazuje się przed hydratacją.
 * `animated={false}` zostawia maskotkę statyczną (ekrany oceniania są spokojne).
 */
export function LoadingState({
  text,
  pose = "czeka",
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
        {animated ? <LoopingMascot pose={pose} size={170} /> : <Mascot pose={pose} size={150} priority />}
        <p className="text-base font-extrabold text-foreground">{text}</p>
        <span aria-hidden className="loading-dots">
          <i />
          <i />
          <i />
        </span>
        <p className="late-1 text-sm font-semibold text-muted">Trwa to dłużej niż zwykle, ale nadal działa.</p>
        <p className="late-2 text-sm font-semibold text-muted">
          Nic nie zginęło. Możesz poczekać albo{" "}
          <a href="" className="underline underline-offset-4">
            odświeżyć stronę
          </a>
          .
        </p>
      </div>
    </>
  );
}
