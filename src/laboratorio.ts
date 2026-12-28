// Banco de pruebas del motor. No forma parte de la web publicada.
import { Lienzo, type Objeto } from './motor/lienzo';
import { cargarImagen } from './motor/gl';
import * as E from './materiales/estampas';
import { agujeros, cruces, hilvan, larga, relleno, type Celda } from './bordado/puntadas';
import { CENEFAS, MOTIVOS } from './bordado/motivos';
import { palabra } from './bordado/letras';
import { colocar, cuantasGrandes, estorba, puesta, puestaBordado, unir, type Puesta } from './colocar';
import { montar, montarBordado, tamano } from './tablero';
import type { Bordado, Cosa } from './datos/tipos';
import { MEZCLAS } from './bordado/hilos';
import { TRAZOS, materialesPara, proponer } from './bordado/composicion';
import { enCruces } from './bordado/simbolos';
import * as M from './materiales/papeles';
import type { Capa, Curva } from './motor/lienzo';
import { lienzo2d } from './foto/tratamiento';

const q = new URLSearchParams(location.search);
const L = new Lienzo(document.querySelector('canvas')!);
await L.preparar();
const poner = () => L.medir(innerWidth, innerHeight, devicePixelRatio);
addEventListener('resize', poner);
L.cam = { x: +(q.get('x') ?? 0), y: +(q.get('y') ?? 0), zoom: +(q.get('z') ?? 14) };
poner();
(window as any).L = L;
const flor = [
  '....aa....aa....',
  '...aaaa..aaaa...',
  '...aaaaaaaaaa...',
  '....aaabbaaa....',
  '..aaaabbbbaaaa..',
  '.aaaaabbbbaaaaa.',
  '.aaaa.abba.aaaa.',
  '..aa.aaaaaa.aa..',
  '.....aaaaaa.....',
  '......aaaa......',
  '.......cc.......',
  '..cc...cc...cc..',
  '.cccc..cc..cccc.',
  '..cccc.cc.cccc..',
  '....cccccccc....',
  '......cccc......',
  '.......cc.......',
  '.......cc.......',
];
const celdas = (m: string[], x: number, y: number, col: Record<string, string>): Celda[] =>
  m.flatMap((f, j) => [...f].flatMap((c, i) => (c === '.' ? [] : [{ x: x + i, y: y + j, color: col[c] }])));
