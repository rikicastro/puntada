// Montar el collage: las fotos se tocan y se solapan, pero los bordados nunca se pisan ni quedan tapados.
import type { Motivo } from './bordado/motivos';
import { azar, elige, entre } from './bordado/semilla';
import { altoDe, type Ancla, type Bordado, type Cosa } from './datos/tipos';
import { montar, montarBordado } from './tablero';
import { TRAZOS } from './bordado/composicion';
import { FRASES } from './bordado/letras';
import { MEZCLAS } from './bordado/hilos';

/** Lo que ocupa una cosa, en casillas de 2 × 2 celdas y respecto a su centro. */
export type Huella = {
  hilo: Set<number>;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  caja: [number, number, number, number];
  puntos: Int16Array;
  /** Telas y papeles que asoman: centro, medio ancho, medio alto, coseno y seno. También tapan el hilo de abajo. */
  telas: number[][];
};
/** Añade la caja que lo envuelve todo y la lista de casillas ya separada: comparar así es mucho más rápido. */
function cierra(hilo: Set<number>, x0: number, x1: number, y0: number, y1: number, telas: number[][] = []): Huella {
  const puntos = new Int16Array(hilo.size * 2),
    caja: [number, number, number, number] = [x0, y0, x1, y1];
  let i = 0;
  for (const k of hilo) {
    const x = (k % K) - 2048,
      y = Math.floor(k / K) - 2048;
    puntos[i++] = x;
    puntos[i++] = y;
    caja[0] = Math.min(caja[0], x * 2);
    caja[1] = Math.min(caja[1], y * 2);
    caja[2] = Math.max(caja[2], x * 2 + 2);
    caja[3] = Math.max(caja[3], y * 2 + 2);
  }
  for (const [x, y, a, b, c, s] of telas) {
    const w = Math.abs(a * c) + Math.abs(b * s),
      h = Math.abs(a * s) + Math.abs(b * c);
    caja[0] = Math.min(caja[0], x - w);
    caja[1] = Math.min(caja[1], y - h);
    caja[2] = Math.max(caja[2], x + w);
    caja[3] = Math.max(caja[3], y + h);
  }
  return { hilo, x0, x1, y0, y1, caja, puntos, telas };
}
const K = 4096,
  llave = (x: number, y: number) => (y + 2048) * K + x + 2048;
