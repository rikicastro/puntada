// De una cosa a sus puntadas. Todo en celdas, con el centro de la foto en (0, 0), y siempre igual para la misma semilla.
import type { Hebra, Vec } from '../motor/lienzo';
import { altoDe, CATEGORIAS, type Ancla, type Cosa, type Forma, type Labor, type Material } from '../datos/tipos';
import { azar, elige, entre } from './semilla';
import { CENEFAS, MOTIVOS, type Motivo } from './motivos';
import { FRASES, admite, palabra } from './letras';
import { LINEAS } from './lineas';
import { SIMBOLOS, enCruces, type Simbolo } from './simbolos';
import { hex } from './hilos';
import { cruces, hilvan, larga, relleno, type Celda } from './puntadas';

export type Labrado = { hebras: Hebra[]; flecos: { puntos: Vec[]; color: string }[] };
const SX: Record<Ancla, number> = { ai: -1, ad: 1, bi: -1, bd: 1 },
  SY: Record<Ancla, number> = { ai: -1, ad: -1, bi: 1, bd: 1 };

/** Hilo de cada letra del motivo. Con un solo hilo, todo sale de esa madeja. */
const letra = (c: string, h: string[]) => {
  const i = c.charCodeAt(0) - 97;
  return hex(h[i] ?? h[i % h.length] ?? h[0]);
};

/** Cuánto se amplía un símbolo para que acompañe a la foto. */
export const medidaTrazo = (s: Simbolo, w: number, h: number) =>
  Math.min(1.7, s.w > s.h * 1.7 ? (w * 0.82) / s.w : Math.min((h * 0.74) / s.h, (w * 0.66) / s.w));
export const TRAZOS: Simbolo[] = [...SIMBOLOS, ...LINEAS];
export function buscaMotivo(id: string | undefined, propios: Motivo[]) {
  return MOTIVOS.find(m => m.id === id) ?? propios.find(m => m.id === id) ?? MOTIVOS[0];
}

