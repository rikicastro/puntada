// Lo que vive en el dispositivo. Todo se guarda aquí primero.
export type Doc<T = unknown> = { clave: string; local: T; base: T | null; sha: string | null };
export type FotoLocal = { id: string; blob: Blob; subida: boolean };
let bd: Promise<IDBDatabase> | undefined;
const NOMBRE = 'puntada' + (import.meta.env.VITE_BD ?? '');
const abrir = () => bd ??= new Promise((ok, mal) => { const r = indexedDB.open(NOMBRE, 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'clave' }); r.result.createObjectStore('fotos', { keyPath: 'id' }); r.result.createObjectStore('ajustes'); }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => { bd = undefined; mal(r.error); }; });
async function con<T>(tienda: string, modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { const d = await abrir(); return new Promise((ok, mal) => { const t = d.transaction(tienda, modo), r = f(t.objectStore(tienda)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => mal(t.error ?? new Error('No se pudo guardar en el dispositivo')); }); }
export const doc = <T>(clave: string) => con<Doc<T> | undefined>('docs', 'readonly', s => s.get(clave));
export const docs = () => con<Doc[]>('docs', 'readonly', s => s.getAll());
export const guardaDoc = (d: Doc) => con('docs', 'readwrite', s => s.put(d));
export const fotoLocal = (id: string) => con<FotoLocal | undefined>('fotos', 'readonly', s => s.get(id));
export const fotosLocales = () => con<FotoLocal[]>('fotos', 'readonly', s => s.getAll());
export const guardaFoto = (f: FotoLocal) => con('fotos', 'readwrite', s => s.put(f));
export const ajuste = <T>(k: string) => con<T | undefined>('ajustes', 'readonly', s => s.get(k));
export const ponAjuste = (k: string, v: unknown) => con('ajustes', 'readwrite', s => s.put(v, k));
export async function vaciar() { for (const t of ['docs', 'fotos']) await con(t, 'readwrite', s => s.clear()); }
