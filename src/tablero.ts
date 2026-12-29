// De cada cosa guardada a lo que se ve en la tela, y la animación de cosido.
import type { Capa, Curva, Hebra, Hilos, Lienzo, Objeto, Rect, Vec } from './motor/lienzo';
import { agujeros, cruces, type Celda } from './bordado/puntadas';
import { labrar, TRAZOS } from './bordado/composicion';
import { palabra } from './bordado/letras';
import { enCruces } from './bordado/simbolos';
import { azar, entre, semillaDe } from './bordado/semilla';
import { hex } from './bordado/hilos';
import type { Motivo } from './bordado/motivos';
import * as E from './materiales/estampas';
import { copia } from './materiales/copia';
import * as M from './materiales/papeles';
import { altoDe, dinero, fecha, type Bordado, type Cosa } from './datos/tipos';
import type { Imagen } from './foto/tratamiento';

export type PideFoto = (id: string) => Promise<Imagen>;
const piezaDe = (
  e: { estampa: import('./motor/lienzo').Estampa; w: number; h: number },
  x: number,
  y: number,
  giro = 0,
  alto = 0.12,
  canto = 0.06,
  esquinas?: [number, number, number, number],
): Capa => ({ t: 'pieza', estampa: e.estampa, w: e.w, h: e.h, x, y, giro, alto, canto, esquinas });

const SX = { ai: -1, ad: 1, bi: -1, bd: 1 },
  SY = { ai: -1, ad: -1, bi: 1, bd: 1 };
/** Cuánto está cosido de lo que «lo quiero». */
export const A_MEDIAS = 0.87;
export type Montada = Objeto & { cosa: Cosa; rect: Rect; bordado?: Hilos; total: number; puesta: number; nAguj: number };

/** El hilo que sobra: baja desde la última puntada, sale de la foto y se enrosca. */
function sobrante(fin: Vec, c: Cosa, h: number, color: string, r: () => number): Curva {
  const lado = fin.x < c.lugar.x ? -1 : 1,
    borde = c.lugar.x + (lado * c.lugar.ancho) / 2;
  void h;
  const x1 = lado > 0 ? Math.max(fin.x + 3, Math.min(fin.x + 9, borde + 2)) : Math.min(fin.x - 3, Math.max(fin.x - 9, borde - 2)),
    y1 = fin.y + entre(r, 5, 8),
    R = entre(r, 2, 3);
  const p: Vec[] = [
    fin,
    { x: fin.x + lado, y: fin.y + (y1 - fin.y) * 0.4 },
    { x: x1 - lado, y: fin.y + (y1 - fin.y) * 0.75 },
    { x: x1, y: y1 },
  ];
  const cx = x1,
    cy = y1 + R,
    modo = r();
  // tres caídas distintas: con lazada, en ese y casi recta
  if (modo < 0.3)
    for (let k = 1; k <= 5; k++) {
      const a = -Math.PI / 2 + lado * k * 1.12;
      p.push({ x: cx + Math.cos(a) * R + lado * k * 0.4, y: cy + Math.sin(a) * R * 0.85 });
    }
  else if (modo < 0.7) p.push({ x: x1 + lado * 2.6, y: y1 + 1.6 }, { x: x1 + lado * 1.2, y: y1 + 3.6 });
  else p.push({ x: x1 + lado * 1.8, y: y1 + 2.4 });
  p.push(
    { x: cx + lado * (R + 3), y: cy + R * 0.5 + (modo < 0.3 ? 0 : 1.5) },
    { x: cx + lado * (R + 5), y: cy + R + (modo < 0.3 ? 0 : 1.5) },
  );
  // la aguja sigue el rumbo del hilo; su ojo queda en la punta
  const k = lado > 0 ? 1 : 7;
  const t = 9,
    d = t * 0.3;
  return {
    t: 'curva',
    puntos: p,
    color,
    grosor: 0.4,
    alto: 0.14,
    blanda: true,
    aguja: piezaDe(E.pieza('aguja-' + k, t), lado * d, d, 0, 0.2, 0) as never,
  };
}