export function labrar(c: Cosa, propios: Motivo[] = []): Labrado {
  const l = c.labor,
    w = c.lugar.ancho,
    h = altoDe(c, w),
    r = azar(l.semilla),
    sx = SX[l.ancla],
    sy = SY[l.ancla],
    H = c.hilos.length ? c.hilos : ['rojo'];
  const ox = c.lugar.x,
    oy = c.lugar.y;
  const hw = w / 2,
    hh = h / 2;
  const E = { x: Math.round(sx * hw), y: Math.round(sy * hh) }; // esquina
  const mundo = (p: Vec): Vec => ({ x: Math.round(p.x) + ox, y: Math.round(p.y) + oy });
  let hebras: Hebra[] = [];
  const flecos: Labrado['flecos'] = [];
  const col = (i: number) => hex(H[i % H.length]);
  if (l.forma === 'cruz') {
    const m = buscaMotivo(l.motivo, propios),
      mw = m.filas[0].length,
      mh = m.filas.length;
    const celdas: Celda[] = [];
    // el motivo pisa la esquina: algo menos de la mitad dentro de la foto
    const dx = Math.round(E.x - mw / 2 + sx * mw * entre(r, 0.1, 0.22)),
      dy = Math.round(E.y - mh / 2 + (l.variante === 'lado' ? -sy * h * entre(r, 0.22, 0.42) : -sy * mh * entre(r, -0.02, 0.16)));
    const ocupada = new Set<string>();
    m.filas.forEach((f, j) =>
      [...f].forEach((q, i) => {
        if (q !== '.') {
          celdas.push({ x: ox + dx + i, y: oy + dy + j, color: letra(q, H) });
          ocupada.add(i + dx + ',' + (j + dy));
        }
      }),
    );
    if (l.cenefa) {
      const ce = CENEFAS.find(x => x.id === l.cenefa) ?? CENEFAS[0],
        L = ce.filas[0].length,
        alto = ce.filas.length;
      const vertical = l.variante === 'lado' || r() < 0.4;
      const largo = Math.round(((vertical ? h : w) * entre(r, 0.55, 0.85)) / L) * L;
      // sale del motivo y cruza la foto por el borde hasta la tela
      for (let k = 0; k < largo; k++)
        for (let j = 0; j < alto; j++) {
          const q = ce.filas[j][k % L];
          if (q === '.') continue;
          let x: number, y: number;
          if (vertical) {
            x = E.x - (sx > 0 ? alto - 2 : 2) + j;
            y = sy > 0 ? dy - 2 - k : dy + mh + 1 + k;
          } else {
            y = E.y - (sy > 0 ? alto - 1 : 1) + j;
            x = sx > 0 ? dx - 2 - k : dx + mw + 1 + k;
          }
          if (ocupada.has(x + ',' + y)) continue;
          celdas.push({ x: ox + x, y: oy + y, color: letra(q, H) });
        }
    }
    hebras = cruces(celdas);
  } else if (l.forma === 'letras') {
    // como en la referencia: cada palabra en un borde distinto, medio fuera y medio dentro
    const ps = admite(l.texto ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const n = Math.min(ps.length, h < 24 ? 1 : h < 34 ? 2 : 3),
      grupos = Array.from({ length: n }, (_, i) =>
        ps.slice(Math.round((i * ps.length) / n), Math.round(((i + 1) * ps.length) / n)).join(' '),
      ).filter(Boolean);
    let alto = w >= 60 ? 9 : w >= 40 ? 7 : 6;
    const mide = () => Math.max(...grupos.map(t => palabra(t, alto)[0].length));
    while (alto > 4 && mide() > w * (grupos.length > 1 ? 0.72 : 0.95)) alto--;
    const izq = sx < 0;
    const sitios =
      grupos.length === 1
        ? [[sx, sy * 0.8]]
        : grupos.length === 2
          ? [
              [izq ? -1 : 1, -0.8],
              [izq ? 1 : -1, 0.8],
            ]
          : [
              [izq ? -1 : 1, -0.86],
              [izq ? 1 : -1, 0.02],
              [izq ? -1 : 1, 0.88],
            ];
    grupos.forEach((t, i) => {
      const f = palabra(t, alto),
        fw = f[0].length,
        fh = f.length,
        [lado, v] = sitios[i];
      const x0 = Math.round(lado * hw - fw / 2 - lado * fw * entre(r, 0.1, 0.2)),
        y0 = Math.round(v * hh - fh / 2);
      const cel: Celda[] = [];
      f.forEach((q, j) =>
        [...q].forEach((c, k) => {
          if (c !== '.') cel.push({ x: ox + x0 + k, y: oy + y0 + j, color: col(i) });
        }),
      );
      hebras.push(...cruces(cel, 0.47));
    });
  } else if (l.forma === 'linea') {
    // a la medida de la foto: nunca más ancho que ella ni más de un tercio fuera
    const s = TRAZOS.find(q => q.id === l.simbolo) ?? TRAZOS[0],
      ancha = s.w > s.h * 1.7;
    const e = medidaTrazo(s, w, h),
      sw = s.w * e,
      sh = s.h * e;
    const x0 = ancha ? -sw / 2 + sx * (w - sw) * entre(r, 0.1, 0.5) : E.x - sw / 2 - sx * sw * entre(r, 0.14, 0.24),
      y0 = ancha ? E.y - sh / 2 - sy * sh * entre(r, 0.0, 0.2) : E.y - sh / 2 - sy * sh * entre(r, 0.22, 0.36);
    hebras = enCruces(s, ox + Math.round(x0), oy + Math.round(y0), H.map(hex), e, sx > 0, ancha && sy < 0);
  } else if (l.forma === 'hebra') {
    const f = { x: Math.round(((l.foco?.[0] ?? 0.5) - 0.5) * w), y: Math.round(((l.foco?.[1] ?? 0.5) - 0.5) * h) };
    if (l.variante === 'rayos') {
      const n = Math.round(entre(r, 9, 14)),
        dir = Math.atan2(E.y - f.y, E.x - f.x),
        abre = entre(r, 1.1, 1.7);
      for (let i = 0; i < n; i++) {
        const a = dir - abre / 2 + (abre * i) / (n - 1);
        const R = Math.hypot(E.x - f.x, E.y - f.y) * entre(r, 1.12, 1.42);
        hebras.push(
          larga(
            mundo(f),
            mundo({ x: f.x + Math.cos(a) * R, y: f.y + Math.sin(a) * R }),
            col(i % 5 === 2 ? 1 : i % 5 === 4 ? 2 : 0),
            { grosor: 0.44 },
          ),
        );
      }
    } else if (l.variante === 'red') {
      // red de triángulos que nace en el borde y se aleja de lo importante
      const paso = Math.max(7, Math.round(Math.min(w, h) / 4.2));
      const P: Vec[][] = [];
      for (let j = 0; j < 4; j++) {
        P[j] = [];
        for (let i = 0; i < 4 - (j >> 1); i++)
          P[j][i] = {
            x: E.x + sx * 5 - sx * (i * paso + ((j % 2) * paso) / 2 + entre(r, -1.4, 1.4)),
            y: E.y + sy * 5 - sy * (j * paso * 0.82 + entre(r, -1.2, 1.2)),
          };
      }
      const une = (a?: Vec, b?: Vec, k = 0) => {
        if (a && b) hebras.push(larga(mundo(a), mundo(b), col(k), { grosor: 0.42 }));
      };
      const tri: Vec[] | undefined = P[1]?.[0] && P[0]?.[1] ? [P[0][0], P[0][1], P[1][0]] : undefined;
      if (tri && H.length > 1) hebras.push(...relleno(tri.map(mundo), [col(1)], 0, { grosor: 0.5 }));
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < P[j].length; i++) {
          une(P[j][i], P[j][i + 1]);
          une(P[j][i], P[j + 1]?.[i], 0);
          une(P[j][i], P[j + 1]?.[j % 2 ? i + 1 : i - 1], H.length > 2 ? 2 : 0);
        }
    } else if (l.variante === 'orbita') {
      for (let k = 0; k < 3; k++) {
        const a0 = entre(r, 0, 6.28),
          ar = entre(r, 2.6, 4.2),
          rx = hw * entre(r, 0.82, 1.18),
          ry = hh * entre(r, 0.86, 1.24);
        hebras.push(
          ...hilvan(
            Array.from({ length: 40 }, (_, i) => {
              const a = a0 + (ar * i) / 39;
              return mundo({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
            }),
            col(k),
            3,
            2,
            0.5,
          ),
        );
      }
    } else {
      // zigzag por un lado
      const x0 = E.x + sx * 6,
        x1 = E.x - sx * Math.round(w * 0.22),
        n = Math.max(4, Math.round(h / 8));
      for (let v = 0; v < 2; v++) {
        let a = { x: v ? x1 : x0, y: -hh - 2 };
        for (let i = 1; i <= n; i++) {
          const b = { x: (i + v) % 2 ? x1 + entre(r, -2, 2) : x0 + entre(r, -2, 2), y: -hh - 2 + ((h + 4) * i) / n };
          hebras.push(larga(mundo(a), mundo(b), col(v), { grosor: 0.44 }));
          a = b;
        }
      }
    }
  } else if (l.forma === 'relleno') {
    const lado = Math.round(Math.min(w, h) * entre(r, 0.42, 0.56));
    if (l.variante === 'fleco') {
      const x0 = Math.round(sx > 0 ? hw - lado * 1.3 : -hw + 2),
        x1 = Math.round(sx > 0 ? hw - 2 : -hw + lado * 1.3),
        alto = Math.round(lado * 0.5);
      let i = 0;
      for (let x = x0; x <= x1; x++, i++) {
        const y0 = hh - alto + Math.abs(x - (x0 + x1) / 2) * 0.5;
        const c0 = col(Math.floor(i / 2));
        hebras.push(larga(mundo({ x, y: y0 }), mundo({ x, y: hh + 1 }), c0, { grosor: 0.6, alto: 0.2 }));
        if (i % 2 === 0) {
          const L = entre(r, 7, 15),
            v = entre(r, -2.4, 2.4),
            q = mundo({ x, y: hh + 1 });
          flecos.push({
            color: c0,
            puntos: [
              q,
              { x: q.x + v * 0.1, y: q.y + L * 0.3 },
              { x: q.x + v * 0.55 + entre(r, -0.5, 0.5), y: q.y + L * 0.65 },
              { x: q.x + v, y: q.y + L },
            ],
          });
        }
      }
    } else if (l.variante === 'solapa') {
      const A = { x: E.x + sx * 4, y: E.y + sy * 4 },
        B = { x: E.x - sx * lado, y: E.y + sy * 4 },
        C = { x: E.x + sx * 4, y: E.y - sy * lado },
        M = { x: E.x - sx * lado * 0.42, y: E.y - sy * lado * 0.42 };
      hebras.push(
        ...relleno([A, B, M].map(mundo), [col(0), col(1)], 1),
        ...relleno([A, M, C].map(mundo), [col(2 % H.length), col(H.length > 3 ? 3 : 1)], 0),
      );
      for (const [a, b] of [
        [B, M],
        [M, C],
        [A, M],
      ])
        hebras.push(larga(mundo(a), mundo(b), col(H.length > 1 ? H.length - 1 : 0), { grosor: 0.46, alto: 0.34 }));
    } else {
      // triángulos
      const s = lado * 0.62,
        base: Vec = { x: E.x + sx * 5, y: E.y + sy * 5 };
      const p = (i: number, j: number) => ({ x: base.x - sx * (i * s + ((j % 2) * s) / 2), y: base.y - sy * j * s * 0.86 });
      const T: Vec[][] = [
        [p(0, 0), p(1, 0), p(0, 1)],
        [p(1, 0), p(0, 1), p(1, 1)],
        [p(1, 0), p(2, 0), p(1, 1)],
        [p(0, 1), p(1, 1), p(1, 2)],
      ];
      T.forEach((t, i) =>
        hebras.push(
          ...relleno(t.map(mundo), i === 1 ? [col(1), col(0)] : [col(i)], (i % 3) as 0 | 1 | 2, { tanda: i === 1 ? 1 : 9 }),
        ),
      );
      const v = new Set<string>();
      for (const t of T)
        for (let i = 0; i < 3; i++) {
          const a = mundo(t[i]),
            b = mundo(t[(i + 1) % 3]),
            k = [a.x + ',' + a.y, b.x + ',' + b.y].sort().join('|');
          if (v.has(k)) continue;
          v.add(k);
          hebras.push(larga(a, b, col(H.length > 2 ? 2 : 0), { grosor: 0.44, alto: 0.36 }));
        }
    }
  } else if (l.bloque) {
    const b = l.bloque,
      celdas: Celda[] = [];
    b.filas.forEach((f, j) =>
      [...f].forEach((q, i) => {
        if (q !== '.') celdas.push({ x: ox + b.x + i, y: oy + b.y + j, color: b.colores[parseInt(q, 36)] ?? '#888888' });
      }),
    );
    hebras = cruces(celdas, 0.49);
  }
  return { hebras, flecos };
}

/** Dónde está lo importante de una foto, en una rejilla de 16 x 16. */
export type Mirada = { masa: Float32Array; foco: [number, number]; color: (u: number, v: number) => [number, number, number] };
export function mirar(img: CanvasImageSource): Mirada {
  const N = 16,
    G = 64;
  const c = document.createElement('canvas');
  c.width = c.height = G;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#f3efe6';
  x.fillRect(0, 0, G, G);
  x.drawImage(img, 0, 0, G, G);
  const d = x.getImageData(0, 0, G, G).data;
  const px = (i: number, j: number) => (Math.min(G - 1, Math.max(0, j)) * G + Math.min(G - 1, Math.max(0, i))) * 4;
  let b = [0, 0, 0],
    n = 0;
  for (let i = 0; i < G; i++)
    for (const k of [px(i, 0), px(i, G - 1), px(0, i), px(G - 1, i)]) {
      b[0] += d[k];
      b[1] += d[k + 1];
      b[2] += d[k + 2];
      n++;
    }
  b = b.map(v => v / n);
  const masa = new Float32Array(N * N);
  let max = 1e-6,
    sx = 0,
    sy = 0,
    s = 0;
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      const k = px(i, j),
        e = px(i + 1, j),
        f = px(i, j + 1);
      const borde = Math.abs(d[k] - d[e]) + Math.abs(d[k + 1] - d[e + 1]) + Math.abs(d[k] - d[f]) + Math.abs(d[k + 1] - d[f + 1]);
      const dif = Math.abs(d[k] - b[0]) + Math.abs(d[k + 1] - b[1]) + Math.abs(d[k + 2] - b[2]);
      const cen = Math.exp(-(((i / G - 0.5) / 0.36) ** 2 + ((j / G - 0.5) / 0.36) ** 2));
      masa[(j >> 2) * N + (i >> 2)] += (dif * 0.5 + borde) * (0.35 + 0.65 * cen);
    }
  for (const v of masa) max = Math.max(max, v);
  for (let i = 0; i < masa.length; i++) {
    masa[i] /= max;
    const q = masa[i] ** 2;
    sx += (((i % N) + 0.5) / N) * q;
    sy += ((Math.floor(i / N) + 0.5) / N) * q;
    s += q;
  }
  return {
    masa,
    foco: [sx / s, sy / s],
    color: (u, v) => {
      const k = px(Math.floor(u * G), Math.floor(v * G));
      return [d[k], d[k + 1], d[k + 2]];
    },
  };
}
const peso = (m: Mirada, a: Ancla, f = 0.45) => {
  let s = 0;
  const n = Math.round(16 * f);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) s += m.masa[(SY[a] > 0 ? 15 - j : j) * 16 + (SX[a] > 0 ? 15 - i : i)];
  return s / n / n;
};

