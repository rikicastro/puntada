// Símbolos de trazo fluido, cosidos a punto atrás: una línea seguida que engorda y se afina, sin cuadraditos.
// Las volutas son espirales de Euler (la curvatura crece poco a poco), que es como gira una mano de verdad.
import type { Hebra } from '../motor/lienzo';
import { azar, entre } from './semilla';
import { curva } from './trazo';
import { tono } from './puntadas';

type P = [number, number];
/** Un trazo: puntos, hilo (0 principal…), peso, y si acaba en puntitos. */
export type Linea = { p: P[]; hilo: number; peso: number; suelta?: boolean };
export type Simbolo = { id: string; nombre: string; temas: string[]; lineas: Linea[]; w: number; h: number };
const G = Math.PI / 180;

/** Rama: sale de (x, y) con un rumbo y va cerrando el giro de k0 a k1 (grados por celda). */
function rama(x: number, y: number, rumbo: number, largo: number, k0: number, k1: number, curvaK = 2): P[] { const o: P[] = [[x, y]], n = Math.ceil(largo * 6), d = largo / n; let a = rumbo * G; for (let i = 0; i < n; i++) { const t = i / n; a += (k0 + (k1 - k0) * t ** curvaK) * G * d; x += Math.cos(a) * d; y += Math.sin(a) * d; o.push([x, y]); } return o; }
/** Rama que nace de otra, en el punto t, desviándose `giro` grados. */
function brota(m: P[], t: number, giro: number, largo: number, k0: number, k1: number, curvaK = 2): P[] { const i = Math.min(m.length - 2, Math.floor(t * (m.length - 1))), a = Math.atan2(m[i + 1][1] - m[i][1], m[i + 1][0] - m[i][0]) / G; return rama(m[i][0], m[i][1], a + giro, largo, k0, k1, curvaK); }
const arco = (x: number, y: number, r: number, a0: number, a1: number, panza = 0, ap = 1): P[] => Array.from({ length: 41 }, (_, i) => { const t = i / 40, a = (a0 + (a1 - a0) * t) * G, q = r * (1 + panza * Math.sin(Math.PI * t)); return [x + Math.cos(a) * q, y + Math.sin(a) * q * ap] as P; });
const espejo = (l: Linea[], x: number): Linea[] => [...l, ...l.map(q => ({ ...q, p: q.p.map(([a, b]) => [2 * x - a, b] as P) }))];
const gota = (x: number, y: number, r = .5): P[] => arco(x, y, r, 0, 360);

export function hecho(id: string, nombre: string, temas: string, l: Linea[]): Simbolo {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of l) for (const [a, b] of q.p) { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, a); y1 = Math.max(y1, b); }
  return { id, nombre, temas: temas.split(' '), w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0), lineas: l.map(q => ({ ...q, p: q.p.map(([a, b]) => [a - x0, b - y0] as P) })) };
}
const li = (p: P[], hilo = 0, peso = 1, suelta = false): Linea => ({ p, hilo, peso, suelta });
const estrella = (x: number, y: number, R: number, giro: number, r = .46): P[] => { const o: P[] = []; for (let i = 0; i < 10; i++) { const a = (giro - 90 + i * 36) * G, q = i % 2 ? R * r : R * (1 + .1 * Math.sin(i * 2.3 + giro)); o.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } o.push(o[0]); const s: P[] = []; for (let i = 0; i < 10; i++) for (let k = 0; k < 8; k++) { const t = k / 8, b = Math.sin(Math.PI * t) * R * .03; s.push([o[i][0] + (o[i + 1][0] - o[i][0]) * t + b, o[i][1] + (o[i + 1][1] - o[i][1]) * t + b]); } s.push(s[0]); return s; };
const destello = (x: number, y: number, R: number): P[] => { const o: P[] = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * 360 * G; o.push([x + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 3 * R, y + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 3 * R * 1.35]); } return o; };