export function montar(c: Cosa, pide: PideFoto, propios: Motivo[]): Montada {
  const { x, y, ancho: w, giro, z } = c.lugar,
    h = altoDe(c, w),
    r = azar(semillaDe(c.id));
  const sx = SX[c.labor.ancla],
    sy = SY[c.labor.ancla];
  const capas: Capa[] = [],
    color = hex(c.hilos[0] ?? 'rojo');
  const rect: Rect = { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 };
  const cs = Math.cos(giro),
    sn = Math.sin(giro);
  const enFoto = (px: number, py: number) => {
    const dx = px - x,
      dy = py - y,
      u = dx * cs + dy * sn,
      v = -dx * sn + dy * cs;
    return Math.abs(u) < w / 2 && Math.abs(v) < h / 2;
  };
  const de = (u: number, v: number): Vec => ({ x: x + u * cs - v * sn, y: y + u * sn + v * cs });
  const L = labrar(c, propios);
  const base = { id: c.id, z, cosa: c, rect, total: L.hebras.length };
  const cierra = (o: Omit<Montada, 'caja'>): Montada => {
    const b = { ...rect };
    const mete = (a: number, e: number, m = 2) => {
      b.x0 = Math.min(b.x0, a - m);
      b.x1 = Math.max(b.x1, a + m);
      b.y0 = Math.min(b.y0, e - m);
      b.y1 = Math.max(b.y1, e + m);
    };
    for (const k of o.capas) {
      if (k.t === 'pieza') mete(k.x, k.y, Math.hypot(k.w, k.h) / 2 + 1);
      else if (k.t === 'curva') k.puntos.forEach(p => mete(p.x, p.y, 13));
      else
        k.hebras.forEach(q => {
          mete(q.x0, q.y0);
          mete(q.x1, q.y1);
        });
    }
    return { ...o, caja: b };
  };
  if (c.estado === 'descosido') {
    const ag = agujeros(L.hebras, () => 'tela');
    capas.push(piezaDe(marca(c.id, w, h), x, y, giro, 0, 0), { t: 'hilos', hebras: ag });
    return cierra({ ...base, capas, puesta: 0, nAguj: ag.length, bordado: capas[1] as Hilos });
  }
  const sujeta: Hebra[] = [];
  const cruz = (p: Vec, col = color) => {
    sujeta.push(...cruces([{ x: Math.floor(p.x), y: Math.floor(p.y), color: col }], 0.47));
  };
  // debajo: retal o papel, asomando por el lado contrario al bordado
  for (const m of c.materiales) {
    const g = giro + entre(r, -0.11, 0.11),
      dx = -sx * w * entre(r, 0.1, 0.19),
      dy = -sy * h * entre(r, 0.1, 0.2);
    const W = Math.round(w * entre(r, 0.72, 0.92)),
      H = Math.round(h * entre(r, 0.74, 0.95));
    if (m.tipo === 'retal')
      capas.push(piezaDe(M.retal(c.id, m.tela as M.Tela, W, H, m.corte, m.tinte), x + dx, y + dy, g, 0.13, 0.1));
    if (m.tipo === 'papel')
      capas.push(
        piezaDe(
          m.papel === 'sobre' ? M.sobre(c.id, W, Math.round(W * 0.62)) : M.papel(c.id, m.papel, W, H),
          x + dx,
          y + dy,
          g,
          0.1,
          0.05,
        ),
      );
  }
  const alza: [number, number, number, number] = [0, 0, 0, 0];
  if (r() < 0.75)
    alza[
      [
        [2, 1],
        [3, 0],
      ][sx > 0 ? 1 : 0][sy > 0 ? 1 : 0]
    ] = entre(r, 0.7, 1.4);
  if (c.foto) {
    const rec = c.tratamiento === 'recorte' && c.recorte;
    const id = rec ? c.recorte!.id : c.foto.id;
    const k = `foto:${id}:${w}x${h}`;
    capas.push(
      rec
        ? piezaDe(
            E.recorte(k, () => pide(id), w, h, 'color'),
            x,
            y,
            giro,
            0.2,
            0.03,
          )
        : piezaDe(
            copia(id, () => pide(id), w, h, c.tratamiento === 'bn-color' ? 'bn' : c.tratamiento),
            x,
            y,
            giro,
            0.14,
            0.07,
            alza,
          ),
    );
  } else capas.push(piezaDe(M.papel(c.id, 'liso', w, h, c.nombre, true), x, y, giro, 0.14, 0.06, alza));
  // las esquinas libres también van cosidas; sin bordado, son ellas las que cuentan el estado
  const sinNada = c.labor.forma === 'nada';
  if (sinNada)
    for (const [a, b] of [
      [-1, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
    ].slice(0, c.estado === 'comprado' ? 4 : 2)) {
      const p = de(a * (w / 2 - 1.5), b * (h / 2 - 1.5));
      L.hebras.push(...cruces([{ x: Math.floor(p.x), y: Math.floor(p.y), color }], 0.47));
    }
  else if (!(c.tratamiento === 'recorte' && c.recorte)) {
    cruz(de(-sx * (w / 2 - 1.6), -sy * (h / 2 - 1.6)));
    if (w > 30) cruz(de(-sx * (w / 2 - 1.6), sy * (h / 2 - 1.6)));
  }
  for (const m of c.materiales) {
    if (m.tipo === 'nota' && c.nota) {
      const nw = Math.round(Math.min(20, Math.max(12, 8 + Math.sqrt(c.nota.length) * 1.3))),
        nh = Math.round(nw * 0.62),
        p = de(-sx * (w / 2 - nw * 0.12), -sy * (h / 2 - nh * 0.1));
      capas.push(
        piezaDe(M.papel(c.id + 'n', 'liso', nw, nh, c.nota), p.x, p.y, entre(r, -0.12, 0.12), 0.13, 0.05, [0, 0, 0.7, 0]),
      );
      cruz({ x: p.x, y: p.y - nh / 2 + 0.6 });
    }
    if (m.tipo === 'ticket') {
      const p = de(-sx * (w / 2 + 2), -sy * (h / 2 - 9));
      capas.push(
        piezaDe(
          M.ticket(c.id, {
            tienda: c.tienda,
            nombre: c.nombre,
            precio: dinero(c.precio, c.moneda),
            fecha: fecha(c.comprada ?? c.creada),
          }),
          p.x,
          p.y,
          entre(r, -0.16, 0.16),
          0.13,
          0.05,
          [0, 0, 1, 0],
        ),
      );
      cruz({ x: p.x, y: p.y - 7.9 });
    }
    if (m.tipo === 'etiqueta' && c.precio !== undefined) {
      const k = c.tratamiento === 'recorte' ? 0.56 : 1, // en una silueta, la esquina está en el aire
        p = de(-sx * (w / 2 - 1.8) * k, sy * (h / 2 - 1.8) * k),
        e = M.etiqueta(c.id, dinero(c.precio, c.moneda), m.tono),
        izq = -sx < 0,
        a = izq ? Math.PI - 0.5 : 0.5,
        L0 = 5.4,
        q = { x: p.x + Math.cos(a) * L0, y: p.y + Math.sin(a) * L0 };
      const g = izq ? Math.PI - 0.42 : 0.42;
      capas.push({
        t: 'curva',
        puntos: [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + 1.2 }, q],
        color: '#e9dfc8',
        grosor: 0.17,
        alto: 0.1,
      });
      const f = izq ? -0.42 : 0.42;
      const med = e.w / 2 - 1.4;
      capas.push({
        ...(piezaDe(
          e,
          q.x + Math.cos(f + (izq ? Math.PI : 0)) * med * (izq ? 1 : 1),
          q.y + Math.abs(Math.sin(g)) * med,
          f,
          0.24,
          0.07,
        ) as Extract<Capa, { t: 'pieza' }>),
        cuelga: 0,
      });
    }
    if (m.tipo === 'boton') {
      const p = de(-sx * (w / 2 - 2.2), -sy * (h / 2 - 2));
      capas.push(piezaDe(E.pieza(m.cual, entre(r, 4, 5.6)), p.x, p.y, entre(r, -0.6, 0.6), 0.22, 0));
    }
    if (m.tipo === 'alfiler') {
      const p = de(0, -h / 2 + 2.5);
      capas.push(piezaDe(E.pieza(m.cual, 9), p.x + 2.5, p.y + 2, 0, 0.3, 0));
    }
    if (m.tipo === 'imperdible') {
      const p = de(-sx * (w / 2 - 1), -sy * h * 0.22);
      capas.push(piezaDe(E.pieza(m.cual, 11), p.x, p.y, 0, 0.16, 0));
    }
    if (m.tipo === 'cinta') {
      const p = de(-sx * w * 0.22, -h / 2 + 0.4);
      capas.push(piezaDe(M.cinta(c.id, 11), p.x, p.y, giro + entre(r, -0.12, 0.12), 0.06, 0.04));
    }
  }
  capas.push({ t: 'hilos', hebras: [...agujeros(sujeta, () => 'papel'), ...sujeta] });
  const puesta = c.estado === 'comprado' || sinNada ? L.hebras.length : Math.max(1, Math.floor(L.hebras.length * A_MEDIAS));
  const ag = agujeros(L.hebras, (a, b) => (enFoto(a, b) ? 'papel' : 'tela'));
  const bordado: Hilos = { t: 'hilos', hebras: [...ag, ...L.hebras], cosidas: ag.length + puesta };
  capas.push(bordado);
  if (c.estado === 'comprado')
    L.flecos.forEach(f => capas.push({ t: 'curva', puntos: f.puntos, color: f.color, grosor: 0.3, alto: 0.12, blanda: true }));
  else if (sinNada) {
    const u = L.hebras[puesta - 1];
    const s = u.x1 > x ? 1 : -1;
    capas.push({
      t: 'curva',
      puntos: [
        { x: u.x1, y: u.y1 },
        { x: u.x1 + s * 1.4, y: u.y1 + 1.6 },
        { x: u.x1 + s * 0.8, y: u.y1 + 3.6 },
        { x: u.x1 + s * 2.4, y: u.y1 + 5 },
      ],
      color,
      grosor: 0.36,
      alto: 0.12,
      blanda: true,
    });
  } else {
    const u = L.hebras[puesta - 1];
    capas.push(sobrante({ x: u.x1, y: u.y1 }, c, h, u.color, r));
  }
  return cierra({ ...base, capas, bordado, puesta, nAguj: ag.length, total: L.hebras.length });
}
/** Las hebras de un bordado grande. */
export const hebrasDe = (b: Bordado, propios: Motivo[]): Hebra[] => {
  void propios;
  const h = b.hilos.map(hex);
  if (b.forma === 'linea')
    return enCruces(TRAZOS.find(s => s.id === b.simbolo) ?? TRAZOS[0], b.x, b.y, h, b.escala, b.volteaX, b.volteaY);
  const cel: Celda[] = [];
  let x = 0;
  (b.texto ?? '').split(' ').forEach((t, i) => {
    const f = palabra(t, b.escala);
    f.forEach((q, j) =>
      [...q].forEach((c, k) => {
        if (c !== '.')
          cel.push({ x: b.x + x + k, y: b.y + j + (i % 2 ? Math.round(b.escala * 0.9) : 0), color: h[i % h.length] });
      }),
    );
    x += f[0].length + Math.round(b.escala * 0.5);
  });
  return cruces(cel, 0.47);
};
/** Un bordado grande se va terminando según se compran las cosas que une. */
export function montarBordado(b: Bordado, cosas: Cosa[], propios: Motivo[], fijo?: number): Montada {
  const hs = hebrasDe(b, propios),
    une = cosas.filter(c => b.une.includes(c.id)),
    hechas = une.filter(c => c.estado === 'comprado').length,
    parte =
      fijo ??
      (une.length && hechas === une.length
        ? 1
        : (b.forma === 'letras' ? 0.93 : 0.88) + (0.07 * hechas) / Math.max(1, une.length)),
    puesta = Math.max(2, Math.floor(hs.length * parte));
  const en = (x: number, y: number) =>
    cosas.some(
      c =>
        c.estado !== 'descosido' &&
        Math.abs(x - c.lugar.x) < c.lugar.ancho / 2 &&
        Math.abs(y - c.lugar.y) < altoDe(c, c.lugar.ancho) / 2,
    );
  const ag = agujeros(hs, (x, y) => (en(x, y) ? 'papel' : 'tela'));
  const rect: Rect = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
  for (const s of hs) {
    rect.x0 = Math.min(rect.x0, s.x0);
    rect.x1 = Math.max(rect.x1, s.x1);
    rect.y0 = Math.min(rect.y0, s.y0);
    rect.y1 = Math.max(rect.y1, s.y1);
  }
  const bordado: Hilos = { t: 'hilos', hebras: [...ag, ...hs], cosidas: ag.length + puesta };
  const capas: Capa[] = [bordado];
  if (parte < 1) {
    const u = hs[puesta - 1];
    capas.push(
      sobrante(
        { x: u.x1, y: u.y1 },
        { lugar: { x: (rect.x0 + rect.x1) / 2, ancho: rect.x1 - rect.x0 } } as Cosa,
        0,
        u.color,
        azar(semillaDe(b.id)),
      ),
    );
  }
  return {
    id: b.id,
    z: b.z,
    cosa: null as never,
    rect,
    capas,
    bordado,
    puesta,
    nAguj: ag.length,
    total: hs.length,
    caja: { x0: rect.x0 - 18, y0: rect.y0 - 3, x1: rect.x1 + 18, y1: rect.y1 + 24 },
  };
}
/** La sombra clara que deja una foto que estuvo ahí. */
const marca = (id: string, w: number, h: number) =>
  E.estampa(
    `marca:${w}x${h}:${id}`,
    w,
    h,
    x => {
      x.filter = 'blur(2px)';
      x.fillStyle = 'rgba(255,251,238,.30)';
      x.fillRect(0.4, 0.4, w - 0.8, h - 0.8);
      x.filter = 'none';
      x.strokeStyle = 'rgba(96,74,44,.16)';
      x.lineWidth = 0.3;
      x.strokeRect(0.3, 0.3, w - 0.6, h - 0.6);
    },
    256,
  );