/** Cuánto color hay en la foto: un bloque de cruces beis no dice nada. */
const viveza = (m: Mirada) => {
  const t: number[][] = [];
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 12; i++) {
      const c = m.color((i + 0.5) / 12, (j + 0.5) / 12),
        g = (c[0] + c[1] + c[2]) / 3;
      t.push(c.map(v => v - g));
    }
  const med = [0, 1, 2].map(k => t.reduce((a, c) => a + c[k], 0) / t.length);
  return t.reduce((a, c) => a + c.reduce((q, v, k) => q + Math.abs(v - med[k]), 0), 0) / t.length;
};

/** Bloque de cruces con los colores reales de la foto, reducidos a pocos hilos. */
export function bloqueDe(
  img: CanvasImageSource,
  w: number,
  h: number,
  variante: string,
  semilla: number,
  mirada: Mirada,
): NonNullable<Labor['bloque']> {
  const r = azar(semilla);
  const m = 1;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#f3efe6';
  x.fillRect(0, 0, w, h);
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, m, m, w - 2 * m, h - 2 * m);
  const d = x.getImageData(0, 0, w, h).data;
  const dentro: (i: number, j: number) => boolean = (() => {
    if (variante === 'ventanas') {
      const n = w > h * 1.2 ? 4 : w < h * 0.8 ? 2 : 3,
        hueco = Math.max(3, Math.round(w * 0.06)),
        lado = Math.max(6, Math.floor((w - hueco * (n - 1) + 4) / n));
      const alto = Math.min(lado, Math.round(h * 0.3));
      let mejor = 0,
        mv = -9;
      for (let y = 2; y + alto < h - 1; y += 2) {
        let s = 0;
        for (let j = y; j < y + alto; j += 2)
          for (let i = 0; i < w; i += 3) s += mirada.masa[Math.floor((j / h) * 16) * 16 + Math.floor((i / w) * 16)];
        s /= (alto * w) / 6;
        const v = -Math.abs(s - 0.38);
        if (v > mv) {
          mv = v;
          mejor = y;
        }
      }
      return (i, j) =>
        j >= mejor && j < mejor + alto && (i + 2) % (lado + hueco) < lado && Math.floor((i + 2) / (lado + hueco)) < n;
    }
    if (variante === 'diagonal') {
      const izq = mirada.foco[0] > 0.5,
        aba = r() < 0.7;
      return (i, j) => {
        const u = (izq ? i : w - 1 - i) / w,
          v = (aba ? h - 1 - j : j) / h;
        return u + v < 0.62;
      };
    }
    if (variante === 'orilla') {
      const izq = mirada.foco[0] > 0.5,
        a = Math.round(w * entre(r, 0.22, 0.32));
      return (i, j) => {
        const q = izq ? i : w - 1 - i;
        return q < a + Math.round(Math.sin(j * 0.7) * 0.6);
      };
    }
    const aba = mirada.foco[1] < 0.56,
      a = Math.round(h * entre(r, 0.24, 0.34));
    return (_i, j) => (aba ? h - 1 - j : j) < a; // banda
  })();
  const cel: { i: number; j: number; c: number[] }[] = [];
  const S = 2;
  for (let j = -S; j < h + S; j++)
    for (let i = -S; i < w + S; i++) {
      const ci = Math.min(w - m - 1, Math.max(m, i)),
        cj = Math.min(h - m - 1, Math.max(m, j));
      const fuera = i < 0 || j < 0 || i >= w || j >= h;
      let si = dentro(i, j);
      if (fuera && si) si = r() < 0.8;
      // el borde se deshace en cruces sueltas
      if (
        !si &&
        variante !== 'ventanas' &&
        !fuera &&
        r() < 0.16 &&
        (dentro(i - 2, j) || dentro(i + 2, j) || dentro(i, j - 2) || dentro(i, j + 2))
      )
        si = true;
      if (
        !si &&
        variante !== 'ventanas' &&
        !fuera &&
        r() < 0.045 &&
        (dentro(i - 5, j) || dentro(i + 5, j) || dentro(i, j - 5) || dentro(i, j + 5))
      )
        si = true;
      if (!si) continue;
      const k = (cj * w + ci) * 4;
      const g = (d[k] + d[k + 1] + d[k + 2]) / 3;
      cel.push({ i, j, c: [0, 1, 2].map(q => Math.max(18, Math.min(246, g + (d[k + q] - g) * 1.3))) });
    }
  // pocos hilos: agrupa los colores
  const K = Math.min(14, Math.max(2, cel.length));
  let cen: number[][] = [cel[0]?.c ?? [128, 128, 128]];
  const dist = (a: number[], b: number[]) => {
    const q = (a[0] + b[0]) / 512;
    return (2 + q) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (3 - q) * (a[2] - b[2]) ** 2;
  };
  while (cen.length < K) {
    let mx = -1,
      mi = 0;
    cel.forEach((p, i) => {
      const v = Math.min(...cen.map(q => dist(p.c, q)));
      if (v > mx) {
        mx = v;
        mi = i;
      }
    });
    if (mx < 500) break;
    cen.push(cel[mi].c);
  }
  const de = new Int16Array(cel.length);
  for (let it = 0; it < 7; it++) {
    cel.forEach((p, i) => {
      let b = 0,
        bv = Infinity;
      cen.forEach((q, k) => {
        const v = dist(p.c, q);
        if (v < bv) {
          bv = v;
          b = k;
        }
      });
      de[i] = b;
    });
    cen = cen.map((q, k) => {
      const s = [0, 0, 0];
      let n = 0;
      cel.forEach((p, i) => {
        if (de[i] === k) {
          n++;
          s[0] += p.c[0];
          s[1] += p.c[1];
          s[2] += p.c[2];
        }
      });
      return n ? s.map(v => v / n) : q;
    });
  }
  const reja = new Map<string, number>();
  cel.forEach((p, i) => reja.set(p.i + ',' + p.j, de[i])); // quita motas sueltas
  for (const p of cel) {
    const v = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]
      .map(([a, b]) => reja.get(p.i + a + ',' + (p.j + b)))
      .filter(q => q !== undefined) as number[];
    const yo = reja.get(p.i + ',' + p.j)!;
    if (v.length > 2 && !v.includes(yo)) {
      const cu = new Map<number, number>();
      v.forEach(q => cu.set(q, (cu.get(q) ?? 0) + 1));
      const [q, n] = [...cu].sort((a, b) => b[1] - a[1])[0];
      if (n > 1) reja.set(p.i + ',' + p.j, q);
    }
  }
  const x0 = Math.min(...cel.map(p => p.i)),
    y0 = Math.min(...cel.map(p => p.j)),
    x1 = Math.max(...cel.map(p => p.i)),
    y1 = Math.max(...cel.map(p => p.j));
  const filas: string[] = [];
  for (let j = y0; j <= y1; j++) {
    let f = '';
    for (let i = x0; i <= x1; i++) {
      const q = reja.get(i + ',' + j);
      f += q === undefined ? '.' : q.toString(36);
    }
    filas.push(f);
  }
  return {
    x: x0 - Math.floor(w / 2),
    y: y0 - Math.floor(h / 2),
    colores: cen.map(q => '#' + q.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')),
    filas,
  };
}

