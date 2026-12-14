import Image from "next/image";

// Pozy Nastukana. Pliki w public/mascot generuje `npm run mascot` ze źródeł
// w design/mascot-src. Nazwy pozy = nazwa pliku.
export const POSES = {
  wita: "Nastukan macha skrzydłem na powitanie",
  mysli: "Nastukan się zastanawia",
  swietuje: "Nastukan świętuje z konfetti",
  wspiera: "Nastukan pokazuje kciuk w górę",
  spi: "Nastukan śpi",
  olsnienie: "Nastukan ma pomysł",
} as const;

export type Pose = keyof typeof POSES;

export function Mascot({
  pose,
  size = 160,
  priority = false,
}: {
  pose: Pose;
  size?: number;
  priority?: boolean;
}) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <Image
        src={`/mascot/${pose}.webp`}
        alt={POSES[pose]}
        fill
        sizes={`${size}px`}
        priority={priority}
        className="object-contain"
      />
    </div>
  );
}
