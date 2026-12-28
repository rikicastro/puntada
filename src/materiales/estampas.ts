// Pinta cada cosa plana del tablero (foto, retal, papel, etiqueta) en un lienzo 2D con borde transparente.
import type { Estampa } from '../motor/lienzo';
import { cargarImagen } from '../motor/gl';
import { azar, entre, semillaDe } from '../bordado/semilla';
import { lienzo2d, niveles, revelar, type Imagen, type Tratamiento } from '../foto/tratamiento';

export const AIRE = 0.05; // margen transparente, en fracción del lado mayor
const base = import.meta.env.BASE_URL;
const texturas = new Map<string, Promise<HTMLImageElement>>();
export const escaneo = (n: string) => {
  let t = texturas.get(n);
  if (!t) texturas.set(n, (t = cargarImagen(`${base}tex/${n}.webp`)));
  return t;
};
export const mercheria = (n: string) => {
  let t = texturas.get('m:' + n);
  if (!t) texturas.set('m:' + n, (t = cargarImagen(`${base}mer/${n}.webp`)));
  return t;
};

type P = [number, number];
function camino(x: CanvasRenderingContext2D, p: P[]) {
  x.beginPath();
  p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])));
  x.closePath();
}
/** Rectángulo cortado a mano: los lados no son del todo rectos. */
function corte(r: () => number, x: number, y: number, w: number, h: number, j: number): P[] {
  const e = () => entre(r, -j, j);
  const o: P[] = [];
  const lado = (a: P, b: P) => {
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      o.push([a[0] + (b[0] - a[0]) * t + e() * (i ? 0.4 : 1), a[1] + (b[1] - a[1]) * t + e() * (i ? 0.4 : 1)]);
    }
  };
  const A: P = [x + e(), y + e()],
    B: P = [x + w + e(), y + e()],
    C: P = [x + w + e(), y + h + e()],
    D: P = [x + e(), y + h + e()];
  lado(A, B);
  lado(B, C);
  lado(C, D);
  lado(D, A);
  return o;
}

/** Marco común: devuelve la estampa con aire alrededor y un pintor que trabaja en unidades de celda. */
export function estampa(
  clave: string,
  w: number,
  h: number,
  pintor: (x: CanvasRenderingContext2D, e: number, r: () => number) => void | Promise<void>,
  maximo = 2048,
): { estampa: Estampa; w: number; h: number } {
  const aire = Math.max(w, h) * AIRE + 0.4,
    W = w + aire * 2,
    H = h + aire * 2;
  return {
    w: W,
    h: H,
    estampa: {
      clave,
      ancho: W,
      alto: H,
      maximo,
      pintar: async lado => {
        const e = lado / Math.max(W, H);
        const [c, x] = lienzo2d(W * e, H * e);
        x.imageSmoothingQuality = 'high';
        x.setTransform(e, 0, 0, e, aire * e, aire * e);
        await pintor(x, e, azar(semillaDe(clave.split('#')[0])));
        return c;
      },
    },
  };
}

/** Copia en papel fotográfico con margen blanco. */
export function foto(clave: string, imagen: () => Promise<Imagen>, w: number, h: number, trat: Tratamiento, margen: number) {
  return estampa(clave + '#' + trat, w, h, async (x, e, r) => {
    const im = await imagen();
    const iw = im.width,
      ih = im.height;
    const pap = await escaneo('papel');
    const p = corte(r, 0, 0, w, h, 0.06);
    camino(x, p);
    x.save();
    x.clip();
    const pat = x.createPattern(pap, 'repeat')!;
    pat.setTransform(new DOMMatrix().scale(26 / pap.width));
    x.fillStyle = pat;
    x.fillRect(-1, -1, w + 2, h + 2);
    const m = margen,
      fw = w - 2 * m,
      fh = h - 2 * m;
    const k = Math.max(fw / iw, fh / ih),
      sw = fw / k,
      sh = fh / k;
    const f = m ? corte(r, m, m, fw, fh, 0.02) : p;
    camino(x, f);
    x.save();
    x.clip();
    x.fillStyle = '#fff';
    x.fillRect(m, m, fw, fh);
    x.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, m - 0.02, m - 0.02, fw + 0.04, fh + 0.04);
    x.restore();
    x.restore();
    const t = x.getTransform(),
      X = Math.max(0, Math.floor(m * e + t.e)),
      Y = Math.max(0, Math.floor(m * e + t.f));
    revelar(
      x,
      Math.min(x.canvas.width - X, Math.ceil(fw * e)),
      Math.min(x.canvas.height - Y, Math.ceil(fh * e)),
      trat,
      niveles(im),
      { x: X, y: Y },
    );
    // el papel fotográfico coge un poco de textura y de luz de lado
    x.save();
    camino(x, p);
    x.clip();
    x.globalCompositeOperation = 'multiply';
    x.globalAlpha = 0.5;
    x.fillStyle = pat;
    x.fillRect(-1, -1, w + 2, h + 2);
    x.restore();
  });
}

/** Objeto recortado: cartón fino con un filo blanco, como cortado a tijera. */
export function recorte(clave: string, imagen: () => Promise<Imagen>, w: number, h: number, trat: Tratamiento) {
  return estampa(clave + '#' + trat, w, h, async (x, e) => {
    const im = await imagen();
    const filo = 0.28;
    const [s, sx] = lienzo2d(w * e, h * e);
    sx.imageSmoothingQuality = 'high';
    const k = Math.min((w - filo * 2) / im.width, (h - filo * 2) / im.height) * e,
      iw = im.width * k,
      ih = im.height * k,
      ox = (w * e - iw) / 2,
      oy = (h * e - ih) / 2;
    sx.drawImage(im, ox, oy, iw, ih);
    const [b, bx] = lienzo2d(w * e, h * e);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.2832;
      bx.drawImage(s, Math.cos(a) * filo * e, Math.sin(a) * filo * e);
    }
    bx.globalCompositeOperation = 'source-in';
    bx.fillStyle = '#f3efe6';
    bx.fillRect(0, 0, b.width, b.height);
    x.drawImage(b, 0, 0, w, h);
    revelar(sx, s.width, s.height, 'color', niveles(im));
    x.drawImage(s, 0, 0, w, h);
  });
}

export const pieza = (n: string, tam: number) => ({
  w: tam,
  h: tam,
  estampa: {
    clave: 'mer:' + n,
    ancho: tam,
    alto: tam,
    maximo: 512,
    pintar: async (lado: number) => {
      const i = await mercheria(n);
      const [c, x] = lienzo2d(Math.min(lado, 512), Math.min(lado, 512));
      x.imageSmoothingQuality = 'high';
      x.drawImage(i, 0, 0, c.width, c.height);
      return c;
    },
  } as Estampa,
});