export const SIMBOLOS: Simbolo[] = (() => {
  const o: Simbolo[] = [];
  { // enredadera de volutas, de arriba abajo
    const m = rama(14, 0, 60, 78, 3.4, -5.4, 1), r = [brota(m, .10, -62, 26, -3, -42), brota(m, .24, 48, 24, 4, 44), brota(m, .40, -56, 34, -2, -34), brota(m, .56, 44, 26, 3, 42), brota(m, .70, -40, 24, -4, -40)];
    o.push(hecho('s-enredadera', 'Enredadera', 'flor casa ropa planta otros', [li(m, 0, 1.25, true), ...r.map((p, i) => li(p, i % 2 ? 1 : 0, 1)), li(brota(r[2], .35, -36, 13, -4, -40), 1, .75), li(brota(r[1], .3, 38, 9, 3, 30), 0, .7, true), li(brota(m, .85, 40, 12, 3, 40), 1, .8)])); }
  { // orla simétrica, con dos ojos de voluta en el centro
    const c = rama(0, 14, -90, 30, 10, 38, 1.4), b = rama(0, 14, 38, 34, -3.4, 1.4, 1), f = brota(b, .97, 0, 30, -5, -34, 1.6);
    o.push(hecho('s-orla', 'Orla', 'casa libro regalo musica corazon', espejo([li(c, 0, 1.15), li([...b, ...f], 0, 1.2), li(brota(b, .3, -46, 17, 5, 44), 1, .9), li(brota(b, .62, 40, 15, -3, -48), 1, .9), li(brota(b, .85, -58, 15, 4, 50), 0, .8), li(rama(1.2, 19, 62, 8, 3, 14), 1, .7, true)], 0))); }
  { // rosa de arcos
    const l: Linea[] = [li(rama(16.2, 16.2, 20, 11, 60, 26, 1), 0, .9)]; [[4.4, 3, 20], [7, 3, 78], [9.8, 4, 30], [12.8, 5, 66]].forEach(([r, n, a], k) => { for (let i = 0; i < n; i++) l.push(li(arco(16, 16, r, a + i * 360 / n, a + (i + 1) * 360 / n - 14 + k * 2, .11, .96), 0, .85 + k * .13)); });
    for (const [a, g] of [[40, 1], [160, -1], [285, 1]] as const) { const X = 16 + Math.cos(a * G) * 14.6, Y = 16 + Math.sin(a * G) * 14.2; l.push(li(rama(X, Y, a - 34, 12, 5.8, 5.8), 1, .95), li(rama(X, Y, a + 34, 12, -5.8, -5.8), 1, .95), li(rama(X, Y, a, 7, g, g), 1, .6, true)); }
    o.push(hecho('s-rosa', 'Rosa', 'flor planta casa regalo', l)); }
  o.push(hecho('s-estrellas', 'Estrellas', 'estrella tecno viaje juego regalo', [li(estrella(15, 19, 13, -9), 0, 1.35), li(estrella(33, 9, 8, 14), 1, 1.15), li(estrella(4, 4, 4.4, 8), 1, .9), li(destello(36, 25, 4), 0, .75), li(gota(24, 3), 0, .7), li(gota(30, 31), 1, .7)]));
  { const c = curva([0, 34, 10, 34, 20, 27, 26, 16, 24, 7, 18, 5, 15, 10, 18, 19, 26, 27, 35, 20, 39, 11, 36, 5, 30, 5, 27, 12]); o.push(hecho('s-corazon', 'Corazón de un trazo', 'corazon regalo ropa', [li(c, 0, 1.3), li(brota(c, .06, 24, 15, -2, -46), 1, .85), li(brota(c, .56, 28, 18, -7, 5, 1), 1, .9, true)])); }
  { // cada mitad baja desde la voluta de dentro, hace el hombro y acaba en la punta
    const media = curva([-3, 13, -5.4, 14, -6.6, 11.6, -4.6, 9.2, -1.4, 9.8, .2, 13, -2, 17, -6.6, 17.4, -9.6, 13, -8, 6.4, -13, 1.4, -20, 4, -22.4, 12, -18, 21, -9, 29, 0, 38].map((v, i) => i % 2 ? v : v - 1.2 * (i < 28 ? 1 : 0))); const bajo = rama(0, 38, 128, 17, -6, -44); o.push(hecho('s-corazon-voluta', 'Corazón de volutas', 'corazon regalo casa', espejo([li(media, 0, 1.25), li(bajo, 1, .95), li(brota(media, .72, 40, 11, 6, 46), 1, .85)], 0))); }
  { const s = rama(2, 10, -30, 26, 7, 1, 1), t = brota(s, .98, 0, 34, -5, -30, 1.7); o.push(hecho('s-rubrica', 'Rúbrica', 'ropa libro casa otros viaje', [li([...rama(2, 10, 150, 14, -10, -40).reverse(), ...s, ...t], 0, 1.3), li(brota(s, .4, -40, 20, -3, -42), 1, .9), li(brota(s, .8, 46, 17, 3, 46), 1, .85), li(brota(t, .22, 40, 16, 3, 5, 1), 0, .7, true)])); }
  { const a = curva([0, 14, -5, 5, -14, -1, -22, 1, -23, 9, -17, 15, -8, 16.5, 0, 16]), b = curva([0, 17, -8, 18, -14, 23, -13, 31, -7, 33, -3, 27, 0, 19]); o.push(hecho('s-mariposa', 'Mariposa', 'flor planta regalo', espejo([li(a, 0, 1.25), li(b, 0, 1.1), li(rama(-4, 13, -152, 19, 5, 40), 1, .9), li(rama(-3, 20, 128, 12, 6, 48), 1, .85), li(rama(0, 11, -108, 17, 1, -34), 0, .8), li([[0, 10], [-.5, 17], [0, 27]], 0, 1.1)], 0))); }
  { const l: Linea[] = [li(rama(20, 20, 0, 27, 64, 14, 1), 0, 1.15)]; for (let i = 0; i < 8; i++) { const a = i * 45 + 10, X = 20 + Math.cos(a * G) * 9.6, Y = 20 + Math.sin(a * G) * 9.6; if (i % 2) l.push(li(rama(X, Y, a, 6, 2, 2), 1, .95, true)); else l.push(li(rama(X, Y, a - 26, 17, 4, 38), 0, 1)); } o.push(hecho('s-sol', 'Sol de volutas', 'luz viaje casa', l)); }
  { const c = arco(14, 16, 14, 48, 312), d = arco(20.6, 16, 11.4, 62, 298); o.push(hecho('s-luna', 'Luna', 'estrella casa luz musica', [li(c, 0, 1.35), li(d, 0, .9), li(rama(5, 16, -80, 13, 8, 42), 1, .8), li(rama(7, 20, 60, 10, -8, -44), 1, .75), li(destello(27, 13, 4.4), 1, .9), li(destello(34, 22, 2.4), 0, .7), li(gota(33, 6), 1, .7)])); }
  { const l: Linea[] = []; for (let k = 0; k < 3; k++) l.push(li(rama(k * 13, 14 - k % 2, -14, 27, -4, 38, 1.8), k === 1 ? 1 : 0, 1.2)); l.push(li(rama(-2, 18, 12, 44, -2.4, 2.6, 1), 1, .8, true), li(rama(6, 22, 12, 30, -3, 3, 1), 0, .7, true)); o.push(hecho('s-olas', 'Olas', 'viaje deporte', l)); }
  { const m = rama(16, 50, -96, 46, 1.6, 1.2, 1); const l: Linea[] = [li(m, 0, 1.15)]; [.16, .3, .44, .58, .72, .86].forEach((t, i) => { const g = i % 2 ? 1 : -1, q = 15 - i * 1.3; l.push(li(brota(m, t, 72 * g, q, -4.8 * g, -4.8 * g), 0, 1), li(brota(m, t, 10 * g, q, 4.8 * g, 4.8 * g), 0, 1), li(brota(m, t, 42 * g, q * .6, 0, 0), 1, .65, true)); }); o.push(hecho('s-rama', 'Rama', 'planta flor cocina', l)); }
  return o;
})();

