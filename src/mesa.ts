// La mesa de trabajo: une los datos guardados con lo que se ve en la tela, y atiende a los dedos y al ratón.
import { abreImagen } from './foto/entrada';
import { azar, semillaDe } from './bordado/semilla';
import { TRAZOS } from './bordado/composicion';
import * as D from './datos/estado';
import { altoDe, type Bordado, type Cosa } from './datos/tipos';
import {
  colocar,
  cuantasGrandes,
  estorba,
  huella,
  huellaBordado,
  puesta,
  puestaBordado,
  unir,
  type Huella,
  type Puesta,
} from './colocar';
import type { Imagen } from './foto/tratamiento';
import { Lienzo, type Rect, type Vec } from './motor/lienzo';
import { busca, coser, montar, montarBordado, quieto, type Montada } from './tablero';

export const lienzo = new Lienzo(document.getElementById('tela') as HTMLCanvasElement);
const ZOOM_MIN = 0.7,
  ZOOM_MAX = 46;

// ---------- fotos ya abiertas ----------
const imagenes = new Map<string, Promise<Imagen>>();
/** Abre una foto guardada. Solo se recuerdan las últimas: en el móvil pesan mucho. */
export function pideFoto(id: string): Promise<Imagen> {
  let p = imagenes.get(id);
  if (p) imagenes.delete(id);
  else {
    p = D.blobDe(id).then(abreImagen);
    p.catch(() => imagenes.delete(id));
  }
  imagenes.set(id, p);
  if (imagenes.size > 14) imagenes.delete(imagenes.keys().next().value!);
  return p;
}

// ---------- de los datos a la tela ----------
export type Filtro = { texto: string; categoria: string; estado: string; etiqueta: string; min?: number; max?: number };
export const filtro: Filtro = { texto: '', categoria: '', estado: '', etiqueta: '' };
export const hayFiltro = () =>
  !!(
    filtro.texto ||
    filtro.categoria ||
    filtro.estado ||
    filtro.etiqueta ||
    filtro.min !== undefined ||
    filtro.max !== undefined
  );
const llano = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
export function coincide(c: Cosa): boolean {
  if (filtro.categoria && c.categoria !== filtro.categoria) return false;
  if (filtro.estado && c.estado !== filtro.estado) return false;
  if (filtro.etiqueta && !c.etiquetas.includes(filtro.etiqueta)) return false;
  if (filtro.min !== undefined && (c.precio ?? -1) < filtro.min) return false;
  if (filtro.max !== undefined && (c.precio ?? Infinity) > filtro.max) return false;
  const donde = llano([c.nombre, c.tienda, c.nota, ...c.etiquetas].join(' '));
  return llano(filtro.texto)
    .split(/\s+/)
    .every(p => donde.includes(p));
}

const montadas = new Map<string, { firma: string; m: Montada }>();
const huellas = new Map<string, { firma: string; h: Huella }>();
/** Cosa abierta en la ficha: con «blanco y negro, y color al abrir» se ve en color. */
let abierta = '';
export function muestraEnColor(id: string) {
  abierta = id;
  refresca();
}
/** Cosas que se están cosiendo o arrastrando: no se rehacen hasta que acaben. */
const ocupadas = new Set<string>();

/** Versión provisional de una cosa mientras se ajusta su tamaño o su giro. */
let provisional: Cosa | null = null;
export function previsualiza(c: Cosa | null) {
  provisional = c && structuredClone(c);
  refresca();
}
const visible = (c: Cosa): Cosa =>
  provisional?.id === c.id ? provisional : c.id === abierta && c.tratamiento === 'bn-color' ? { ...c, tratamiento: 'color' } : c;
const firmaCosa = (c: Cosa) =>
  JSON.stringify([
    c.lugar,
    c.labor,
    c.hilos,
    c.materiales,
    c.tratamiento,
    c.estado,
    c.foto,
    c.recorte,
    c.foto ? '' : c.nombre,
    c.nota,
    c.precio,
    c.moneda,
    c.tienda,
    c.comprada,
  ]);

