// Editor de motivos propios: tocar cuadraditos, con deshacer y simetría.
import { hex } from '../bordado/hilos';
import { nuevoId, type MotivoPropio } from '../datos/tipos';
import { CATEGORIAS } from '../datos/tipos';
import { dibuja } from '../muestras';
import { D } from './comun';
import { abre, avisa, campo, h, opciones } from './dom';

const N = 24,
  TINTAS = ['rojo', 'amarillo', 'botella', 'marino'];
export function misMotivos() {
  const l = D.motivosVivos();
  abre(
    'Mis motivos',
    [
      h(
        'p',
        { class: 'nota' },
        l.length ? 'Toca uno para retocarlo.' : 'Aquí salen los que dibujes tú. Luego aparecen los primeros al elegir motivo.',
      ),
      h(
        'div',
        { class: 'motivos' },
        l.map(m =>
          h(
            'button',
            { type: 'button', title: m.nombre, 'aria-label': m.nombre, onclick: () => editor(m) },
            dibuja(m.filas, TINTAS.map(hex)),
          ),
        ),
      ),
    ],
    { pie: h('button', { type: 'button', class: 'boton fuerte ancho', onclick: () => editor() }, 'Dibujar uno nuevo') },
  );
}
export function editor(m?: MotivoPropio) {
  let g: string[] = Array.from({ length: N }, () => '.'.repeat(N));
  if (m) {
    const ox = Math.floor((N - m.filas[0].length) / 2),
      oy = Math.floor((N - m.filas.length) / 2);
    g = g.map((f, j) => {
      const q = m.filas[j - oy];
      return q ? '.'.repeat(ox) + q + '.'.repeat(N - ox - q.length) : f;
    });
  }
  const atras: string[][] = [];
  let tinta = 'a',
    sim = 'v',
    pasando = '',
    ultimo = '';
  const lado = 26,
    c = h('canvas', {
      class: 'reja',
      width: N * lado,
      height: N * lado,
      tabIndex: 0,
      role: 'application',
      'aria-label': 'Rejilla de 24 por 24. Muévete con las flechas y pulsa espacio para poner o quitar una cruz.',
    }),
    x = c.getContext('2d')!;
  let cur = { i: 11, j: 11 },
    teclado = false;
  const pinta = () => {
    x.fillStyle = '#efe6d3';
    x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#d3c7ac';
    x.lineWidth = 1;
    for (let k = 0; k <= N; k++) {
      x.globalAlpha = k % 4 ? 0.7 : 1;
      x.beginPath();
      x.moveTo(k * lado, 0);
      x.lineTo(k * lado, c.height);
      x.moveTo(0, k * lado);
      x.lineTo(c.width, k * lado);
      x.stroke();
    }
    x.globalAlpha = 1;
    if (sim !== 'n') {
      x.strokeStyle = '#b3101c';
      x.setLineDash([6, 5]);
      x.lineWidth = 2;
      x.beginPath();
      if (sim !== 'h') {
        x.moveTo(c.width / 2, 0);
        x.lineTo(c.width / 2, c.height);
      }
      if (sim !== 'v') {
        x.moveTo(0, c.height / 2);
        x.lineTo(c.width, c.height / 2);
      }
      x.stroke();
      x.setLineDash([]);
    }
    x.lineCap = 'round';
    g.forEach((f, j) =>
      [...f].forEach((k, i) => {
        if (k === '.') return;
        x.strokeStyle = hex(TINTAS[k.charCodeAt(0) - 97]);
        x.lineWidth = lado * 0.3;
        const a = i * lado,
          b = j * lado,
          p = lado * 0.2;
        x.beginPath();
        x.moveTo(a + p, b + lado - p);
        x.lineTo(a + lado - p, b + p);
        x.moveTo(a + p, b + p);
        x.lineTo(a + lado - p, b + lado - p);
        x.stroke();
      }),
    );
    if (teclado) {
      x.strokeStyle = '#0a5fc2';
      x.lineWidth = 3;
      x.strokeRect(cur.i * lado + 1, cur.j * lado + 1, lado - 2, lado - 2);
    }
  };
  const pon = (i: number, j: number, k: string) => {
    const l = [[i, j]];
    if (sim === 'v' || sim === 'a') l.push([N - 1 - i, j]);
    if (sim === 'h' || sim === 'a') l.push(...l.map(([a, b]) => [a, N - 1 - b]));
    for (const [a, b] of l) g[b] = g[b].slice(0, a) + k + g[b].slice(a + 1);
    pinta();
  };
  const celda = (e: PointerEvent) => {
    const r = c.getBoundingClientRect();
    return {
      i: Math.max(0, Math.min(N - 1, Math.floor(((e.clientX - r.left) / r.width) * N))),
      j: Math.max(0, Math.min(N - 1, Math.floor(((e.clientY - r.top) / r.height) * N))),
    };
  };
  c.onpointerdown = e => {
    c.setPointerCapture(e.pointerId);
    teclado = false;
    atras.push([...g]);
    const q = celda(e);
    pasando = g[q.j][q.i] === tinta ? '.' : tinta;
    ultimo = q.i + ',' + q.j;
    pon(q.i, q.j, pasando);
  };
  c.onpointermove = e => {
    if (!pasando || !e.buttons) return;
    const q = celda(e),
      k = q.i + ',' + q.j;
    if (k !== ultimo) {
      ultimo = k;
      pon(q.i, q.j, pasando);
    }
  };
  c.onpointerup = c.onpointercancel = () => {
    pasando = '';
  };
  const deshaz = () => {
    const p = atras.pop();
    if (p) {
      g = p;
      pinta();
    }
  };
  c.onkeydown = e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) {
      cur = { i: Math.max(0, Math.min(N - 1, cur.i + d[0])), j: Math.max(0, Math.min(N - 1, cur.j + d[1])) };
    } else if (e.key === ' ') {
      atras.push([...g]);
      pon(cur.i, cur.j, g[cur.j][cur.i] === tinta ? '.' : tinta);
    } else if (e.key === 'z' && (e.metaKey || e.ctrlKey)) deshaz();
    else return;
    e.preventDefault();
    teclado = true;
    pinta();
  };
  const nombre = h('input', { value: m?.nombre ?? '', maxLength: 40, autocomplete: 'off' }),
    cat = h(
      'select',
      {},
      CATEGORIAS.map(k => h('option', { value: k.id, selected: !!m && k.temas.some(t => m.temas.includes(t)) }, k.nombre)),
    );
  const guarda = async () => {
    const js = g.map((f, j) => (/[^.]/.test(f) ? j : -1)).filter(j => j >= 0);
    if (!js.length) return avisa('Pon al menos una cruz.');
    let a = N,
      b = 0;
    g.forEach(f =>
      [...f].forEach((k, i) => {
        if (k !== '.') {
          a = Math.min(a, i);
          b = Math.max(b, i);
        }
      }),
    );
    await D.guardaMotivo({
      id: m?.id ?? 'm-' + nuevoId(),
      nombre: nombre.value.trim() || 'Sin nombre',
      filas: g.slice(js[0], js[js.length - 1] + 1).map(f => f.slice(a, b + 1)),
      temas: CATEGORIAS.find(k => k.id === cat.value)!.temas,
      mod: '',
    });
    misMotivos();
    avisa('Guardado en tus motivos.');
  };
  abre(
    m ? 'Retocar motivo' : 'Dibujar un motivo',
    [
      c,
      h(
        'div',
        { class: 'fila', style: 'justify-content:space-between' },
        opciones(
          'Hilo',
          TINTAS.map((t, i) => ({ v: 'abcd'[i], t: ['Principal', '2.º', '3.º', '4.º'][i] })),
          tinta,
          v => {
            tinta = v;
          },
        ),
        h('button', { type: 'button', class: 'quieto', onclick: deshaz }, 'Deshacer'),
      ),
      opciones(
        'Simetría',
        [
          { v: 'n', t: 'No' },
          { v: 'v', t: 'Izq./der.' },
          { v: 'h', t: 'Arriba/abajo' },
          { v: 'a', t: 'Las dos' },
        ],
        sim,
        v => {
          sim = v;
          pinta();
        },
      ),
      campo('Nombre', nombre),
      campo('Va bien para', cat),
      m
        ? h(
            'button',
            {
              type: 'button',
              class: 'quieto mal',
              onclick: async () => {
                await D.guardaMotivo({ ...m, borrado: true });
                misMotivos();
              },
            },
            'Borrar motivo',
          )
        : '',
    ].filter(Boolean) as Node[],
    { pie: h('button', { type: 'button', class: 'boton fuerte ancho', onclick: () => void guarda() }, 'Guardar motivo') },
  );
  pinta();
}
