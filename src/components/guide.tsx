import { Mascot, type Pose } from "./mascot";

/** Maskotka z dymkiem. Dymek ma "ogonek" wskazujący na Nastukana. */
export function Guide({
  pose,
  text,
  size = 120,
  ...motion
}: {
  pose: Pose;
  text: string;
  size?: number;
  animated?: boolean;
  idleSleep?: boolean;
  hopKey?: number;
  welcomeBack?: boolean;
}) {
  return (
    <div className="flex items-end gap-2">
      <Mascot pose={pose} size={size} priority {...motion} />
      <div
        role="status"
        className="relative mb-6 flex-1 rounded-2xl border-2 border-line bg-surface px-4 py-3 text-left text-[15px] font-semibold leading-snug"
      >
        <span
          aria-hidden
          className="absolute -left-[7px] bottom-5 h-3.5 w-3.5 rotate-45 border-b-2 border-l-2 border-line bg-surface"
        />
        {text}
      </div>
    </div>
  );
}