const nadie = () => Promise.reject(new Error('sin foto'));
export function huella(c: Cosa, propios: Motivo[]): Huella {
  const q = { ...c, lugar: { ...c.lugar, x: 0, y: 0 } },
    o = montar(q, nadie, propios),
    hilo = new Set<number>(),
    telas: number[][] = [];
  const pon = (x: number, y: number) => hilo.add(llave(Math.floor(x / 2), Math.floor(y / 2)));
  const raya = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 1.5) + 1;
    for (let k = 0; k <= n; k++) pon(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
  };
  for (const l of o.capas) {
    if (l.t === 'hilos') for (const s of l.hebras) raya(s.x0, s.y0, s.x1, s.y1);
    else if (l.t === 'curva') {
      for (let i = 1; i < l.puntos.length; i++) raya(l.puntos[i - 1].x, l.puntos[i - 1].y, l.puntos[i].x, l.puntos[i].y);
      if (l.aguja) {
        const f = l.puntos[l.puntos.length - 1];
        raya(f.x, f.y, f.x + l.aguja.x * 2, f.y + l.aguja.y * 2);
      }
    } else if (/^(etiqueta|ticket|papel:.*n:liso|mer:)/.test(l.estampa.clave))
      for (let y = -l.h / 2 + 0.8; y < l.h / 2; y += 1.6)
        for (let x = -l.w / 2 + 0.8; x < l.w / 2; x += 1.6)
          pon(l.x + x * Math.cos(l.giro) - y * Math.sin(l.giro), l.y + x * Math.sin(l.giro) + y * Math.cos(l.giro));
    else if (!/#/.test(l.estampa.clave)) telas.push([l.x, l.y, l.w / 2, l.h / 2, Math.cos(l.giro), Math.sin(l.giro)]);
  }
  const w = c.lugar.ancho / 2,
    h = altoDe(c, c.lugar.ancho) / 2;
  // en una ficha sin foto, lo que se protege es el nombre escrito
  if (!c.foto) for (let y = -h + 3; y < 0; y += 1.6) for (let x = -w + 3; x < w - 3; x += 1.6) pon(x, y);
  return cierra(hilo, -w, w, -h, h, telas);
}
export type Puesta = { h: Huella; x: number; y: number; z: number; c?: Cosa };
export const puesta = (c: Cosa, propios: Motivo[], h = huella(c, propios)): Puesta => ({
  h,
  c,
  x: c.lugar.x,
  y: c.lugar.y,
  z: c.lugar.z,
});
/** Cuánto se estorban: 0 es que conviven bien. `a` va encima de `b`. Con `basta`, para en cuanto sabe que no caben. */
function estorbo(a: Huella, ax: number, ay: number, b: Huella, bx: number, by: number, basta: boolean): number {
  const p = a.caja,
    q = b.caja,
    X0 = ax - bx,
    Y0 = ay - by;
  if (p[0] + X0 > q[2] + 4 || p[2] + X0 < q[0] - 4 || p[1] + Y0 > q[3] + 4 || p[3] + Y0 < q[1] - 4) return 0;
  const dx = Math.round(X0 / 2),
    dy = Math.round(Y0 / 2),
    P = a.puntos,
    Q = b.puntos;
  let cruce = 0,
    sobre = 0,
    tapado = 0;
  // hilo de abajo que queda tapado por la foto de arriba
  if (a.x1 > a.x0)
    for (let i = 0; i < Q.length; i += 2) {
      const x = (Q[i] - dx) * 2 + 1,
        y = (Q[i + 1] - dy) * 2 + 1;
      if (
        (x > a.x0 - 1 && x < a.x1 + 1 && y > a.y0 - 1 && y < a.y1 + 1) ||
        a.telas.some(
          ([u, v, w, h, c, s]) => Math.abs((x - u) * c + (y - v) * s) < w + 0.5 && Math.abs((y - v) * c - (x - u) * s) < h + 0.5,
        )
      ) {
        if (basta) return 1;
        tapado++;
      }
    }
  const x0 = q[0] / 2 - 2,
    y0 = q[1] / 2 - 2,
    x1 = q[2] / 2 + 2,
    y1 = q[3] / 2 + 2;
  for (let i = 0; i < P.length; i += 2) {
    const x = P[i] + dx,
      y = P[i + 1] + dy;
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    let toca = false;
    for (let j = -1; j < 2 && !toca; j++)
      for (let e = -1; e < 2; e++)
        if (b.hilo.has(llave(x + e, y + j))) {
          toca = true;
          break;
        }
    if (toca) {
      if (basta) return 1;
      cruce++;
    }
    const X = x * 2 + 1,
      Y = y * 2 + 1;
    if (X > b.x0 + 2 && X < b.x1 - 2 && Y > b.y0 + 2 && Y < b.y1 - 2) sobre++;
  }
  return cruce + tapado + (a.x1 > a.x0 ? Math.max(0, sobre - a.hilo.size * 0.16) : 0); // una pieza grande sí puede cruzar fotos
}
export function estorba(h: Huella, x: number, y: number, z: number, demas: Puesta[], basta = true): number {
  let s = 0;
  for (const p of demas) {
    s += z >= p.z ? estorbo(h, x, y, p.h, p.x, p.y, basta) : estorbo(p.h, p.x, p.y, h, x, y, basta);
    if (basta && s > 0) return s;
  }
  return s;
}

