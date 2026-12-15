// Generuje lekkie, statyczne WebP dla UI ze źródeł w design/mascot-v3/poses (1024 px, przezroczyste).
// Kadr zostaje pełny (bez trim), żeby statyczna poza pasowała do pętli klatkowych z public/mascot/loops.
// Użycie: npm run mascot
import sharp from "sharp";
import { readdir, mkdir } from "node:fs/promises";
import { join } from "node:path";

const SRC = "design/mascot-v3/poses";
const OUT = "public/mascot";
const SIZE = 512;

await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => f.endsWith(".png"));

for (const file of files) {
  const name = file.replace(/\.png$/, "");
  await sharp(join(SRC, file))
    .resize(SIZE, SIZE, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(join(OUT, `${name}.webp`));
  console.log(`${file} -> ${name}.webp`);
}