/** La cosa que hay bajo el dedo. */
export function busca(os: Montada[], p: Vec): Montada | undefined {
  for (let i = os.length - 1; i >= 0; i--) {
    const o = os[i],
      c = o.cosa;
    if (!c) continue;
    const dx = p.x - c.lugar.x,
      dy = p.y - c.lugar.y,
      cs = Math.cos(c.lugar.giro),
      sn = Math.sin(c.lugar.giro);
    if (
      Math.abs(dx * cs + dy * sn) <= (o.rect.x1 - o.rect.x0) / 2 + 1 &&
      Math.abs(-dx * sn + dy * cs) <= (o.rect.y1 - o.rect.y0) / 2 + 1
    )
      return o;
  }
  return undefined;
}

export function tamano(c: Pick<Cosa, 'foto' | 'recorte' | 'tratamiento'>, semilla: number): number {
  const r = azar(semilla ^ 91),
    k = r();
  if (!c.foto) return Math.round(entre(r, 24, 31)); // solo una idea: una ficha pequeña de papel
  const area = k < 0.26 ? entre(r, 520, 800) : k < 0.8 ? entre(r, 1250, 2000) : entre(r, 2900, 4300);
  const p = altoDe(c, 1000) / 1000;
  return Math.max(18, Math.min(92, Math.round(Math.sqrt(area / Math.min(2.6, Math.max(0.38, p))))));
}

