// Las cuatro formas de coser, reducidas a hebras sobre la misma rejilla.
import type { Hebra, Vec } from '../motor/lienzo';
import { azar, entre } from './semilla';

const REF = 7919;
/** Azar propio de cada agujero: la puntada no cambia al recargar ni al mover la foto de encima. */
const deCelda = (x: number, y: number, k = 0) =>
  azar((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(k + 1, REF)) >>> 0);

/** Un poco de vida en el tono sin salirse de la madeja. */
export function tono(hex: string, d: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + d) + d * 14)));
  return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
}

/** Media cruz. Pata 0: de abajo a la izquierda a arriba a la derecha (va debajo). Pata 1: la otra, encima. */
export function pata(x: number, y: number, cual: 0 | 1, color: string, grosor = 0.41): Hebra {
  const r = deCelda(x, y, cual);
  const j = () => entre(r, -0.045, 0.045);
  const w = grosor * entre(r, 0.92, 1.08);
  const s = semillaPuntada(r);
  const c = tono(color, entre(r, -0.055, 0.055));
  const comba = entre(r, -0.055, 0.055);
  return cual === 0
    ? { x0: x + j(), y0: y + 1 + j(), x1: x + 1 + j(), y1: y + j(), color: c, grosor: w, semilla: s, comba, alto: 0.1 }
    : { x0: x + j(), y0: y + j(), x1: x + 1 + j(), y1: y + 1 + j(), color: c, grosor: w, semilla: s, comba, alto: 0.16 };
}
const semillaPuntada = (r: () => number) => Math.round(r() * 1000) / 1000;

export type Celda = { x: number; y: number; color: string };

/** Cose una lista de cruces como se hace a mano: por filas, toda la ida y luego toda la vuelta. */
export function cruces(celdas: Celda[], grosor?: number): Hebra[] {
  const filas = new Map<number, Celda[]>();
  for (const c of celdas) {
    const f = filas.get(c.y);
    if (f) f.push(c);
    else filas.set(c.y, [c]);
  }
  const o: Hebra[] = [];
  for (const y of [...filas.keys()].sort((a, b) => a - b)) {
    const f = filas.get(y)!.sort((a, b) => a.x - b.x);
    // tramos de un color: ida y vuelta dentro de cada tramo
    for (let i = 0; i < f.length;) {
      let k = i;
      while (k + 1 < f.length && f[k + 1].color === f[i].color && f[k + 1].x - f[k].x <= 4) k++;
      for (let q = i; q <= k; q++) o.push(pata(f[q].x, f[q].y, 0, f[q].color, grosor));
      for (let q = k; q >= i; q--) o.push(pata(f[q].x, f[q].y, 1, f[q].color, grosor));
      i = k + 1;
    }
  }
  return o;
}

/** Hebra tensa de agujero a agujero. */
export function larga(
  a: Vec,
  b: Vec,
  color: string,
  op: { grosor?: number; floja?: number; alto?: number; lana?: boolean } = {},
): Hebra {
  const r = deCelda(a.x * 31 + b.x, a.y * 17 + b.y, 5);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  return {
    x0: a.x + entre(r, -0.03, 0.03),
    y0: a.y + entre(r, -0.03, 0.03),
    x1: b.x + entre(r, -0.03, 0.03),
    y1: b.y + entre(r, -0.03, 0.03),
    color: tono(color, entre(r, -0.05, 0.05)),
    grosor: (op.grosor ?? 0.52) * entre(r, 0.94, 1.06),
    lana: op.lana ?? true,
    semilla: semillaPuntada(r),
    comba: (op.floja ?? 0) * L * 0.05 + entre(r, -0.03, 0.03),
    alto: op.alto ?? Math.min(0.55, 0.16 + L * 0.012),
  };
}

