// De la foto original a la copia en papel que se cose. El original en color nunca se toca.
import { azar } from '../bordado/semilla';

export type Tratamiento = 'bn' | 'bn-color' | 'color' | 'recorte';
export type Imagen = ImageBitmap | HTMLCanvasElement | HTMLImageElement;

export function lienzo2d(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** Niveles de la foto (para dar buen contraste también a fotos oscuras o quemadas). */
export function niveles(img: Imagen): { bajo: number; alto: number; medio: number } {
  const [, x] = lienzo2d(48, 48);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 48, 48);
  x.drawImage(img, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data;
  const l: number[] = [];
  for (let i = 0; i < d.length; i += 4) l.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]);
  l.sort((a, b) => a - b);
  const q = (p: number) => l[Math.floor(p * (l.length - 1))];
  return { bajo: q(0.015), alto: q(0.985), medio: q(0.5) };
}

/** Aplica el tratamiento sobre un lienzo ya pintado con la foto. */
export function revelar(
  x: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: Tratamiento,
  n: { bajo: number; alto: number; medio: number },
  zona = { x: 0, y: 0 },
) {
  const im = x.getImageData(zona.x, zona.y, w, h),
    d = im.data;
  const r = azar(77);
  // foto casi blanca: se fuerza el contraste para que el producto se distinga del fondo
  const lo = n.bajo > 130 ? n.bajo - Math.max(14, (n.alto - n.bajo) * 0.9) : Math.min(n.bajo, 90) * 0.85,
    hi = Math.max(n.alto, 150),
    rango = hi - lo;
  const med = Math.min(0.9, Math.max(0.1, (n.medio - lo) / rango));
  const gamma = Math.min(1.35, Math.max(0.62, Math.log(0.47) / Math.log(med)));
  const gris = t === 'bn' || t === 'bn-color';
  const curva = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    let v = Math.max(0, Math.min(1, (i - lo) / rango));
    v = v ** (1 + (gamma - 1) * (gris ? 1 : 0.55));
    const s = v * v * (3 - 2 * v);
    curva[i] = v + (s - v) * (gris ? 0.62 : 0.22);
  }
  const grano = Math.max(0.6, w / 900);
  const amp = gris ? 15 : 6;
  const g = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) g[i] = (r() + r() + r() - 1.5) * amp;
  for (let py = 0, i = 0; py < h; py++)
    for (let px = 0; px < w; px++, i += 4) {
      if (!d[i + 3]) continue;
      const q =
        g[
          ((Math.imul(Math.floor(px / grano), 1597) + Math.imul(Math.floor(py / grano), 51749)) ^
            (Math.floor(px / grano) * Math.floor(py / grano))) &
            4095
        ];
      if (gris) {
        const v = curva[Math.round(0.32 * d[i] + 0.57 * d[i + 1] + 0.11 * d[i + 2])];
        const k = q * (1 - Math.abs(v - 0.45) * 0.9);
        d[i] = 17 + v * 226 + k;
        d[i + 1] = 16 + v * 222 + k;
        d[i + 2] = 17 + v * 212 + k;
      } else {
        const R = curva[d[i]],
          G = curva[d[i + 1]],
          B = curva[d[i + 2]],
          l = 0.3 * R + 0.59 * G + 0.11 * B,
          s = 0.93;
        const k = q;
        d[i] = 12 + (l + (R - l) * s) * 235 + k;
        d[i + 1] = 11 + (l + (G - l) * s) * 230 + k;
        d[i + 2] = 12 + (l + (B - l) * s) * 217 + k;
      }
    }
  x.putImageData(im, zona.x, zona.y);
}
