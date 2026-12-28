// De un trazo de pluma a cuadraditos de la rejilla. Lo usan las letras y los dibujos de línea.
export type Trazo = { p: number[]; recto?: boolean };
type P = [number, number];

/** Curva suave que pasa por todos los puntos. */
export function curva(p: number[], recto = false): P[] {
  const q: P[] = [];
  for (let i = 0; i < p.length; i += 2) q.push([p[i], p[i + 1]]);
  if (q.length < 2) return q;
  const cerrada = q.length > 3 && q[0][0] === q[q.length - 1][0] && q[0][1] === q[q.length - 1][1];
  const n = q.length,
    o: P[] = [];
  for (let i = 0; i < n - 1; i++) {
    const b = q[i],
      c = q[i + 1],
      a = i ? q[i - 1] : cerrada ? q[n - 2] : b,
      d = i + 2 < n ? q[i + 2] : cerrada ? q[1] : c;
    for (let k = 0; k < 40; k++) {
      const t = k / 40,
        t2 = t * t,
        t3 = t2 * t;
      const f = (j: 0 | 1) =>
        recto
          ? b[j] + (c[j] - b[j]) * t
          : 0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      o.push([f(0), f(1)]);
    }
  }
  o.push(q[n - 1]);
  return o;
}

/** Recorre la curva y apunta las celdas, sin esquinas de más. `grueso`: las bajadas van dobles, como con plumilla. */
export function puntear(pts: P[], poner: (x: number, y: number) => void, grueso = false) {
  const c: P[] = [];
  for (const [x, y] of pts) {
    const a: P = [Math.round(x), Math.round(y)],
      u = c[c.length - 1];
    if (u && u[0] === a[0] && u[1] === a[1]) continue;
    if (u) {
      const n = Math.max(Math.abs(a[0] - u[0]), Math.abs(a[1] - u[1]));
      for (let k = 1; k < n; k++)
        c.push([Math.round(u[0] + ((a[0] - u[0]) * k) / n), Math.round(u[1] + ((a[1] - u[1]) * k) / n)]);
    }
    c.push(a);
  }
  for (let i = 1; i < c.length - 1; i++) {
    const a = c[i - 1],
      b = c[i],
      d = c[i + 1];
    if (Math.abs(a[0] - d[0]) === 1 && Math.abs(a[1] - d[1]) === 1 && (b[0] === a[0] || b[1] === a[1])) c.splice(i--, 1);
  }
  c.forEach((b, i) => {
    poner(b[0], b[1]);
    if (grueso) {
      const d = c[Math.min(c.length - 1, i + 2)],
        a = c[Math.max(0, i - 2)];
      if (d[1] - a[1] >= 3) poner(b[0] + 1, b[1]);
    }
  });
}

/** Celdas sueltas a filas de texto, el mismo formato que los motivos. */
export function aFilas(cel: Map<string, string>): { filas: string[]; x: number; y: number } {
  const k = [...cel.keys()].map(s => s.split(',').map(Number));
  if (!k.length) return { filas: ['.'], x: 0, y: 0 };
  const x0 = Math.min(...k.map(p => p[0])),
    x1 = Math.max(...k.map(p => p[0])),
    y0 = Math.min(...k.map(p => p[1])),
    y1 = Math.max(...k.map(p => p[1]));
  const filas: string[] = [];
  for (let y = y0; y <= y1; y++) {
    let f = '';
    for (let x = x0; x <= x1; x++) f += cel.get(x + ',' + y) ?? '.';
    filas.push(f);
  }
  return { filas, x: x0, y: y0 };
}
