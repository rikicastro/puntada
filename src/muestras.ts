// Vistas previas: un segundo lienzo, escondido, que cose una cosa y la copia a un canvas pequeño.
import { pideFoto } from './mesa';
import type { Motivo } from './bordado/motivos';
import { altoDe, type Cosa } from './datos/tipos';
import { Lienzo, type Objeto } from './motor/lienzo';
import { montar } from './tablero';

let taller: Promise<Lienzo> | undefined;
const abreTaller = () =>
  (taller ??= (async () => {
    const l = new Lienzo(document.createElement('canvas'), true);
    l.presupuesto = 60e6;
    await l.preparar();
    return l;
  })());
let cola: Promise<unknown> = Promise.resolve();
const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Cose `c` y la pinta en `destino`. `sigue` permite abandonar si ya no hace falta. */
export function retrata(c: Cosa, propios: Motivo[], destino: HTMLCanvasElement, sigue: () => boolean): Promise<void> {
  const p = cola.then(async () => {
    if (!sigue()) return;
    const l = await abreTaller(),
      lado = 300,
      q = { ...c, lugar: { ...c.lugar, x: 0, y: 0 } },
      o: Objeto = montar(q, pideFoto, propios);
    const w = c.lugar.ancho * 1.5,
      h = altoDe(c, c.lugar.ancho) * 1.5;
    l.objetos = [o];
    l.cam = { x: 0, y: 0, zoom: lado / Math.max(w, h) };
    l.medir(lado, lado, 1);
    for (let i = 0; i < 80 && (i < 2 || l.pendiente); i++) await espera(30);
    l.ahora();
    destino.width = destino.height = lado;
    destino.getContext('2d')!.drawImage(l.canvas, 0, 0);
    l.soltar(o);
    l.objetos = [];
  });
  cola = p.catch(() => {});
  return p;
}

/** Dibujo rápido de un motivo, para elegirlo en una rejilla. */
export function dibuja(filas: string[], colores: string[], lado = 4): HTMLCanvasElement {
  const c = document.createElement('canvas'),
    n = Math.max(filas[0]?.length ?? 1, filas.length) + 2;
  c.width = c.height = n * lado;
  const x = c.getContext('2d')!;
  const ox = (n - (filas[0]?.length ?? 1)) / 2,
    oy = (n - filas.length) / 2;
  filas.forEach((f, j) =>
    [...f].forEach((k, i) => {
      if (k === '.') return;
      x.fillStyle = colores[k.charCodeAt(0) - 97] ?? colores[0];
      x.fillRect((i + ox) * lado + 0.3, (j + oy) * lado + 0.3, lado - 0.6, lado - 0.6);
    }),
  );
  return c;
}