/** Vuelve a montar solo lo que ha cambiado. */
export function refresca() {
  if (!lienzo.lista) return;
  const cosas = D.vivas(),
    propios = D.motivosVivos(),
    hay = new Set<string>();
  const pon = (id: string, firma: string, hacer: () => Montada) => {
    hay.add(id);
    const antes = montadas.get(id);
    if (antes && (antes.firma === firma || ocupadas.has(id))) return;
    if (antes) lienzo.soltar(antes.m);
    montadas.set(id, { firma, m: hacer() });
  };
  for (const c of cosas) {
    const v = visible(c);
    pon(c.id, firmaCosa(v), () => montar(v, pideFoto, propios));
  }
  for (const b of D.bordadosVivos()) {
    const suyas = cosas.filter(c => b.une.includes(c.id)),
      { mod: _, ...forma } = b;
    pon(b.id, JSON.stringify([forma, suyas.map(c => [c.estado, c.lugar])]), () => montarBordado(b, suyas, propios));
  }
  for (const [id, { m }] of montadas)
    if (id !== '_estreno' && !hay.has(id) && !ocupadas.has(id)) {
      lienzo.soltar(m);
      montadas.delete(id);
    }
  estrena(!cosas.length && !D.bordadosVivos().length);
  apaga();
  ordena();
}
/** La tela sin estrenar: una rama dibujada en agujeros, con las primeras cruces dadas y la aguja esperando. */
function estrena(hay: boolean) {
  const a = montadas.get('_estreno');
  if (!hay) {
    if (a) {
      lienzo.soltar(a.m);
      montadas.delete('_estreno');
    }
    return;
  }
  if (a) return;
  const movil = innerWidth < 820,
    s = TRAZOS.find(t => t.id === (movil ? 's-enredadera' : 's-orla'))!,
    esc = movil ? 1.05 : 1.5;
  const m = montarBordado(
    {
      id: '_estreno',
      forma: 'linea',
      simbolo: s.id,
      x: Math.round((-s.w * esc) / 2),
      y: Math.round((-s.h * esc) / 2) - (movil ? 14 : 8),
      escala: esc,
      hilos: ['rojo'],
      une: [],
      z: 0,
      mod: '',
    },
    [],
    [],
    0.42,
  );
  montadas.set('_estreno', { firma: '', m });
}
const lista = () => [...montadas.values()].map(v => v.m).sort((a, b) => a.z - b.z);
function ordena() {
  lienzo.objetos = [...lista(), ...lienzo.objetos.filter(o => o.id === '_aguja')];
  lienzo.pedir();
}
function apaga() {
  const filtra = hayFiltro(),
    si = new Set(
      filtra
        ? D.vivas()
            .filter(coincide)
            .map(c => c.id)
        : [],
    );
  const une = new Map(D.bordadosVivos().map(b => [b.id, b.une]));
  for (const [id, { m }] of montadas) m.apaga = !filtra || (une.get(id)?.some(x => si.has(x)) ?? si.has(id)) ? 0 : 0.88;
}
export const montada = (id: string) => montadas.get(id)?.m;

// ---------- sitio en la tela ----------
function puestas(sin: string[] = []): Puesta[] {
  const propios = D.motivosVivos(),
    o: Puesta[] = [];
  const recuerda = (id: string, firma: string, hacer: () => Huella) => {
    const a = huellas.get(id);
    if (a?.firma === firma) return a.h;
    const h = hacer();
    huellas.set(id, { firma, h });
    return h;
  };
  for (const c of D.vivas())
    if (c.estado !== 'descosido' && !sin.includes(c.id))
      o.push(
        puesta(
          c,
          propios,
          recuerda(c.id, firmaCosa({ ...c, lugar: { ...c.lugar, x: 0, y: 0, z: 0 } }), () => huella(c, propios)),
        ),
      );
  for (const b of D.bordadosVivos())
    if (!sin.includes(b.id))
      o.push({
        h: recuerda(b.id, JSON.stringify([b.simbolo, b.texto, b.escala, b.volteaX, b.volteaY]), () => huellaBordado(b, propios)),
        x: b.x,
        y: b.y,
        z: b.z,
      });
  return o;
}
export const encima = () => Math.max(0, ...D.vivas().map(c => c.lugar.z), ...D.bordadosVivos().map(b => Math.ceil(b.z))) + 1;
/** Le busca sitio a una cosa nueva; con `fijo`, lo más cerca posible de donde está. */
export const buscaSitio = (c: Cosa, fijo = false) => colocar(c, puestas([c.id]), D.motivosVivos(), semillaDe(c.id), fijo).cosa;

