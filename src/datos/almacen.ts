// Lo que vive en el dispositivo. Todo se guarda aquí primero.
export type Doc<T = unknown> = { clave: string; local: T; base: T | null; sha: string | null };
export type FotoLocal = { id: string; blob: Blob; subida: boolean };
let bd: Promise<IDBDatabase> | undefined;
const NOMBRE = 'puntada' + (import.meta.env.VITE_BD ?? '');
const abrir = () =>
  (bd ??= new Promise((ok, mal) => {
    const r = indexedDB.open(NOMBRE, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('docs', { keyPath: 'clave' });
      r.result.createObjectStore('fotos', { keyPath: 'id' });
      r.result.createObjectStore('ajustes');
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => r.result.close();
      ok(r.result);
    };
    r.onerror = () => {
      bd = undefined;
      mal(r.error);
    };
  }));
async function con<T>(tienda: string, modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await abrir();
  return new Promise((ok, mal) => {
    const t = d.transaction(tienda, modo),
      r = f(t.objectStore(tienda));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => mal(t.error ?? new Error('No se pudo guardar en el dispositivo'));
  });
}
export const doc = <T>(clave: string) => con<Doc<T> | undefined>('docs', 'readonly', s => s.get(clave));
export const docs = () => con<Doc[]>('docs', 'readonly', s => s.getAll());
export const guardaDoc = (d: Doc) => con('docs', 'readwrite', s => s.put(d));
// Safari no siempre deja guardar un Blob: se guardan los bytes y el tipo, que funciona en todas partes.
type FotoGuardada = { id: string; datos: ArrayBuffer; tipo: string; subida: boolean };
const aFoto = (f: FotoGuardada): FotoLocal => ({ id: f.id, blob: new Blob([f.datos], { type: f.tipo }), subida: f.subida });
export const fotoLocal = async (id: string) => {
  const f = await con<FotoGuardada | undefined>('fotos', 'readonly', s => s.get(id));
  return f && aFoto(f);
};
export const fotosLocales = async () => (await con<FotoGuardada[]>('fotos', 'readonly', s => s.getAll())).map(aFoto);
export const guardaFoto = async (f: FotoLocal) => {
  const datos = await f.blob.arrayBuffer();
  await con('fotos', 'readwrite', s => s.put({ id: f.id, datos, tipo: f.blob.type, subida: f.subida } satisfies FotoGuardada));
};
export const ajuste = <T>(k: string) => con<T | undefined>('ajustes', 'readonly', s => s.get(k));
export const ponAjuste = (k: string, v: unknown) => con('ajustes', 'readwrite', s => s.put(v, k));
export async function vaciar() {
  for (const t of ['docs', 'fotos']) await con(t, 'readwrite', s => s.clear());
}