/** La misma labor con otras esquinas y medidas, por si la primera no cabe. */
function variantes(c: Cosa): Cosa[] {
  const a: Ancla[] = [
    c.labor.ancla,
    ...((c.foto ? ['ai', 'ad', 'bi', 'bd'] : ['bi', 'bd']) as Ancla[]).filter(k => k !== c.labor.ancla),
  ];
  return c.labor.forma === 'bloque' || c.labor.forma === 'nada' ? [c] : a.map(ancla => ({ ...c, labor: { ...c.labor, ancla } }));
}

/** Busca sitio. Si `fijo`, se queda lo más cerca posible de donde se ha soltado. */
export function colocar(c: Cosa, demas: Puesta[], propios: Motivo[], semilla: number, fijo = false): { cosa: Cosa; h: Huella } {
  const r = azar(semilla),
    w = c.lugar.ancho,
    vs = variantes(c).map(cosa => ({ cosa, h: huella(cosa, propios) })),
    z = c.lugar.z;
  const con = (v: (typeof vs)[0], x: number, y: number) => ({
    cosa: { ...v.cosa, lugar: { ...v.cosa.lugar, x: Math.round(x), y: Math.round(y) } },
    h: v.h,
  });
  /** Si no cabe donde tocaba: anillos cada vez mayores hasta dar con sitio libre. Siempre lo hay, porque la tela no se acaba. */
  const alrededor = (ax: number, ay: number) => {
    for (let R = 0; ; R += 4)
      for (let k = 0; k < 36; k++) {
        const x = Math.round(ax + Math.cos(k * 0.1745 + R) * R * 1.35),
          y = Math.round(ay + Math.sin(k * 0.1745 + R) * R);
        for (const v of vs) if (!estorba(v.h, x, y, z, demas)) return con(v, x, y);
      }
  };
  if (fijo) {
    for (let R = 0; R < 60; R += R < 12 ? 2 : 5)
      for (let k = 0; k < (R ? 10 : 1); k++) {
        const a = k * 0.628 + R,
          x = Math.round(c.lugar.x + Math.cos(a) * R),
          y = Math.round(c.lugar.y + Math.sin(a) * R);
        for (const v of R < 16 ? vs.slice(0, 1) : vs) if (!estorba(v.h, x, y, z, demas)) return con(v, x, y);
      }
    return alrededor(c.lugar.x, c.lugar.y);
  }
  if (!demas.length) return con(vs[0], 0, 0);
  const h = altoDe(c, w);
  const cajas = demas.filter(p => p.c).map(p => ({ x: p.x, y: p.y, w: p.h.x1 * 2, h: p.h.y1 * 2 }));
  if (!cajas.length) return con(vs[0], 0, 0);
  const At = cajas.reduce((s, b) => s + b.w * b.h, 0),
    cx = cajas.reduce((s, b) => s + b.x * b.w * b.h, 0) / At,
    cy = cajas.reduce((s, b) => s + b.y * b.w * b.h, 0) / At;
  // el conjunto tiende a ser algo más ancho que alto: llena un monitor y en el móvil se recorre
  const L = Math.min(...cajas.map(b => b.x - b.w / 2)),
    R = Math.max(...cajas.map(b => b.x + b.w / 2)),
    T = Math.min(...cajas.map(b => b.y - b.h / 2)),
    B = Math.max(...cajas.map(b => b.y + b.h / 2));
  const cand: { x: number; y: number; n: number }[] = [];
  for (let i = 0; i < 1500; i++) {
    const b = cajas[Math.floor(r() * cajas.length)],
      lado = Math.floor(r() * 4),
      mete = entre(r, -0.5, 6.5);
    const x = lado % 2 ? b.x + (lado === 1 ? 1 : -1) * ((b.w + w) / 2 - mete) : b.x + entre(r, -0.5, 0.5) * (b.w + w * 0.6),
      y = lado % 2 ? b.y + entre(r, -0.5, 0.5) * (b.h + h * 0.6) : b.y + (lado ? 1 : -1) * ((b.h + h) / 2 - mete);
    let tapa = 0,
      roza = 0;
    for (const q of cajas) {
      const ox = Math.min(x + w / 2, q.x + q.w / 2) - Math.max(x - w / 2, q.x - q.w / 2),
        oy = Math.min(y + h / 2, q.y + q.h / 2) - Math.max(y - h / 2, q.y - q.h / 2);
      if (ox > 0 && oy > 0) {
        tapa = Math.max(tapa, (ox * oy) / Math.min(w * h, q.w * q.h));
        roza++;
      } else if (ox > -4 && oy > -4) roza += 0.6;
    }
    if (tapa > 0.2) continue;
    const W = Math.max(R, x + w / 2) - Math.min(L, x - w / 2),
      H = Math.max(B, y + h / 2) - Math.min(T, y - h / 2),
      deforma = Math.max(0, H * 1.35 - W) + Math.max(0, W - H * 1.75);
    cand.push({ x, y, n: Math.min(roza, 3) * 13 - Math.hypot((x - cx) / 1.45, y - cy) - deforma * 0.6 + r() * 9 });
  }
  cand.sort((a, b) => b.n - a.n);
  const n = Math.min(700, cand.length);
  for (let i = 0; i < n; i++)
    for (const v of vs)
      if (!estorba(v.h, Math.round(cand[i].x), Math.round(cand[i].y), z, demas)) return con(v, cand[i].x, cand[i].y);
  return alrededor(cx, cy);
}

