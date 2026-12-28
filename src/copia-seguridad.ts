// Copia de seguridad: un ZIP con los mismos archivos que hay en el repo privado.
import * as A from './datos/almacen';
import { abrir, blobDe, estado, sincroniza } from './datos/estado';
import type { MotivoPropio, Muestrario, Tela } from './datos/tipos';
import { hacerZip, leerZip } from './datos/zip';

const fotosDe = (t: Tela) =>
  t.cosas.flatMap(c => [c.foto?.id, c.recorte?.id, c.otra?.foto?.id, c.otra?.recorte?.id]).filter(Boolean) as string[];
export async function hazCopia(avance: (t: string) => void): Promise<Blob> {
  const e = new TextEncoder(),
    l: { nombre: string; datos: Uint8Array }[] = [],
    fotos = new Set<string>();
  for (const d of await A.docs()) {
    l.push({
      nombre: d.clave === 'motivos' ? 'motivos.json' : `telas/${d.clave.slice(5)}.json`,
      datos: e.encode(JSON.stringify(d.local, null, 1)),
    });
    if (d.clave !== 'motivos') fotosDe(d.local as Tela).forEach(f => fotos.add(f));
  }
  let n = 0;
  for (const f of fotos) {
    avance(`Guardando foto ${++n} de ${fotos.size}…`);
    l.push({ nombre: 'fotos/' + f, datos: new Uint8Array(await (await blobDe(f)).arrayBuffer()) });
  }
  return hacerZip(l);
}
type Fila = { id: string; mod: string };
/** Añade lo que falte y actualiza lo que en la copia sea más nuevo. Nunca borra lo que ya hay. */
const junta = <T extends Fila>(hay: T[], trae: T[]): T[] => {
  const m = new Map(hay.map(c => [c.id, c]));
  for (const c of trae) {
    const a = m.get(c.id);
    if (!a || a.mod < c.mod) m.set(c.id, c);
  }
  return [...m.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
};
export async function traeCopia(b: Blob): Promise<number> {
  const z = await leerZip(b),
    t = new TextDecoder(),
    telas: Tela[] = [];
  let motivos: MotivoPropio[] = [];
  // primero se comprueba todo; solo entonces se toca algo
  for (const [n, d] of z) {
    if (/^telas\/\d{4}\.json$/.test(n)) {
      const q = JSON.parse(t.decode(d)) as Tela;
      if (q.formato !== 1 || !Array.isArray(q.cosas) || q.cosas.some(c => typeof c.id !== 'string' || !c.lugar || !c.labor))
        throw new Error('La copia no tiene el formato esperado');
      telas.push({ ...q, anio: +n.slice(6, 10), bordados: q.bordados ?? [] });
    }
    if (n === 'motivos.json') motivos = (JSON.parse(t.decode(d)) as Muestrario).motivos ?? [];
  }
  if (!telas.length && !motivos.length) throw new Error('Ese ZIP no es una copia de Puntada');
  for (const [n, d] of z) {
    const id = n.match(/^fotos\/([a-f0-9]{24}\.(jpg|png|webp))$/)?.[1];
    if (id && !(await A.fotoLocal(id)))
      await A.guardaFoto({
        id,
        blob: new Blob([d as BlobPart], {
          type: id.endsWith('png') ? 'image/png' : id.endsWith('webp') ? 'image/webp' : 'image/jpeg',
        }),
        subida: false,
      });
  }
  let n = 0;
  for (const q of telas) {
    const k = 'tela:' + q.anio,
      d = (await A.doc<Tela>(k)) ?? {
        clave: k,
        local: { formato: 1 as const, anio: q.anio, cosas: [], bordados: [] },
        base: null,
        sha: null,
      };
    n += q.cosas.filter(c => !c.borrada).length;
    d.local = {
      formato: 1,
      anio: q.anio,
      cosas: junta(d.local.cosas, q.cosas),
      bordados: junta(d.local.bordados ?? [], q.bordados),
    };
    await A.guardaDoc(d);
  }
  if (motivos.length) {
    const d = (await A.doc<Muestrario>('motivos')) ?? {
      clave: 'motivos',
      local: { formato: 1 as const, motivos: [] },
      base: null,
      sha: null,
    };
    d.local = { formato: 1, motivos: junta(d.local.motivos, motivos) };
    await A.guardaDoc(d);
  }
  await abrir(estado.anio);
  void sincroniza();
  return n;
}
export function descarga(b: Blob, nombre: string) {
  const f = new File([b], nombre, { type: b.type });
  const tactil = matchMedia('(pointer: coarse)').matches;
  if (tactil && navigator.canShare?.({ files: [f] })) {
    void navigator.share({ files: [f] }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
