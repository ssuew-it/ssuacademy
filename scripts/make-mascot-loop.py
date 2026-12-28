"""mp4 na magencie -> animowany WebP z alfą, pętla bez widocznego szwu.

1. wycięcie tła (klucz z rogów) z korektą obwódki,
2. szukanie punktów (i, j), w których klatka j+1 jest najbardziej podobna do i,
   z podobną prędkością ruchu (żeby nie było zająknięcia),
3. krótkie przenikanie (crossfade) ostatnich klatek w klatki tuż przed i.
Użycie: python -I make-mascot-loop.py <in.mp4> <out.webp> [rozmiar=360] [krok=2] [min_s=1.6]
MASCOT_PINGPONG=1: zamiast 2 i 3 klatki idą do przodu i z powrotem. Dobre dla ruchu, który nie
wraca do początku (oddech, machanie), bo przenikanie dałoby wtedy podwójny kontur.
"""
import sys, os
import cv2
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 360
step = int(sys.argv[4]) if len(sys.argv) > 4 else 2
min_s = float(sys.argv[5]) if len(sys.argv) > 5 else 1.6

cap = cv2.VideoCapture(src)
fps = cap.get(cv2.CAP_PROP_FPS) or 24
bgr = []
while True:
    ok, f = cap.read()
    if not ok:
        break
    bgr.append(f)
cap.release()
n = len(bgr)
key = np.mean([fr[:6, :6].reshape(-1, 3).mean(0) for fr in bgr], axis=0)[::-1]


def keyframe(b):
    rgb = b[:, :, ::-1].astype(np.float32)
    d = np.linalg.norm(rgb - key, axis=2)
    a = np.clip((d - 45) / (120 - 45), 0, 1)
    c = (rgb - (1 - a[..., None]) * key) / np.maximum(a, 1e-3)[..., None]
    c = np.clip(c, 0, 255)
    out = np.dstack([c, a * 255]).astype(np.float32)
    out[a < 0.02, :3] = 0
    return out


rgba = [keyframe(b) for b in bgr]
# małe miniatury do porównań (premult. na szarym, żeby alfa też się liczyła)
def small(r):
    a = r[:, :, 3:4] / 255.0
    comp = r[:, :, :3] * a + 128 * (1 - a)
    return cv2.resize(comp, (96, 96), interpolation=cv2.INTER_AREA)

sm = [small(r) for r in rgba]
dif = lambda x, y: float(np.abs(x - y).mean())

# najlepsza para: pętla = klatki i..j, po j wraca do i
min_len = int(min_s * fps)
best = None
for i in range(4, n - min_len - 1):
    for j in range(i + min_len, n - 1):
        seam = dif(sm[j + 1], sm[i])            # klatka po końcu ~ początek
        vel = dif(sm[j + 1] - sm[j], sm[i + 1] - sm[i])  # podobna prędkość ruchu
        score = seam + 0.5 * vel - 0.002 * (j - i)        # lekka premia za dłuższą pętlę
        if best is None or score < best[0]:
            best = (score, i, j, seam)
_, i, j, seam = best
k = 4  # liczba klatek przenikania (przy 24 kl./s to ~0,17 s)

def premult(r):
    a = r[:, :, 3:4] / 255.0
    return np.dstack([r[:, :, :3] * a, r[:, :, 3]])

def unpremult(p):
    a = np.maximum(p[:, :, 3:4] / 255.0, 1e-3)
    c = np.clip(p[:, :, :3] / a, 0, 255)
    out = np.dstack([c, p[:, :, 3]])
    out[p[:, :, 3] < 5, :3] = 0
    return out

seq = []
for t in range(i, j + 1):
    r = rgba[t]
    tail = t - (j - k + 1)
    if tail >= 0 and (i - k + tail) >= 0:
        w = (tail + 1) / (k + 1)
        other = rgba[i - k + tail]
        r = unpremult((1 - w) * premult(r) + w * premult(other))
    seq.append(r)

sel = seq[::step]
if os.environ.get("MASCOT_PINGPONG"):
    fwd = rgba[2:n - 2:step]
    sel = fwd + fwd[-2:0:-1]
    seq = sel

# Rekwizyty wylatują poza kadr, więc brzegi (poza dolnym) wygaszamy, żeby nie było ostrego cięcia.
h, w = sel[0].shape[:2]
m = max(1, round(w * 0.04))
edge = np.minimum(1, np.minimum(np.arange(w), np.arange(w)[::-1]) / m)
top = np.minimum(1, np.arange(h) / m)
fade = (edge[None, :] * top[:, None]).astype(np.float32)
sel = [np.dstack([r[:, :, :3], r[:, :, 3] * fade]) for r in sel]
imgs = [Image.fromarray(np.clip(r, 0, 255).astype(np.uint8), "RGBA").resize((size, size), Image.LANCZOS) for r in sel]
dur = int(round(1000 * step / fps))
imgs[0].save(dst, save_all=True, append_images=imgs[1:], duration=dur, loop=0, quality=int(os.environ.get("MASCOT_Q", "68")), method=4)
# metryka szwu: różnica ostatnia->pierwsza względem średniej różnicy sąsiednich klatek
cons = np.mean([dif(small(seq[t]), small(seq[t + 1])) for t in range(0, len(seq) - 1)])
seamd = dif(small(seq[-1]), small(seq[0]))
print(f"{os.path.basename(src)}: i={i} j={j} klatek={len(imgs)} {dur}ms szew={seamd:.2f} srednia_sasiednich={cons:.2f} rozmiar={os.path.getsize(dst)//1024}KB")