const escenas: Record<string, () => Objeto[]> = {
  uno() {
    const w = 46,
      h = 34,
      img = cargarImagen('/@fs' + q.get('foto'));
    const f = E.foto('p1', () => img, w, h, 'bn', 1.4);
    const g = -0.035;
    const hs = cruces(celdas(flor, -32, 4, { a: '#c5121f', b: '#c5121f', c: '#c5121f' }));
    const dentro = (x: number, y: number) => {
      const c = Math.cos(-g),
        s = Math.sin(-g);
      const a = x * c - y * s,
        b = x * s + y * c;
      return Math.abs(a) < w / 2 && Math.abs(b) < h / 2 ? ('papel' as const) : null;
    };
    return [
      {
        id: 'a',
        z: 0,
        caja: { x0: -99, y0: -99, x1: 99, y1: 99 },
        capas: [
          {
            t: 'pieza',
            estampa: f.estampa,
            x: 0,
            y: 0,
            w: f.w,
            h: f.h,
            giro: g,
            alto: 0.16,
            canto: 0.07,
            esquinas: [0, 0.9, 0, 0.3],
          },
          { t: 'hilos', hebras: [...agujeros(hs, dentro), ...hs] },
        ],
      },
    ];
  },
  cuatro() {
    const w = 46,
      h = 34,
      g = -0.03,
      img = cargarImagen('/@fs' + q.get('foto'));
    const o: Objeto[] = [];
    const forma = q.get('forma');
    const dentro = (x: number, y: number) => {
      const c = Math.cos(-g),
        s = Math.sin(-g);
      const a = x * c - y * s,
        b = x * s + y * c;
      return Math.abs(a) < w / 2 && Math.abs(b) < h / 2 ? ('papel' as const) : null;
    };
    const f = E.foto('p2', () => img, w, h, 'bn', 1.4);
    let hs = cruces([]);
    if (forma === 'hebra') {
      const c = { x: -8, y: -6 };
      for (let i = 0; i < 13; i++) {
        const a = -2.9 + i * 0.19;
        hs.push(
          larga(
            c,
            { x: Math.round(c.x + Math.cos(a) * 34), y: Math.round(c.y + Math.sin(a) * 26) },
            i % 3 === 1 ? '#f2b705' : '#e6007e',
            { grosor: 0.42 },
          ),
        );
      }
      hs.push(
        ...hilvan(
          Array.from({ length: 30 }, (_, i) => ({ x: -34 + i * 2.2, y: 12 + Math.sin(i / 7) * 9 })),
          '#0a7ec2',
        ),
      );
    }
    if (forma === 'relleno') {
      hs = [
        ...relleno(
          [
            { x: 4, y: 20 },
            { x: 14, y: 2 },
            { x: 28, y: 22 },
          ],
          ['#e6007e', '#0b8fb3'],
          0,
        ),
        ...relleno(
          [
            { x: 14, y: 2 },
            { x: 30, y: -6 },
            { x: 28, y: 22 },
          ],
          ['#f28c0f', '#5b1a8b', '#f28c0f'],
          1,
        ),
        ...[
          [4, 20, 14, 2],
          [14, 2, 28, 22],
          [14, 2, 30, -6],
          [30, -6, 28, 22],
          [4, 20, 28, 22],
        ].map(([a, b, c, d]) => larga({ x: a, y: b }, { x: c, y: d }, '#8fd6d0', { grosor: 0.4, alto: 0.3 })),
      ];
    }
    if (forma === 'bloque')
      return [
        {
          id: 'b',
          z: 0,
          caja: { x0: -99, y0: -99, x1: 99, y1: 99 },
          capas: [{ t: 'pieza', estampa: f.estampa, x: 0, y: 0, w: f.w, h: f.h, giro: g, alto: 0.16, canto: 0.07 }, bloque],
        },
      ];
    o.push({
      id: 'b',
      z: 0,
      caja: { x0: -99, y0: -99, x1: 99, y1: 99 },
      capas: [
        {
          t: 'pieza',
          estampa: f.estampa,
          x: 0,
          y: 0,
          w: f.w,
          h: f.h,
          giro: g,
          alto: 0.16,
          canto: 0.07,
          esquinas: [0, 0.9, 0, 0.3],
        },
        { t: 'hilos', hebras: [...agujeros(hs, dentro), ...hs] },
      ],
    });
    return o;
  },
};
const T = q.get('dir') ?? '';
const fot = (n: string) => {
  const i = cargarImagen('/@fs' + T + '/' + n + '.jpg');
  return () => i;
};
const pon = (
  e: { estampa: any; w: number; h: number },
  x: number,
  y: number,
  giro = 0,
  alto = 0.12,
  canto = 0.06,
  esquinas?: [number, number, number, number],
): Capa => ({ t: 'pieza', estampa: e.estampa, w: e.w, h: e.h, x, y, giro, alto, canto, esquinas });
const hil = (hs: ReturnType<typeof cruces>, papel = true): Capa => ({
  t: 'hilos',
  hebras: [...agujeros(hs, () => (papel ? 'papel' : null)), ...hs],
});
const curva = (puntos: [number, number][], color: string, grosor = 0.42, lana = false): Curva => ({
  t: 'curva',
  puntos: puntos.map(([x, y]) => ({ x, y })),
  color,
  grosor,
  lana,
  alto: 0.14,
  blanda: true,
});
const mundo = { x0: -999, y0: -999, x1: 999, y1: 999 };
escenas.tablero = () => {
  const o: Objeto[] = [];
  const R = '#c5121f';
  const mas = (id: string, ...capas: Capa[]) => o.push({ id, z: o.length, caja: mundo, capas });
  mas(
    'silla',
    pon(M.retal('s', 'vaquero', 40, 27, 'deshilachado'), -30, -6, 0.09, 0.14, 0.1),
    pon(E.foto('silla', fot('silla1'), 46, 33, 'bn', 1.4), -24, -10, -0.045, 0.14, 0.07, [0, 1.1, 0, 0]),
    hil(cruces(celdas(flor, -54, -4, { a: R, b: '#f2b705', c: R }))),
    curva(
      [
        [-46, 13],
        [-45, 17],
        [-49, 23],
        [-44, 28],
        [-37, 26],
        [-36, 21],
        [-41, 20],
        [-43, 25],
        [-35, 31],
      ],
      R,
    ),
    pon(M.etiqueta('s', '890 €'), 4, 4, 0.32, 0.22, 0.07),
    curva(
      [
        [2.1, 3.4],
        [0.4, 0.5],
        [-1.6, -0.6],
      ],
      '#e9dfc8',
      0.16,
    ),
  );
  mas(
    'lampara',
    pon(M.papel('l', 'milimetrado', 22, 30), 25, -18, 0.06, 0.1, 0.05),
    pon(E.foto('lampara', fot('lampara0'), 25, 36, 'bn', 1.2), 18, -11, 0.05, 0.15, 0.07, [0.8, 0, 0, 0]),
    pon(M.cinta('l', 11), 20, -29, -0.12, 0.06, 0.04),
    hil([
      ...[0, 1, 2, 3, 4, 5, 6, 7].map(i =>
        larga({ x: 13, y: -13 }, { x: 24 + i * 3, y: 14 - i * 4 }, i % 2 ? '#f2b705' : '#e6007e', { grosor: 0.42 }),
      ),
    ]),
  );
  mas(
    'camara',
    pon(M.retal('c', 'mantel', 34, 24, 'zigzag'), 16, 22, -0.05, 0.14, 0.1),
    pon(E.foto('camara', fot('camara1'), 38, 27, 'color', 1.2), 9, 24, 0.03, 0.16, 0.07, [0, 0, 0, 0.9]),
    pon(
      M.ticket('c', { tienda: 'Foto Casanova', nombre: 'Cámara telemétrica', precio: '145,00 €', fecha: '14/02/2026' }),
      33,
      25,
      0.13,
      0.16,
      0.05,
      [0, 0, 0, 1.2],
    ),
    pon(E.pieza('imperdible-1', 12), 28, 17, 0, 0.16, 0),
  );
  mas(
    'auris',
    pon(M.retal('a', 'fieltro', 24, 20, 'tijera', '#d9971c'), -18, 27, 0.12, 0.16, 0.16),
    pon(E.foto('auris', fot('auriculares1'), 30, 23, 'bn', 1.1), -16, 26, -0.08, 0.15, 0.07),
    hil(
      relleno(
        [
          { x: -8, y: 38 },
          { x: 3, y: 24 },
          { x: 6, y: 41 },
        ],
        ['#e6007e', '#0b8fb3'],
        0,
      ),
    ),
    pon(E.pieza('boton-nacar', 5.4), -28, 16.5, 0, 0.22, 0),
    pon(E.pieza('boton-carey', 4.2), -33, 17.5, 0.4, 0.22, 0),
  );
  mas(
    'vinilo',
    pon(M.papel('v', 'recorte', 18, 12), 44, -2, -0.12, 0.1, 0.05),
    pon(E.foto('vinilo', fot('vinilo0'), 27, 19, 'bn', 1), 44, 6, 0.09, 0.15, 0.07, [0, 0, 0.8, 0]),
    pon(E.pieza('alfiler-2', 9), 39, -0.5, 0, 0.3, 0),
    hil(
      hilvan(
        Array.from({ length: 24 }, (_, i) => ({ x: 4 + i * 2.2, y: 41 - Math.sin(i / 12) * 26 })),
        '#0a7ec2',
      ),
    ),
  );
  return o;
};
escenas.lamina = () => {
  const col: Record<string, string> = { a: '#c5121f', b: '#f5c400', c: '#0e5a3c', d: '#17294f' };
  const hs: ReturnType<typeof cruces> = [];
  const N = 9;
  MOTIVOS.forEach((mo, i) => {
    const cx = (i % N) * 25,
      cy = Math.floor(i / N) * 23;
    hs.push(
      ...cruces(
        celdas(mo.filas, cx + Math.floor((25 - mo.filas[0].length) / 2), cy + Math.floor((22 - mo.filas.length) / 2), col),
      ),
    );
  });
  return [{ id: 'l', z: 0, caja: mundo, capas: [{ t: 'hilos', hebras: hs }] }];
};
const grupo = (g: string[][], cols: number, dx: number, dy: number, col: Record<string, string>) => {
  const hs: ReturnType<typeof cruces> = [];
  g.forEach((f, i) => hs.push(...cruces(celdas(f, (i % cols) * dx, Math.floor(i / cols) * dy, col))));
  return [{ id: 'l', z: 0, caja: mundo, capas: [{ t: 'hilos' as const, hebras: hs }] }];
};
escenas.letras = () =>
  grupo(
    (q.get('t') ?? 'abcdefghijklm|nñopqrstuvwxyz|ABCDEFG|HIJKLMN|OPQRSTU|VWXYZ&|0123456789!?')
      .split('|')
      .map(t => palabra(t, +(q.get('h') ?? 8))),
    +(q.get('c') ?? 1),
    100,
    +(q.get('dy') ?? 25),
    { a: '#c5121f' },
  );