/** Cosas que siguen debajo de un bordado grande. */
function pisa(b: Bordado, cosas: Cosa[]): string[] {
  const m = montarBordado(b, [], D.motivosVivos()),
    hs = m.bordado!.hebras.slice(m.nAguj);
  return cosas
    .filter(c => {
      const w = c.lugar.ancho / 2,
        h = altoDe(c, c.lugar.ancho) / 2;
      let n = 0;
      for (const s of hs) if (Math.abs(s.x0 - c.lugar.x) < w && Math.abs(s.y0 - c.lugar.y) < h) n++;
      return n > hs.length * 0.05;
    })
    .map(c => c.id);
}
/** Repasa las piezas grandes: suelta las que ya no unen nada y cose otra si el tablero la pide. */
export async function repasaGrandes(): Promise<void> {
  const cosas = D.vivas().filter(c => c.estado !== 'descosido'),
    cambios: Bordado[] = [];
  for (const b of D.bordadosVivos()) {
    const une = pisa(b, cosas);
    if (une.length < 2 && !b.mio) cambios.push({ ...b, borrado: true });
    else if (une.join() !== b.une.join()) cambios.push({ ...b, une });
  }
  if (cambios.length) await D.guarda([], undefined, cambios);
  const todos = D.estado.tela.bordados ?? [],
    cuentan = todos.filter(b => !b.borrado || b.quitado);
  if (cuentan.length >= cuantasGrandes(cosas.length)) return;
  const nuevo = unir(
    puestas(),
    D.bordadosVivos(),
    D.motivosVivos(),
    semillaDe(D.estado.anio + ':' + cosas.length + ':' + todos.length),
  );
  if (nuevo) await cose(nuevo.id, () => D.guarda([], undefined, [nuevo]), { segundos: 2.6 });
}
export async function ponBordado(b: Bordado): Promise<void> {
  const propios = D.motivosVivos(),
    P = puestas([b.id]),
    h = huellaBordado(b, propios);
  let q = b;
  busca: for (let R = 0; R < 160; R += R < 20 ? 2 : 5)
    for (let k = 0; k < (R ? 14 : 1); k++) {
      const x = Math.round(b.x + Math.cos(k * 0.45 + R) * R),
        y = Math.round(b.y + Math.sin(k * 0.45 + R) * R);
      if (!estorba(h, x, y, 1e9, P)) {
        q = { ...b, x, y };
        break busca;
      }
    }
  q = { ...q, z: encima() };
  q.une = pisa(
    q,
    D.vivas().filter(c => c.estado !== 'descosido'),
  );
  const [x0, y0, x1, y1] = h.caja;
  viaja({ x0: q.x + x0, y0: q.y + y0, x1: q.x + x1, y1: q.y + y1 }, { aire: 1.6, max: Math.max(6, lienzo.cam.zoom) });
  await cose(q.id, () => D.guarda([], undefined, [q]), { segundos: 2.8 });
}
/** Tras fundir cambios de otro sitio puede haber hilos cruzados: se aparta lo último que llegó. */
export async function separa(): Promise<void> {
  const P = puestas(),
    bs = D.bordadosVivos().filter(b => estorba(puestaBordado(b, D.motivosVivos()).h, b.x, b.y, b.z, puestas([b.id])));
  if (bs.length)
    await D.guarda(
      [],
      undefined,
      bs.map(b => ({ ...b, borrado: true })),
    );
  for (const p of P.filter(p => p.c)
    .sort((a, b) => (a.c!.id < b.c!.id ? 1 : -1))
    .slice(0, 12))
    if (estorba(p.h, p.x, p.y, p.z, puestas([p.c!.id]))) await D.guarda([buscaSitio(p.c!, true)]);
}

