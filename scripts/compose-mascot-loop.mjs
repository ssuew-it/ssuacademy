// Sceny Komisji złożone bez generatora: gotowa pętla Nastukana + rysowane rekwizyty w ruchu.
// Ruch rekwizytów jest okresowy (faza 0..1 na całą pętlę), więc pętla nie ma szwu.
// Zapisuje pozę 1024 px do design/mascot-v3/poses (potem `npm run mascot`) i pętlę do public.
// Użycie: node scripts/compose-mascot-loop.mjs
import sharp from "sharp";

const STROKE = 'stroke="#0f2050" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
const at = (x, y, rot, scale, body, opacity = 1) =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(3)})" opacity="${opacity.toFixed(2)}" ${STROKE}>${body}</g>`;

const MEGAPHONE = '<path d="M-34 12l14 48h24l-14-48z" fill="#1b3a8a"/><path d="M-66-26h42l84-44v118l-84-44h-42z" fill="#e8590c"/><path d="M-24-26v30" />';
const WAVES = '<path d="M0-26c16 14 16 38 0 52M24-48c32 26 32 70 0 96" fill="none" stroke="#ffce26" stroke-width="10"/>';
const PHOTO = '<rect x="-52" y="-48" width="104" height="96" rx="10" fill="#fff"/><path d="M-38 30l26-34 22 26 12-12 20 20z" fill="#1f7a3d"/><circle cx="24" cy="-20" r="11" fill="#ffce26"/>';
const ENVELOPE = '<rect x="-60" y="-40" width="120" height="80" rx="10" fill="#fff"/><path d="M-56-34L0 10l56-44" fill="#dbe7f3"/>';
const BUBBLE = '<path d="M-48-50h96a12 12 0 0 1 12 12v46a12 12 0 0 1-12 12H-8l-30 28v-28h-10a12 12 0 0 1-12-12v-46a12 12 0 0 1 12-12z" fill="#ffce26"/><path d="M-32-24h64M-32-2h38"/>';
const BOOK = '<path d="M0-34c-16-12-36-16-60-12v84c24-4 44 0 60 12 16-12 36-16 60-12v-84c-24-4-44 0-60 12z" fill="#9cc4ec"/><path d="M0-34v84"/>';
const CAP = '<path d="M-40-4v34c22 18 58 18 80 0v-34" fill="#2b6cb0"/><path d="M0-50l-74 34L0 18l74-34z" fill="#2b6cb0"/><path d="M62-10v42" stroke="#e8590c"/>';
const HEART = '<path d="M0 48c-44-30-56-52-56-72a30 30 0 0 1 56-14 30 30 0 0 1 56 14c0 20-12 42-56 72z" fill="#e8590c"/>';
const PERSON = '<path d="M-50 54c0-34 20-52 50-52s50 18 50 52z" fill="#1f7a3d"/><circle cy="-26" r="30" fill="#ffd9b0"/>';

const TAU = Math.PI * 2;
const sin = (t, shift = 0) => Math.sin(TAU * (t + shift));
const frac = (t) => ((t % 1) + 1) % 1;
/** Rzut w górę i opadnięcie na to samo miejsce. */
const toss = (t) => 4 * t * (1 - t);
/** Unosi się i znika, a potem zaczyna od dołu. */
const rise = (t) => Math.min(1, 5 * t, 4 * (1 - t));

const SCENES = {
  promocja: {
    base: "wita",
    props: (t) => {
      const beat = 1 + 0.08 * sin(2 * t);
      return [
        at(872, 800, -12 + 5 * sin(2 * t), 1.25 * beat, MEGAPHONE),
        at(970, 760, -12, 0.75 + 0.35 * frac(2 * t), WAVES, 1 - frac(2 * t) * 0.85),
        ...[0, 0.5].map((s, i) => {
          const u = frac(t + s);
          return at(i ? 905 : 105, 560 - 440 * u, 14 * sin(u), 0.95, PHOTO, rise(u));
        }),
      ];
    },
  },
  kz: {
    base: "wita",
    props: (t) => [
      ...[0, 0.5].map((s) => {
        const u = frac(t + s);
        return at(60 + 900 * u, 300 - 200 * toss(u), -20 + 40 * u, 0.95, ENVELOPE, rise(u));
      }),
      at(890, 640 + 18 * sin(t), 5 * sin(t, 0.2), 1.05, BUBBLE),
    ],
  },
  dijk: {
    base: "olsnienie",
    props: (t) => [
      at(880, 330 - 200 * toss(frac(2 * t)), 24 * sin(2 * t), 1.15, CAP),
      at(885, 820 + 10 * sin(t), 5 * sin(t), 1.3, BOOK),
      at(112, 250 + 22 * sin(t, 0.4), -12 + 8 * sin(t, 0.1), 0.95, BOOK),
    ],
  },
  hr: {
    base: "wspiera",
    props: (t) => [
      at(880, 850 - 26 * Math.abs(sin(t)), 0, 1.15, PERSON),
      at(100, 860 - 26 * Math.abs(sin(t, 0.25)), 0, 0.95, PERSON),
      ...[0, 0.33, 0.66].map((s, i) => {
        const u = frac(t + s);
        return at([900, 110, 820][i] + 26 * sin(u), 620 - 520 * u, 10 * sin(u), 0.6 + 0.35 * u, HEART, rise(u));
      }),
    ],
  },
};

const FULL = 1024;
const SIZE = 300;
const TOUCAN = 840;
const LEFT = 60;
const TOP = 170;
const k = SIZE / FULL;

await Promise.all(
  Object.entries(SCENES).map(async ([name, { base, props }]) => {
    const pose = await sharp(`design/mascot-v3/poses/${base}.png`).resize(TOUCAN, TOUCAN).toBuffer();
    await sharp({ create: { width: FULL, height: FULL, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([
        { input: pose, left: LEFT, top: TOP },
        { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${FULL}" height="${FULL}">${props(0.2).join("")}</svg>`) },
      ])
      .png()
      .toFile(`design/mascot-v3/poses/${name}.png`);

    const src = `public/mascot/loops/${base}.webp`;
    const { pages, delay } = await sharp(src, { animated: true }).metadata();
    const small = Math.round(TOUCAN * k);
    const frames = await Promise.all(
      Array.from({ length: pages }, async (_, i) => {
        const toucan = await sharp(src, { page: i }).resize(small, small).png().toBuffer();
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${FULL} ${FULL}">${props(i / pages).join("")}</svg>`;
        return sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
          .composite([{ input: toucan, left: Math.round(LEFT * k), top: Math.round(TOP * k) }, { input: Buffer.from(svg) }])
          .png()
          .toBuffer();
      }),
    );
    const out = await sharp(frames, { join: { animated: true } })
      .webp({ quality: 68, loop: 0, delay })
      .toFile(`public/mascot/loops/${name}.webp`);
    console.log(name, pages, `${Math.round(out.size / 1024)} KB`);
  }),
);
