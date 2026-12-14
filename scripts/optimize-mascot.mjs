// Generuje lekkie WebP dla UI z wysokiej rozdzielczości źródeł w design/mascot-v2/poses.
// Użycie: npm run mascot
import sharp from "sharp";
import { readdir, mkdir } from "node:fs/promises";
import { join } from "node:path";

const SRC = "design/mascot-v2/poses";
const OUT = "public/mascot";
const SIZE = 512;

await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => f.endsWith(".png"));

for (const file of files) {
  const name = file.replace(/\.png$/, "");
  await sharp(join(SRC, file))
    .trim() // przezroczyste marginesy do kosza
    .resize(SIZE, SIZE, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(join(OUT, `${name}.webp`));
  console.log(`${file} -> ${name}.webp`);
}