// ---------- coser y descoser ----------
let salta: (() => void) | undefined;
export const saltaCosido = () => salta?.();
/** Guarda un cambio y enseña cómo se cose lo que hay de nuevo. */
export async function cose(
  id: string,
  guardar: () => Promise<void>,
  op: { posar?: boolean; segundos?: number } = {},
): Promise<void> {
  salta?.();
  const antes = montadas.get(id)?.m,
    desde = antes ? antes.puesta : 0;
  await guardar();
  refresca();
  const m = montadas.get(id)?.m;
  if (!m?.bordado) return;
  const de = antes && antes.total === m.total ? desde : 0;
  if (de === m.puesta) return;
  ocupadas.add(id);
  document.body.classList.add('cosiendo');
  await new Promise<void>(ok => {
    salta = coser(lienzo, m, Math.min(de, m.puesta), m.puesta, () => ok(), op);
  });
  salta = undefined;
  ocupadas.delete(id);
  document.body.classList.remove('cosiendo');
  refresca();
}
/** Quita puntada a puntada, se lleva la foto y deja los agujeros. */
export async function descose(id: string, guardar: () => Promise<void>): Promise<void> {
  salta?.();
  const m = montadas.get(id)?.m;
  if (m?.bordado) {
    ocupadas.add(id);
    document.body.classList.add('cosiendo');
    await new Promise<void>(ok => {
      salta = coser(lienzo, m, m.puesta, 0, () => ok(), { segundos: 1.8 });
    });
    await anima(0.45, u => {
      m.mueve = { x: 0, y: -10 * u * u, alza: u * 2 };
      m.opaco = 1 - u;
    });
    salta = undefined;
    ocupadas.delete(id);
    document.body.classList.remove('cosiendo');
  }
  await guardar();
  refresca();
}
export function anima(segundos: number, paso: (u: number) => void): Promise<void> {
  if (quieto()) {
    paso(1);
    lienzo.pedir();
    return Promise.resolve();
  }
  return new Promise(ok => {
    let t = 0;
    const f = (dt: number) => {
      t += dt;
      const u = Math.min(1, t / segundos);
      paso(u);
      if (u < 1) return true;
      lienzo.tareas.delete(f);
      ok();
      return true;
    };
    lienzo.tareas.add(f);
    lienzo.pedir();
  });
}

