// Estado de la app: la tela abierta, los motivos propios, las fotos y la sincronización con el repo privado.
import * as A from './almacen';
import * as Api from './api';
import { fundir, igual } from './fusion';
import type { Bordado, Cosa, MotivoPropio, Muestrario, Tela } from './tipos';

export type Nube = 'al-dia' | 'pendiente' | 'enviando' | 'sin-conexion' | 'sin-frase' | 'error';
export const estado = {
  anio: new Date().getFullYear(),
  tela: { formato: 1, anio: 0, cosas: [], bordados: [] } as Tela,
  anios: [] as number[],
  motivos: [] as MotivoPropio[],
  nube: 'sin-frase' as Nube,
  aviso: '',
  cambios: 0,
};
const oyentes = new Set<(q: 'datos' | 'nube') => void>();
export const escucha = (f: (q: 'datos' | 'nube') => void) => {
  oyentes.add(f);
};
const avisa = (q: 'datos' | 'nube') => oyentes.forEach(f => f(q));
const vacia = (anio: number): Tela => ({ formato: 1, anio, cosas: [], bordados: [] });
const ruta = (k: string) => (k === 'motivos' ? 'motivos.json' : `telas/${k.slice(5)}.json`);
const ahora = () => new Date().toISOString();

export async function abrir(anio = estado.anio) {
  const d = await A.doc<Tela>('tela:' + anio);
  estado.anio = anio;
  estado.tela = d?.local ?? vacia(anio);
  if (!d) await A.guardaDoc({ clave: 'tela:' + anio, local: estado.tela, base: null, sha: null });
  estado.motivos = (await A.doc<Muestrario>('motivos'))?.local.motivos ?? [];
  await cuenta();
  avisa('datos');
}
async function cuenta() {
  const ds = await A.docs();
  estado.anios = ds
    .filter(d => d.clave.startsWith('tela:') && ((d.local as Tela).cosas.length || +d.clave.slice(5) === estado.anio))
    .map(d => +d.clave.slice(5))
    .sort((a, b) => b - a);
  let n = 0;
  for (const d of ds) {
    const l = filas(d.local),
      b = new Map((d.base ? filas(d.base) : []).map(c => [c.id, c]));
    n += l.filter(c => !igual(c, b.get(c.id))).length;
  }
  estado.cambios = n;
}
type F = { id: string; mod: string };
const filas = (v: unknown): F[] => (v as Muestrario).motivos ?? [...((v as Tela).cosas ?? []), ...((v as Tela).bordados ?? [])];
const esBordado = (f: F) => f.id.startsWith('b-');