/** Tres propuestas, cada una con una forma de coser distinta. */
export function proponer(
  c: Cosa,
  img: CanvasImageSource | undefined,
  tanda: number,
  propios: Motivo[],
  usados: string[] = [],
): Labor[] {
  const r = azar((parseInt(c.id.slice(-5), 36) || 1) * 31 + tanda * 977);
  const semilla = () => Math.floor(r() * 1e9);
  const anclas: Ancla[] = c.foto ? ['ai', 'ad', 'bi', 'bd'] : ['bi', 'bd']; // en una ficha, el nombre va escrito arriba
  const mir = img && mirar(img);
  const orden = mir ? [...anclas].sort((a, b) => peso(mir, a) - peso(mir, b)) : [...anclas].sort(() => r() - 0.5);
  const ancla = (k: number) => orden[k % orden.length];
  const w = c.lugar.ancho,
    h = altoDe(c, w);
  const temas = CATEGORIAS.find(k => k.id === c.categoria)?.temas ?? ['estrella', 'flor'];
  const texto = (c.nombre + ' ' + c.etiquetas.join(' '))
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const cabe = (m: Motivo) => m.filas[0].length <= w * 0.62 && m.filas.length <= h * 0.85;
  const todos = [...propios, ...MOTIVOS].filter(cabe);
  const directos = todos.filter(m =>
    m.nombre
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\s+/)
      .some(p => p.length > 3 && texto.includes(p.replace(/(es|s)$/, ''))),
  );
  let tema = todos.filter(m => m.temas.some(t => temas.includes(t)));
  const nuevos = tema.filter(m => !usados.includes(m.id));
  if (nuevos.length) tema = nuevos;
  if (!tema.length) tema = todos.length ? todos : MOTIVOS;
  const cruz = (k: number): Labor => ({
    forma: 'cruz',
    variante: r() < 0.35 && h > 24 ? 'lado' : 'esquina',
    ancla: ancla(k),
    semilla: semilla(),
    motivo: (tanda === 0 && directos.length ? elige(r, directos) : elige(r, tema)).id,
    cenefa: r() < 0.42 && w > 26 ? elige(r, CENEFAS).id : undefined,
  });
  const hebra = (k: number): Labor => ({
    forma: 'hebra',
    variante: elige(r, ['rayos', 'red', 'orbita', 'zigzag', 'rayos']),
    ancla: ancla(k),
    semilla: semilla(),
    foco: mir?.foco ?? [0.5, 0.5],
  });
  const rell = (k: number): Labor => ({
    forma: 'relleno',
    variante: elige(r, ['triangulos', 'fleco', 'solapa']),
    ancla: ancla(k),
    semilla: semilla(),
  });
  const linea = (k: number): Labor => {
    const caben = TRAZOS.filter(q => medidaTrazo(q, w, h) >= 0.82),
      t = caben.filter(q => q.temas.some(z => temas.includes(z)));
    return {
      forma: 'linea',
      variante: 'borde',
      ancla: ancla(k),
      semilla: semilla(),
      simbolo: elige(r, t.length ? t : caben.length ? caben : [TRAZOS.find(q => q.id === 'l-corazones')!]).id,
    };
  };
  const letras = (k: number): Labor => ({
    forma: 'letras',
    variante: 'bordes',
    ancla: ancla(k),
    semilla: semilla(),
    texto: elige(r, FRASES),
  });
  const bloq = (): Labor => {
    const s = semilla(),
      v = elige(r, w > 22 ? ['ventanas', 'banda', 'diagonal', 'orilla'] : ['banda', 'orilla']);
    return { forma: 'bloque', variante: v, ancla: ancla(0), semilla: s, bloque: bloqueDe(img!, w, h, v, s, mir!) };
  };
  const menu: Record<Forma, (k: number) => Labor> = {
    nada: k => ({ forma: 'nada', variante: '', ancla: ancla(k), semilla: semilla() }),
    cruz,
    letras,
    linea,
    hebra,
    relleno: rell,
    bloque: bloq,
  }; // manda el punto de cruz: hebras y rellenos solo asoman de vez en cuando
  const ruedas: Forma[][] = [
    ['cruz', 'nada', 'bloque'],
    ['linea', 'cruz', 'letras'],
    ['nada', 'linea', 'cruz'],
    ['bloque', 'letras', 'hebra'],
    ['cruz', 'nada', 'relleno'],
  ];
  const viva = mir ? viveza(mir) : 0;
  const formas = ruedas[tanda % ruedas.length].map(f =>
    f === 'nada' && c.tratamiento === 'recorte' // sin esquinas de papel no hay dónde dar las cruces que la sujetan
      ? ('cruz' as const)
      : f === 'bloque' && (viva < 24 || c.tratamiento === 'recorte')
        ? img
          ? ('linea' as const)
          : ('cruz' as const)
        : f,
  );
  return formas.map((f, k) => menu[f](k));
}