export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Cose (o descose) puntada a puntada. Devuelve una función para saltarla. */
export function coser(
  l: Lienzo,
  o: Montada,
  de: number,
  a: number,
  acaba: () => void,
  op: { posar?: boolean; segundos?: number } = {},
): () => void {
  const b = o.bordado!,
    n = o.nAguj,
    atras = a < de,
    N = Math.abs(a - de);
  let listo = false;
  const fuera = o.capas.filter(c => c.t === 'curva' && (c as Curva).blanda);
  if (fuera.length) o.capas = o.capas.filter(c => !fuera.includes(c));
  b.cosidas = n + de;
  const ult = b.hebras[n + Math.max(0, de - 1)] ?? b.hebras[n];
  const pos = { x: ult.x0, y: ult.y0, z: 2 };
  const aguja: Objeto = { id: '_aguja', z: 1e9, caja: { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 }, capas: [] };
  const cola: Vec[] = [];
  let paso: (dt: number) => boolean = () => false;
  const termina = () => {
    if (listo) return;
    listo = true;
    l.tareas.delete(paso);
    l.objetos = l.objetos.filter(q => q !== aguja);
    l.soltar(aguja);
    for (let i = 0; i < b.hebras.length - n; i++) l.avance(b, n + i, 1);
    b.cosidas = n + a;
    o.mueve = undefined;
    o.opaco = 1;
    if (!atras) o.capas = [...o.capas, ...fuera];
    acaba();
    l.pedir();
  };
  if (quieto() || !N) {
    termina();
    return termina;
  }
  l.objetos = [...l.objetos, aguja];
  const T = op.segundos ?? 3.1,
    posa = op.posar ? 0.55 : 0;
  let t = 0,
    hecho = -1;
  if (posa) o.mueve = { x: 0, y: 0, alza: 1 };
  // empieza despacio para que se vea cada diagonal, corre, y remata despacio
  const ritmo = (u: number) => {
    const k = Math.min(10, N * 0.3) / N;
    return u < 0.3
      ? k * (u / 0.3)
      : u < 0.88
        ? k + (1 - (2 * k) / 2 - k * 0.5) * (v => v * v * (3 - 2 * v))((u - 0.3) / 0.58)
        : 1 - k * 0.5 + k * 0.5 * ((u - 0.88) / 0.12);
  };
  paso = (dt: number): boolean => {
    if (listo) return false;
    t += dt;
    if (t < posa) {
      const u = t / posa;
      o.mueve = { x: 0, y: 0, alza: (1 - u) ** 2 };
      o.opaco = Math.min(1, u * 3);
      return true;
    }
    if (posa) o.mueve = undefined;
    const u = Math.min(1, (t - posa) / T),
      v = Math.min(N, Math.max(0, ritmo(u) * N)),
      i = Math.min(N - 1, Math.floor(v)),
      f = v - i;
    const idx = atras ? de - 1 - i : de + i,
      s = b.hebras[n + idx];
    if (hecho !== i) {
      for (let k = Math.max(0, hecho); k < i; k++) l.avance(b, n + (atras ? de - 1 - k : de + k), atras ? 0 : 1);
      hecho = i;
    }
    l.avance(b, n + idx, atras ? 1 - f : f);
    b.cosidas = n + (atras ? de : de + i + 1);
    const q = atras ? 1 - f : f,
      tx = s.x0 + (s.x1 - s.x0) * q,
      ty = s.y0 + (s.y1 - s.y0) * q,
      vel = N / T;
    const k = 1 - Math.exp(-dt * (vel > 60 && u > 0.3 && u < 0.9 ? 11 : 30));
    pos.x += (tx - pos.x) * k;
    pos.y += (ty - pos.y) * k;
    const alto = 0.5 + 1.4 * Math.sin(Math.PI * Math.min(1, f));
    cola.unshift({ x: pos.x, y: pos.y });
    if (cola.length > 14) cola.pop();
    for (const c of aguja.capas) if (c.t === 'curva') l.soltar({ ...aguja, capas: [c] });
    const p0 = { x: tx, y: ty },
      ojo = { x: pos.x + 2.4 + alto * 0.5, y: pos.y - 2.8 - alto };
    aguja.capas = [
      {
        t: 'curva',
        puntos: [
          p0,
          { x: (p0.x + ojo.x) / 2 + 1.2, y: (p0.y + ojo.y) / 2 + 1.6 },
          ojo,
          { x: ojo.x + 2.5, y: ojo.y + 3.4 },
          { x: ojo.x + 5.5, y: ojo.y + 4.6 },
        ],
        color: s.color,
        grosor: 0.36,
        alto: 0.5,
      },
      piezaDe(E.pieza('aguja-7', 11), ojo.x - 3.3, ojo.y + 3.3, 0, 0.3 + alto * 0.25, 0),
    ];
    if (u >= 1) termina();
    return true;
  };
  l.tareas.add(paso);
  l.pedir();
  return termina;
}