/** Hilván: puntadas cortas que siguen un camino, siempre de agujero a agujero. */
export function hilvan(camino: Vec[], color: string, da = 3, salta = 2, grosor = 0.5): Hebra[] {
  const p: Vec[] = []; // todos los agujeros por los que pasa el camino
  for (let i = 0; i < camino.length - 1; i++) {
    const a = camino[i],
      b = camino[i + 1],
      n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2));
    for (let k = 0; k <= n; k++) {
      const q = { x: Math.round(a.x + ((b.x - a.x) * k) / n), y: Math.round(a.y + ((b.y - a.y) * k) / n) };
      const u = p[p.length - 1];
      if (!u || u.x !== q.x || u.y !== q.y) p.push(q);
    }
  }
  const o: Hebra[] = [];
  let i = 0;
  const salto = (d: number, n: number) => {
    let k = d;
    while (k < p.length - 1 && Math.hypot(p[k].x - p[d].x, p[k].y - p[d].y) < n) k++;
    return k;
  };
  while (i < p.length - 1) {
    const k = salto(i, da);
    if (k > i && Math.hypot(p[k].x - p[i].x, p[k].y - p[i].y) >= Math.min(1.4, da * 0.6))
      o.push(larga(p[i], p[k], color, { grosor, alto: 0.16 }));
    i = salto(k, salta);
    if (i === k) break;
  }
  return o;
}

/** Relleno de hebras paralelas dentro de un polígono. `dir`: 0 horizontal, 1 vertical, 2 diagonal \, 3 diagonal /. */
export function relleno(
  pol: Vec[],
  colores: string[],
  dir: 0 | 1 | 2 | 3,
  op: { paso?: number; tanda?: number; grosor?: number } = {},
): Hebra[] {
  const paso = op.paso ?? 1,
    tanda = op.tanda ?? 2;
  const d = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 1, y: -1 },
  ][dir];
  const o: Hebra[] = [];
  const clave = (p: Vec) => (dir === 0 ? p.y : dir === 1 ? p.x : dir === 2 ? p.y - p.x : p.y + p.x);
  let lo = Infinity,
    hi = -Infinity;
  for (const p of pol) {
    lo = Math.min(lo, clave(p));
    hi = Math.max(hi, clave(p));
  }
  let n = 0;
  for (let k = Math.ceil(lo); k <= hi; k += paso, n++) {
    // corta la recta con el polígono y ajusta cada extremo al agujero más cercano de esa misma recta
    const base = dir === 0 ? { x: 0, y: k } : dir === 1 ? { x: k, y: 0 } : { x: 0, y: k };
    const ts: number[] = [];
    const kk = k + 1e-4;
    for (let i = 0; i < pol.length; i++) {
      const a = pol[i],
        b = pol[(i + 1) % pol.length],
        ca = clave(a),
        cb = clave(b);
      if (ca <= kk === cb <= kk) continue;
      const t = (kk - ca) / (cb - ca),
        x = a.x + (b.x - a.x) * t,
        y = a.y + (b.y - a.y) * t;
      ts.push(dir === 1 ? y : x);
    }
    ts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < ts.length; i += 2) {
      const a = Math.round(ts[i]),
        b = Math.round(ts[i + 1]);
      if (b - a < 1) continue;
      const A = { x: base.x + d.x * a, y: base.y + d.y * a },
        B = { x: base.x + d.x * b, y: base.y + d.y * b };
      const c = colores[Math.floor(n / tanda) % colores.length];
      o.push(
        n % 2
          ? larga(B, A, c, { grosor: op.grosor ?? 0.62, alto: 0.2 })
          : larga(A, B, c, { grosor: op.grosor ?? 0.62, alto: 0.2 }),
      );
    }
  }
  return o;
}

/** Los agujeros que deja o pide una hebra. */
export function agujeros(hs: Hebra[], donde: (x: number, y: number) => 'papel' | 'tela' | null, desde = 0): Hebra[] {
  const v = new Set<string>(),
    o: Hebra[] = [];
  for (let i = desde; i < hs.length; i++)
    for (const [x, y] of [
      [hs[i].x0, hs[i].y0],
      [hs[i].x1, hs[i].y1],
    ]) {
      const rx = Math.round(x * 4) / 4,
        ry = Math.round(y * 4) / 4,
        k = rx + ',' + ry;
      if (v.has(k)) continue;
      v.add(k);
      const d = donde(rx, ry);
      if (!d) continue;
      const r = deCelda(rx, ry, 9);
      o.push({
        x0: rx + entre(r, -0.03, 0.03),
        y0: ry,
        x1: rx + 0.01,
        y1: ry,
        color: d === 'papel' ? '#2a221c' : '#3a2f25',
        grosor: d === 'papel' ? entre(r, 0.13, 0.17) : 0.2,
        semilla: 0,
        agujero: d,
      });
    }
  return o;
}