escenas.simbolos = () => {
  const c = [q.get('a') ?? '#c5121f', q.get('b') ?? '#c5121f'];
  const hs = TRAZOS.flatMap((s, i) =>
    enCruces(
      s,
      (i % 6) * 96 + Math.round((92 - s.w * 1.4) / 2),
      Math.floor(i / 6) * 92 + Math.round((88 - s.h * 1.4) / 2),
      c,
      1.4,
    ),
  );
  return [{ id: 'l', z: 0, caja: mundo, capas: [{ t: 'hilos' as const, hebras: hs }] }];
};
escenas.cenefas = () => {
  const col: Record<string, string> = { a: '#c5121f', b: '#f5c400', c: '#0e5a3c', d: '#17294f' };
  const hs: ReturnType<typeof cruces> = [];
  CENEFAS.forEach((c, i) => {
    const x0 = (i % 2) * 52,
      y0 = Math.floor(i / 2) * 10,
      L = c.filas[0].length;
    hs.push(
      ...cruces(
        celdas(
          c.filas.map(f => f.repeat(Math.ceil(46 / L)).slice(0, 46)),
          x0,
          y0,
          col,
        ),
      ),
    );
  });
  return [{ id: 'l', z: 0, caja: mundo, capas: [{ t: 'hilos', hebras: hs }] }];
};
escenas.labor = () => mesa;
let mesa: Objeto[] = [];
if (q.get('e') === 'labor') {
  const nom = (
      q.get('n') ?? 'silla1 auriculares1 camara0 vinilo0 lampara0 zapatilla0 taza0 bolso0 planta1 camara1 bici0 auriculares0'
    ).split(' '),
    cat: Record<string, string> = {
      silla: 'casa',
      auriculares: 'tecnologia',
      camara: 'tecnologia',
      vinilo: 'musica',
      lampara: 'casa',
      zapatilla: 'ropa',
      taza: 'cocina',
      bolso: 'ropa',
      planta: 'plantas',
      bici: 'deporte',
    };
  const puestas: Puesta[] = [];
  const gr: Bordado[] = [];
  const im = new Map<string, HTMLImageElement>();
  const usados: string[] = [];
  for (const [i, n] of nom.entries()) {
    const g = await cargarImagen('/@fs' + (q.get('dir') ?? '') + '/' + n + '.jpg');
    im.set(n, g);
    const mz = MEZCLAS[(i * 4) % MEZCLAS.length].hilos;
    let c: Cosa = {
      id: 'x' + i + n,
      nombre: n,
      foto: { id: n, w: g.width, h: g.height },
      precio: [890, 59.9, 145, 32, 78, 120][i % 6],
      moneda: 'EUR',
      tienda: '',
      link: '',
      categoria: cat[n.replace(/\d/, '')],
      etiquetas: [],
      nota: i === 4 ? 'para la mesita del salón' : '',
      estado: i % 4 === 3 ? 'comprado' : 'quiero',
      creada: '2026-02-14T10:00:00Z',
      lugar: { x: 0, y: 0, ancho: 40, giro: (((i * 37) % 11) - 5) / 90, z: i },
      hilos: i % 3 ? [...mz] : ['rojo'],
      tratamiento: i % 5 === 2 ? 'color' : 'bn',
      labor: null as never,
      materiales: [],
      mod: '',
    };
    c.lugar.ancho = tamano(c, i * 7 + 3);
    {
      const ps = proponer(c, g, [0, 1, 0, 2, 3, 0, 1, 0][i % 8], [], usados);
      c.labor =
        [1, 4, 5, 8, 10].includes(i) || i % 5 === 0
          ? { forma: 'nada', variante: '', ancla: 'ad', semilla: i }
          : ps.find(p => p.forma !== 'nada')!;
    }
    if (c.labor.motivo) usados.push(c.labor.motivo);
    c.materiales = materialesPara(c);
    const p = colocar(c, puestas, [], i * 31 + 5);
    c = p.cosa;
    puestas.push(puesta(c, [], p.h));
    mesa.push(montar(c, async id => im.get(id)!, []));
    if (gr.length < cuantasGrandes(puestas.filter(p => p.c).length)) {
      const b = unir(puestas, gr, [], i * 77 + 9);
      if (b) {
        gr.push(b);
        puestas.push(puestaBordado(b, []));
      }
    }
  }
  const cs = puestas.filter(p => p.c).map(p => p.c!);
  for (const b of gr) mesa.push(montarBordado(b, cs, []));
  mesa.sort((a, b) => a.z - b.z);
  console.log(gr.map(b => (b.texto ?? b.simbolo) + ':' + b.une.length).join(' | '));
  let choques = 0;
  puestas.forEach((p, i) => {
    choques += +(estorba(p.h, p.x, p.y, p.z, puestas.slice(0, i)) > 0);
  });
  console.log('choques', choques);
}
const bloque = { t: 'hilos' as const, hebras: cruces([]) };
if (q.get('forma') === 'bloque') {
  const im = await cargarImagen('/@fs' + q.get('foto'));
  const [, x] = lienzo2d(46, 34);
  x.drawImage(im, 1, 1, 44, 32);
  const c: Celda[] = [];
  for (let y = 9; y < 25; y++)
    for (let k = -2; k < 48; k++) {
      if (Math.floor((k + 2) / 13) % 1 || (k + 2) % 13 > 9) continue;
      const d = x.getImageData(Math.min(45, Math.max(0, k)), y, 1, 1).data;
      const z = (v: number) => Math.round(v / 28) * 28;
      if (k < 0 || k > 45) continue;
      c.push({
        x: k - 23,
        y: y - 17,
        color:
          '#' +
          ((1 << 24) | (Math.min(255, z(d[0])) << 16) | (Math.min(255, z(d[1])) << 8) | Math.min(255, z(d[2])))
            .toString(16)
            .slice(1),
      });
    }
  bloque.hebras = cruces(c, 0.5);
}
L.objetos = escenas[q.get('e') ?? 'uno']();
L.pedir();
(window as any).listo = async () => {
  do {
    await new Promise(r => setTimeout(r, 120));
  } while (L.pendiente);
  await new Promise(r => setTimeout(r, 150));
  return true;
};