/** Huella de un bordado grande, sin foto debajo que tape nada. */
export function huellaBordado(b: Bordado, propios: Motivo[]): Huella {
  const hilo = new Set<number>();
  const pon = (x: number, y: number) => hilo.add(llave(Math.floor(x / 2), Math.floor(y / 2)));
  for (const l of montarBordado({ ...b, x: 0, y: 0 }, [], propios).capas) {
    if (l.t === 'hilos') l.hebras.forEach(s => pon((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2));
    else if (l.t === 'curva') {
      const P = l.puntos,
        f = P[P.length - 1];
      if (l.aguja) P.push({ x: f.x + l.aguja.x * 2, y: f.y + l.aguja.y * 2 });
      for (let i = 1; i < P.length; i++)
        for (let k = 0; k <= 4; k++)
          pon(P[i - 1].x + ((P[i].x - P[i - 1].x) * k) / 4, P[i - 1].y + ((P[i].y - P[i - 1].y) * k) / 4);
    }
  }
  return cierra(hilo, 0, -9, 0, -9);
}
export const puestaBordado = (b: Bordado, propios: Motivo[]): Puesta => ({
  h: huellaBordado(b, propios),
  x: b.x,
  y: b.y,
  z: b.z,
});

/** Mira el tablero entero y busca una pieza grande que una varias fotos por sus juntas. */
export function unir(puestas: Puesta[], bordados: Bordado[], propios: Motivo[], semilla: number): Bordado | null {
  const fotos = puestas.filter(p => p.c && p.c.estado !== 'descosido'),
    r = azar(semilla);
  if (fotos.length < 3) return null;
  const ya = new Set(bordados.flatMap(b => b.une));
  const usados = new Set(bordados.map(b => b.simbolo ?? b.texto));
  // primero, las juntas entre dos fotos vecinas
  const juntas: { x: number; y: number }[] = [];
  for (const a of fotos)
    for (const b of fotos)
      if (
        a !== b &&
        Math.abs(a.x - b.x) < a.h.x1 + b.h.x1 + 5 &&
        Math.abs(a.y - b.y) < a.h.y1 + b.h.y1 + 5 &&
        !(ya.has(a.c!.id) && ya.has(b.c!.id))
      )
        juntas.push({
          x: (Math.max(a.x - a.h.x1, b.x - b.h.x1) + Math.min(a.x + a.h.x1, b.x + b.h.x1)) / 2,
          y: (Math.max(a.y - a.h.y1, b.y - b.h.y1) + Math.min(a.y + a.h.y1, b.y + b.h.y1)) / 2,
        });
  if (!juntas.length) return null;
  const letras = bordados.length % 2 === 0;
  const grandes = [
      's-enredadera',
      's-orla',
      's-rubrica',
      's-rama',
      's-corazon',
      's-estrellas',
      's-corazon-voluta',
      's-olas',
    ].filter(s => !usados.has(s)),
    frases = FRASES.filter(f => !usados.has(f));
  let mejor: Bordado | null = null,
    mv = 0;
  for (let i = 0; i < 30; i++) {
    if (i === 15 && mejor && mv > 1.6) break;
    const deLetras = letras === i < 15;
    /* primero lo que toca; si no cabe, lo otro */ const cual = elige(r, grandes.length ? grandes : ['s-enredadera']),
      s = TRAZOS.find(t => t.id === cual)!;
    const b: Bordado = {
      id: 'b-' + semilla.toString(36) + i,
      forma: deLetras ? 'letras' : 'linea',
      simbolo: deLetras ? undefined : s.id,
      texto: deLetras ? elige(r, frases.length ? frases : FRASES) : undefined,
      x: 0,
      y: 0,
      escala: deLetras ? Math.round(entre(r, 8, 12)) : Math.min(2.6, entre(r, 62, 96) / Math.max(s.w, s.h)),
      volteaX: r() < 0.5,
      volteaY: false,
      hilos: [...elige(r, MEZCLAS).hilos.slice(0, 2)],
      une: [],
      z: 0,
      mod: '',
    };
    if (r() < 0.5) b.hilos = ['rojo'];
    const h = huellaBordado(b, propios),
      pts = [...h.hilo].map(k => [((k % K) - 2048) * 2, (Math.floor(k / K) - 2048) * 2]);
    const mx = (Math.min(...pts.map(p => p[0])) + Math.max(...pts.map(p => p[0]))) / 2,
      my = (Math.min(...pts.map(p => p[1])) + Math.max(...pts.map(p => p[1]))) / 2;
    for (let q = 0; q < 110; q++) {
      const j = elige(r, juntas),
        x = Math.round(j.x - mx + entre(r, -16, 16)),
        y = Math.round(j.y - my + entre(r, -14, 14));
      const [bx0, by0, bx1, by1] = h.caja,
        cerca = fotos.filter(
          f => f.x + f.h.x1 > x + bx0 && f.x - f.h.x1 < x + bx1 && f.y + f.h.y1 > y + by0 && f.y - f.h.y1 < y + by1,
        );
      if (cerca.length < 2) continue;
      const cuenta = new Map<string, number>();
      let centro = 0,
        dentro = 0;
      for (const [a, e] of pts) {
        let en = false;
        for (const f of cerca) {
          const u = Math.abs(a + x - f.x) / f.h.x1,
            v = Math.abs(e + y - f.y) / f.h.y1;
          if (u < 1 && v < 1) {
            cuenta.set(f.c!.id, (cuenta.get(f.c!.id) ?? 0) + 1);
            en = true;
            if (Math.max(u, v) < 0.62) centro++;
          }
        }
        if (en) dentro++;
      }
      const cruza = [...cuenta].filter(([, n]) => n > pts.length * 0.07).map(([k]) => k);
      if (cruza.length < 2) continue;
      const parte = dentro / pts.length,
        nota =
          cruza.length * 1.1 + 1.6 - Math.abs(parte - 0.6) * 2.4 - (centro / pts.length) * 11 + (deLetras ? 0.25 : 0) + r() * 0.3;
      if (nota <= mv) continue;
      if (estorba(h, x, y, 1e9, puestas)) continue;
      mv = nota;
      mejor = { ...b, x, y, une: cruza, z: Math.max(...puestas.map(p => p.z)) + 0.5 };
    }
  }
  return mv > 0.9 ? mejor : null;
}
/** Cuántas piezas grandes pide un tablero. */
export const cuantasGrandes = (n: number) => (n < 4 ? 0 : Math.max(1, Math.round(n / 5)));