let cola: Promise<unknown> = Promise.resolve();
const enFila = <T>(f: () => Promise<T>): Promise<T> => {
  const p = cola.then(f, f);
  cola = p.catch(() => {});
  return p;
};
/** Guarda en el dispositivo y deja la subida para después. */
export function guarda(cosas: Cosa[], anio = estado.anio, bordados: Bordado[] = []) {
  return enFila(async () => {
    const k = 'tela:' + anio,
      d = (await A.doc<Tela>(k)) ?? { clave: k, local: vacia(anio), base: null, sha: null };
    const m = new Map(d.local.cosas.map(c => [c.id, c]));
    for (const c of cosas) m.set(c.id, { ...c, mod: ahora() });
    const q = new Map((d.local.bordados ?? []).map(b => [b.id, b]));
    for (const b of bordados) q.set(b.id, { ...b, mod: ahora() });
    d.local = {
      formato: 1,
      anio,
      cosas: [...m.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
      bordados: [...q.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
    };
    await A.guardaDoc(d);
    if (anio === estado.anio) estado.tela = d.local;
    await cuenta();
    avisa('datos');
    pronto();
  });
}
export function guardaMotivo(m: MotivoPropio) {
  return enFila(async () => {
    const d = (await A.doc<Muestrario>('motivos')) ?? {
      clave: 'motivos',
      local: { formato: 1 as const, motivos: [] },
      base: null,
      sha: null,
    };
    d.local = { formato: 1, motivos: [...d.local.motivos.filter(q => q.id !== m.id), { ...m, mod: ahora() }] };
    await A.guardaDoc(d);
    estado.motivos = d.local.motivos;
    await cuenta();
    avisa('datos');
    pronto();
  });
}
export const vivas = () => estado.tela.cosas.filter(c => !c.borrada);
export const bordadosVivos = () => (estado.tela.bordados ?? []).filter(b => !b.borrado);
export const motivosVivos = () => estado.motivos.filter(m => !m.borrado);

export async function nuevaFoto(blob: Blob): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
  const id =
    Array.from(h.slice(0, 12), b => b.toString(16).padStart(2, '0')).join('') +
    (blob.type === 'image/png' ? '.png' : blob.type === 'image/webp' ? '.webp' : '.jpg');
  if (!(await A.fotoLocal(id))) await A.guardaFoto({ id, blob, subida: false });
  return id;
}
export async function blobDe(id: string): Promise<Blob> {
  const l = await A.fotoLocal(id);
  if (l) return l.blob;
  const b = await (await Api.pide('/datos/fotos/' + id + '?crudo=1', {}, 60000)).blob();
  const t = new Blob([b], { type: id.endsWith('png') ? 'image/png' : id.endsWith('webp') ? 'image/webp' : 'image/jpeg' });
  await A.guardaFoto({ id, blob: t, subida: true });
  return t;
}

let reloj = 0,
  sincronizando: Promise<void> | null = null,
  otraVez = false;
const pronto = () => {
  ponNube(navigator.onLine ? 'pendiente' : 'sin-conexion');
  clearTimeout(reloj);
  reloj = window.setTimeout(() => void sincroniza(), 1500);
};
function ponNube(n: Nube, aviso = '') {
  estado.nube = n;
  estado.aviso = aviso;
  avisa('nube');
}
export function sincroniza(): Promise<void> {
  if (sincronizando) {
    otraVez = true;
    return sincronizando;
  }
  return (sincronizando = pasada().finally(() => {
    sincronizando = null;
    if (otraVez) {
      otraVez = false;
      void sincroniza();
    }
  }));
}
async function pasada() {
  if (!(await A.ajuste('frase'))) return ponNube('sin-frase');
  if (!navigator.onLine) return ponNube('sin-conexion');
  ponNube('enviando');
  try {
    const lista = (await (await Api.pide('/telas')).json()) as { anio: number; sha: string }[];
    const claves = new Set([
      'motivos',
      'tela:' + estado.anio,
      ...lista.map(l => 'tela:' + l.anio),
      ...(await A.docs()).map(d => d.clave),
    ]);
    const shas = new Map(lista.map(l => ['tela:' + l.anio, l.sha]));
    for (const f of await A.fotosLocales())
      if (!f.subida) {
        await Api.subeFoto(f.id, f.blob);
        await A.guardaFoto({ ...f, subida: true });
      }
    let cambio = false;
    for (const k of claves) cambio = (await igualar(k, shas)) || cambio;
    if (cambio) {
      estado.motivos = (await A.doc<Muestrario>('motivos'))?.local.motivos ?? [];
      estado.tela = (await A.doc<Tela>('tela:' + estado.anio))!.local;
    }
    await cuenta();
    if (cambio) avisa('datos');
    ponNube(estado.cambios ? 'pendiente' : 'al-dia');
  } catch (e) {
    const f = e as Api.Fallo;
    await cuenta();
    if (f.estado === 0) {
      ponNube('sin-conexion');
      clearTimeout(reloj);
      reloj = window.setTimeout(() => void sincroniza(), 45000);
    } else if (f.estado === 401) {
      ponNube('sin-frase', 'La frase no vale');
    } else ponNube('error', f.message);
  }
}
async function igualar(k: string, shas: Map<string, string>): Promise<boolean> {
  let cambio = false;
  const de = (v: unknown) => (v ? filas(v) : []);
  const arma = (l: unknown[]) =>
    k === 'motivos'
      ? { formato: 1, motivos: l }
      : { formato: 1, anio: +k.slice(5), cosas: (l as F[]).filter(f => !esBordado(f)), bordados: (l as F[]).filter(esBordado) };
  for (let intento = 0; intento < 6; intento++) {
    let d = (await A.doc(k)) ?? { clave: k, local: arma([]), base: null, sha: null };
    const sucio = !igual(de(d.local), de(d.base));
    if (!sucio && d.sha && shas.get(k) === d.sha && !intento) return cambio;
    if (k !== 'motivos' && !shas.has(k) && !sucio && !intento) return cambio;
    const r = await Api.leeDoc(ruta(k));
    if (r && r.sha !== d.sha)
      await enFila(async () => {
        d = (await A.doc(k)) ?? d;
        const m = fundir(de(d.base), de(d.local), de(r.valor));
        if (!igual(m, de(d.local))) cambio = true;
        d = { clave: k, local: arma(m), base: r.valor, sha: r.sha };
        await A.guardaDoc(d);
      });
    if (igual(de(d.local), de(d.base))) return cambio;
    try {
      const envio = d.local,
        sha = await Api.escribeDoc(ruta(k), envio, r?.sha ?? null);
      await enFila(async () => {
        const x = (await A.doc(k))!;
        await A.guardaDoc({ ...x, base: envio, sha });
      });
      return cambio;
    } catch (e) {
      if (e instanceof Api.Fallo && (e.estado === 409 || e.estado === 422)) {
        await new Promise(q => setTimeout(q, 300 + Math.random() * 900 * (intento + 1)));
        continue;
      }
      throw e;
    }
  }
  throw new Api.Fallo(409, 'Hay cambios a la vez en otro sitio. Se volverá a intentar.');
}
export function vigila() {
  addEventListener('online', () => void sincroniza());
  addEventListener('offline', () => ponNube('sin-conexion'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sincroniza();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) void sincroniza();
  }, 60000);
}
export { avisa };