// ---------- moverse por la tela ----------
/** Zona libre de la pantalla: sin el orillo ni el panel abierto. */
function hueco(): { x: number; y: number; w: number; h: number } {
  const ancha = innerWidth >= 820,
    panel = document.getElementById('hoja')!,
    hay = !panel.hidden;
  if (ancha) {
    const x = hay ? 524 : 104;
    return { x, y: 0, w: innerWidth - x, h: innerHeight };
  }
  const abajo = hay ? panel.getBoundingClientRect().height : 62;
  return { x: 0, y: 0, w: innerWidth, h: Math.max(160, innerHeight - abajo) };
}
let viajando: ((dt: number) => boolean) | undefined;
const para = () => {
  if (viajando) {
    lienzo.tareas.delete(viajando);
    viajando = undefined;
  }
};
/** Lleva la vista hasta un rectángulo de la tela. */
export function viaja(r: Rect, op: { aire?: number; max?: number; ya?: boolean } = {}) {
  para();
  const g = hueco(),
    aire = op.aire ?? 1.25,
    w = Math.max(10, r.x1 - r.x0),
    h = Math.max(10, r.y1 - r.y0);
  const zoom = Math.max(ZOOM_MIN, Math.min(op.max ?? 15, g.w / w / aire, g.h / h / aire));
  const fin = {
    zoom,
    x: (r.x0 + r.x1) / 2 - (g.x + g.w / 2 - innerWidth / 2) / zoom,
    y: (r.y0 + r.y1) / 2 - (g.y + g.h / 2 - innerHeight / 2) / zoom,
  };
  if (op.ya || quieto()) {
    Object.assign(lienzo.cam, fin);
    lienzo.pedir();
    return;
  }
  const c0 = { ...lienzo.cam },
    T = 0.75;
  let t = 0;
  // se viaja sobre el inverso del zoom para que el movimiento se lea recto
  viajando = dt => {
    t += dt;
    const u = Math.min(1, t / T),
      k = u * u * (3 - 2 * u),
      z = c0.zoom * (fin.zoom / c0.zoom) ** k;
    const q = Math.abs(fin.zoom - c0.zoom) < 1e-3 ? k : (1 / z - 1 / c0.zoom) / (1 / fin.zoom - 1 / c0.zoom);
    lienzo.cam = { zoom: z, x: c0.x + (fin.x - c0.x) * q, y: c0.y + (fin.y - c0.y) * q };
    if (u >= 1) para();
    return true;
  };
  lienzo.tareas.add(viajando);
  lienzo.pedir();
}
export function cajaDe(cosas: Cosa[]): Rect {
  const r = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
  for (const c of cosas) {
    const w = c.lugar.ancho / 2 + 4,
      h = altoDe(c, c.lugar.ancho) / 2 + 4;
    r.x0 = Math.min(r.x0, c.lugar.x - w);
    r.x1 = Math.max(r.x1, c.lugar.x + w);
    r.y0 = Math.min(r.y0, c.lugar.y - h);
    r.y1 = Math.max(r.y1, c.lugar.y + h);
  }
  return r;
}
export function verTodo(ya = false) {
  const c = D.vivas();
  if (!c.length) {
    lienzo.cam = { x: hueco().x ? -4 : 0, y: 4, zoom: innerWidth < 820 ? 4.6 : 8.4 };
    lienzo.pedir();
    return;
  }
  // en vertical cabría diminuto: se entra más cerca, por la zona donde hay más cosas
  const r = cajaDe(c);
  for (const { x, y, h } of puestas()) {
    r.x0 = Math.min(r.x0, x + h.caja[0] - 2);
    r.y0 = Math.min(r.y0, y + h.caja[1] - 2);
    r.x1 = Math.max(r.x1, x + h.caja[2] + 2);
    r.y1 = Math.max(r.y1, y + h.caja[3] + 2);
  }
  const g = hueco(),
    cabe = Math.min(g.w / (r.x1 - r.x0), g.h / (r.y1 - r.y0));
  if (innerWidth >= 820 || cabe > 4.2 || !ya) return viaja(r, { aire: 1.06, max: 11, ya });
  const w = g.w / 4.2,
    h = g.h / 4.2;
  let mejor = c[0],
    n = -1;
  for (const q of c) {
    const k = c.filter(o => Math.abs(o.lugar.x - q.lugar.x) < w / 2 && Math.abs(o.lugar.y - q.lugar.y) < h / 2).length;
    if (k > n) {
      n = k;
      mejor = q;
    }
  }
  const x = Math.max(r.x0 + w / 2, Math.min(r.x1 - w / 2, mejor.lugar.x)),
    y = r.y1 - r.y0 < h ? (r.y0 + r.y1) / 2 : Math.max(r.y0 + h / 2, Math.min(r.y1 - h / 2, mejor.lugar.y));
  viaja({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 }, { aire: 1, ya });
}
export const verCosa = (c: Cosa) => viaja(cajaDe([c]), { aire: 1.35, max: innerWidth < 820 ? 9 : 14 });
const acerca = (f: number, px: number, py: number) => {
  const a = lienzo.aMundo(px, py);
  lienzo.cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, lienzo.cam.zoom * f));
  const b = lienzo.aMundo(px, py);
  lienzo.cam.x += a.x - b.x;
  lienzo.cam.y += a.y - b.y;
  lienzo.pedir();
};

// ---------- coger, arrastrar y soltar ----------
let cogida: { c: Cosa; m: Montada; desde: Vec; ult: Vec } | undefined;
function coge(m: Montada, p: Vec) {
  const c = m.cosa;
  ocupadas.add(c.id);
  cogida = { c, m, desde: p, ult: p };
  const v = lienzo.objetos.filter(o => o !== m);
  lienzo.objetos = [...v, m];
  m.mueve = { x: 0, y: 0, alza: 0 };
  void anima(0.14, u => {
    if (m.mueve) m.mueve.alza = u;
  });
  lienzo.canvas.style.cursor = 'grabbing';
}
function arrastra(p: Vec) {
  const g = cogida!;
  g.m.mueve = { x: p.x - g.desde.x, y: p.y - g.desde.y, alza: g.m.mueve?.alza ?? 1 };
  lienzo.empujar(g.m, p.x - g.ult.x, p.y - g.ult.y);
  g.ult = p;
}
async function suelta() {
  const g = cogida!;
  cogida = undefined;
  lienzo.canvas.style.cursor = '';
  const m = g.m.mueve!,
    x = g.c.lugar.x + m.x,
    y = g.c.lugar.y + m.y;
  if (Math.hypot(m.x, m.y) < 0.8) {
    g.m.mueve = undefined;
    ocupadas.delete(g.c.id);
    refresca();
    return;
  }
  await mueve({ ...g.c, lugar: { ...g.c.lugar, x: Math.round(x), y: Math.round(y), z: encima() } }, { x, y });
}
/** Deja una cosa en su sitio nuevo y la posa con suavidad. */
export async function mueve(c: Cosa, desde: Vec = c.lugar): Promise<void> {
  const q = c.estado === 'descosido' ? c : buscaSitio(c, true);
  ocupadas.delete(c.id);
  await D.guarda([q]);
  refresca();
  const n = montadas.get(c.id)?.m;
  if (n) {
    const dx = desde.x - q.lugar.x,
      dy = desde.y - q.lugar.y;
    ocupadas.add(c.id);
    n.mueve = { x: dx, y: dy, alza: 1 };
    await anima(0.24, u => {
      const k = (1 - u) ** 2;
      n.mueve = { x: dx * k, y: dy * k, alza: k };
    });
    n.mueve = undefined;
    ocupadas.delete(c.id);
    refresca();
  }
  await repasaGrandes();
}