/** Un símbolo a hebras de punto atrás, en (ox, oy). Los extremos caen a cuartos de celda: en una línea fina se pincha también entre agujeros, y así la curva sale redonda. */
export function puntoAtras(s: Simbolo, ox: number, oy: number, hilos: string[], esc = 1, volteaX = false, volteaY = false): Hebra[] {
  const o: Hebra[] = [], r = azar(s.w * 131 + s.h * 17 + s.lineas.length); const med = (v: number) => Math.round(v * 4) / 4;
  for (const l of s.lineas) {
    const p = l.p.map(([a, b]) => [ox + (volteaX ? s.w - a : a) * esc, oy + (volteaY ? s.h - b : b) * esc] as P); let L = 0; const acu = p.map((q, i) => i ? (L += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1])) : 0); if (L < .5) continue;
    const hex = hilos[l.hilo % hilos.length], cerrada = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .3;
    const hoyos: { q: P; s: number }[] = [{ q: [med(p[0][0]), med(p[0][1])], s: 0 }]; let u = 0;
    for (let i = 1; i < p.length; i++) { // puntada larga en recto y corta en la curva
      const a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]), j = Math.min(p.length - 1, i + 3), b = Math.atan2(p[j][1] - p[j - 1][1], p[j][0] - p[j - 1][0]); let g = Math.abs(b - a); if (g > Math.PI) g = 2 * Math.PI - g; const quiere = Math.max(.75, 2 - g * 5);
      if (acu[i] - acu[u] >= quiere || i === p.length - 1) { const q: P = [med(p[i][0]), med(p[i][1])], z = hoyos[hoyos.length - 1].q; if (q[0] !== z[0] || q[1] !== z[1]) hoyos.push({ q, s: acu[i] }); u = i; }
    }
    for (let i = 1; i < hoyos.length; i++) { const a = hoyos[i - 1], b = hoyos[i], t = (a.s + b.s) / 2 / L; const afina = cerrada ? 1 + .14 * Math.sin(t * 12.6) : .56 + .62 * Math.sin(Math.PI * Math.min(1, .08 + t * .92)) ** .8; o.push({ x0: a.q[0], y0: a.q[1], x1: b.q[0], y1: b.q[1], color: tono(hex, entre(r, -.04, .04)), grosor: .66 * l.peso ** .8 * afina * entre(r, .97, 1.03), semilla: Math.round(r() * 1000) / 1000, comba: entre(r, -.03, .03), alto: .13, hundeA: i === 1, hundeB: i === hoyos.length - 1 }); }
    if (l.suelta) { const z = p[p.length - 1], y = p[Math.max(0, p.length - 5)], d = Math.hypot(z[0] - y[0], z[1] - y[1]) || 1, dx = (z[0] - y[0]) / d, dy = (z[1] - y[1]) / d; for (let k = 1; k < 4; k++) { const X = med(z[0] + dx * k * 1.5), Y = med(z[1] + dy * k * 1.5); o.push({ x0: X, y0: Y, x1: X + dx * .5, y1: Y + dy * .5, color: hex, grosor: .52 - k * .09, semilla: .3, alto: .08 }); } }
  }
  return o;
}