/** Como mucho dos materiales, y con una función: el precio en una etiqueta, la nota en un papel, la categoría en el retal. */
export function materialesPara(c: Cosa): Material[] {
  const r = azar((parseInt(c.id.slice(-5), 36) || 7) * 13 + 5);
  const cat = CATEGORIAS.find(k => k.id === c.categoria) ?? CATEGORIAS[CATEGORIAS.length - 1];
  const o: Material[] = [];
  const base = r();
  if (c.tratamiento !== 'recorte' && base < 0.52) {
    const tela = elige(r, cat.tela);
    o.push({ tipo: 'retal', tela, corte: cat.corte, tinte: tela === 'fieltro' ? (cat.tinte ?? '#8a7a5a') : undefined });
  } else if (base < 0.8)
    o.push({ tipo: 'papel', papel: elige(r, ['milimetrado', 'patron', 'recorte', 'kraft', 'vegetal', 'sobre'] as const) });
  if (c.nota && r() < 0.8) o.push({ tipo: 'nota' });
  else if (c.precio !== undefined && r() < 0.72)
    o.push(
      c.estado === 'comprado' || r() < 0.16
        ? { tipo: 'ticket' }
        : { tipo: 'etiqueta', tono: elige(r, ['kraft', 'kraft', 'blanca', 'roja'] as const) },
    );
  else {
    const q = r();
    o.push(
      q < 0.3
        ? { tipo: 'alfiler', cual: elige(r, ['alfiler-1', 'alfiler-2', 'alfiler-3']) }
        : q < 0.5
          ? { tipo: 'imperdible', cual: elige(r, ['imperdible-1', 'imperdible-2']) }
          : q < 0.82
            ? {
                tipo: 'boton',
                cual: elige(r, [
                  'boton-nacar',
                  'boton-madera',
                  'boton-negro',
                  'boton-rojo',
                  'boton-carey',
                  'boton-azul',
                  'boton-laton',
                ]),
              }
            : { tipo: 'cinta', cual: 'algodon' },
    );
  }
  return o.slice(0, 2);
}