export type Manos = { toca: (c: Cosa) => void; tocaBordado: (b: Bordado) => void; tocaTela: () => void };
export function atiende(manos: Manos) {
  const t = lienzo.canvas,
    dedos = new Map<number, Vec>();
  let inicio: Vec | undefined,
    movido = false,
    larga = 0,
    cosa: Montada | undefined,
    vel: Vec = { x: 0, y: 0 },
    cuando = 0,
    separacion = 0,
    medio: Vec = { x: 0, y: 0 },
    pellizco = false;
  const suave = () => {
    if (quieto() || Math.hypot(vel.x, vel.y) < 60) return;
    para();
    viajando = dt => {
      const f = Math.exp(-4.2 * dt);
      vel = { x: vel.x * f, y: vel.y * f };
      lienzo.cam.x -= (vel.x * dt) / lienzo.cam.zoom;
      lienzo.cam.y -= (vel.y * dt) / lienzo.cam.zoom;
      if (Math.hypot(vel.x, vel.y) < 12) para();
      return true;
    };
    lienzo.tareas.add(viajando);
    lienzo.pedir();
  };
  const dos = () => {
    const [a, b] = [...dedos.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };
  t.addEventListener('pointerdown', e => {
    if (e.button > 1) return;
    t.setPointerCapture(e.pointerId);
    para();
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (salta) {
      salta();
      inicio = undefined;
      return;
    }
    if (dedos.size === 2) {
      clearTimeout(larga);
      if (cogida) void suelta();
      pellizco = true;
      const q = dos();
      separacion = q.d;
      medio = q.m;
      return;
    }
    if (dedos.size > 2) return;
    pellizco = false;
    inicio = { x: e.clientX, y: e.clientY };
    movido = false;
    vel = { x: 0, y: 0 };
    cuando = e.timeStamp;
    cosa = e.button ? undefined : busca(lista(), lienzo.aMundo(e.clientX, e.clientY));
    if (cosa && ocupadas.has(cosa.id)) cosa = undefined;
    if (e.pointerType !== 'mouse' && cosa) {
      const m = cosa;
      larga = window.setTimeout(() => {
        if (!movido && dedos.size === 1 && inicio) {
          movido = true;
          coge(m, lienzo.aMundo(inicio.x, inicio.y));
        }
      }, 300);
    }
  });
  t.addEventListener('pointermove', e => {
    const a = dedos.get(e.pointerId);
    if (!a) {
      if (e.pointerType === 'mouse') t.style.cursor = busca(lista(), lienzo.aMundo(e.clientX, e.clientY)) ? 'pointer' : '';
      return;
    }
    const p = { x: e.clientX, y: e.clientY };
    dedos.set(e.pointerId, p);
    if (pellizco && dedos.size === 2) {
      const q = dos();
      lienzo.cam.x -= (q.m.x - medio.x) / lienzo.cam.zoom;
      lienzo.cam.y -= (q.m.y - medio.y) / lienzo.cam.zoom;
      acerca(q.d / separacion, q.m.x, q.m.y);
      separacion = q.d;
      medio = q.m;
      return;
    }
    if (!inicio) return;
    if (cogida) {
      arrastra(lienzo.aMundo(p.x, p.y));
      return;
    }
    if (!movido) {
      if (Math.hypot(p.x - inicio.x, p.y - inicio.y) < (e.pointerType === 'mouse' ? 4 : 9)) return;
      movido = true;
      clearTimeout(larga);
      if (e.pointerType === 'mouse' && cosa) {
        coge(cosa, lienzo.aMundo(inicio.x, inicio.y));
        arrastra(lienzo.aMundo(p.x, p.y));
        return;
      }
    }
    const dt = Math.max(1, e.timeStamp - cuando) / 1000;
    cuando = e.timeStamp;
    vel = { x: vel.x * 0.6 + ((p.x - a.x) / dt) * 0.4, y: vel.y * 0.6 + ((p.y - a.y) / dt) * 0.4 };
    lienzo.cam.x -= (p.x - a.x) / lienzo.cam.zoom;
    lienzo.cam.y -= (p.y - a.y) / lienzo.cam.zoom;
    lienzo.pedir();
  });
  const fin = (e: PointerEvent) => {
    if (!dedos.delete(e.pointerId)) return;
    clearTimeout(larga);
    if (cogida) {
      void suelta();
      inicio = undefined;
      return;
    }
    if (pellizco || !inicio) {
      if (!dedos.size) pellizco = false;
      inicio = undefined;
      return;
    }
    const i = inicio;
    inicio = undefined;
    if (movido) {
      if (e.timeStamp - cuando < 60) suave();
      return;
    }
    if (e.type === 'pointercancel') return;
    const p = lienzo.aMundo(i.x, i.y),
      b = bajoHilo(p);
    if (b) return manos.tocaBordado(b);
    if (cosa) return manos.toca(D.vivas().find(c => c.id === cosa!.id) ?? cosa.cosa);
    manos.tocaTela();
  };
  t.addEventListener('pointerup', fin);
  t.addEventListener('pointercancel', fin);
  t.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      para();
      const raton = !e.ctrlKey && !e.deltaX && Math.abs(e.deltaY) >= 100 && Number.isInteger(e.deltaY);
      if (e.ctrlKey || raton || e.metaKey) acerca(Math.exp(-e.deltaY * (raton ? 0.0016 : 0.011)), e.clientX, e.clientY);
      else {
        lienzo.cam.x += e.deltaX / lienzo.cam.zoom;
        lienzo.cam.y += e.deltaY / lienzo.cam.zoom;
        lienzo.pedir();
      }
    },
    { passive: false },
  );
  t.addEventListener('dblclick', e => {
    if (!busca(lista(), lienzo.aMundo(e.clientX, e.clientY))) acerca(1.8, e.clientX, e.clientY);
  });
  t.addEventListener('keydown', e => {
    const p = 90 / lienzo.cam.zoom,
      k: Record<string, () => void> = {
        ArrowLeft: () => {
          lienzo.cam.x -= p;
        },
        ArrowRight: () => {
          lienzo.cam.x += p;
        },
        ArrowUp: () => {
          lienzo.cam.y -= p;
        },
        ArrowDown: () => {
          lienzo.cam.y += p;
        },
        '+': () => acerca(1.25, innerWidth / 2, innerHeight / 2),
        '-': () => acerca(0.8, innerWidth / 2, innerHeight / 2),
        '0': () => verTodo(),
        Escape: () => salta?.(),
      };
    if (k[e.key]) {
      e.preventDefault();
      k[e.key]();
      lienzo.pedir();
    }
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
/** ¿Hay un bordado grande justo debajo del dedo? */
function bajoHilo(p: Vec): Bordado | undefined {
  const aire = Math.max(1.2, 12 / lienzo.cam.zoom);
  return D.bordadosVivos().find(b => {
    const m = montadas.get(b.id)?.m;
    return (
      m &&
      p.x > m.rect.x0 - aire &&
      p.x < m.rect.x1 + aire &&
      p.y > m.rect.y0 - aire &&
      p.y < m.rect.y1 + aire &&
      m.bordado!.hebras.some(s => Math.hypot((s.x0 + s.x1) / 2 - p.x, (s.y0 + s.y1) / 2 - p.y) < aire)
    );
  });
}
/** Giro pequeño y distinto para cada cosa: nadie pega recto. */
export const giroDe = (id: string) => {
  const r = azar(semillaDe('giro' + id));
  return (r() - 0.5) * (r() < 0.25 ? 0.2 : 0.09);
};
