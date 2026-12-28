// Fusión a tres bandas, cosa a cosa y campo a campo. `base` es lo último que los dos lados tenían igual.
type Fila = { id: string; mod: string; borrada?: boolean; borrado?: boolean; otra?: unknown };
export function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>;
  const k = new Set([...Object.keys(x), ...Object.keys(y)]);
  for (const q of k) if (!igual(x[q], y[q])) return false;
  return true;
}
// moverla en dos sitios no es perder nada: gana la última. En lo demás se guardan las dos versiones.
const SIN_CHOQUE = new Set(['mod', 'lugar', 'revisar', 'otra']);
export function fundirCosa<T extends Fila>(base: T | undefined, mia: T, suya: T): T {
  if (igual(mia, suya)) return mia;
  const nueva = mia.mod >= suya.mod ? mia : suya,
    vieja = nueva === mia ? suya : mia;
  const r = {} as Record<string, unknown>;
  let choque = false;
  const B = (base ?? {}) as Record<string, unknown>,
    M = mia as Record<string, unknown>,
    S = suya as Record<string, unknown>;
  for (const k of new Set([...Object.keys(M), ...Object.keys(S)])) {
    let v: unknown;
    if (igual(M[k], S[k])) v = M[k];
    else if (base && igual(M[k], B[k])) v = S[k];
    else if (base && igual(S[k], B[k])) v = M[k];
    else {
      v = (nueva as Record<string, unknown>)[k];
      if (!SIN_CHOQUE.has(k)) choque = true;
    }
    if (v !== undefined) r[k] = v;
  }
  // borrar en un sitio y cambiar en otro: se conserva
  for (const k of ['borrada', 'borrado'])
    if (r[k] && base && !B[k]) {
      const otra = M[k] ? S : M;
      const cambio = Object.keys(otra).some(q => q !== 'mod' && q !== k && !igual(otra[q], B[q]));
      if (cambio) delete r[k];
    }
  if (choque) {
    const { otra: _, ...v } = vieja;
    r.otra = v;
  }
  r.mod = nueva.mod;
  return r as T;
}
export function fundir<T extends Fila>(base: T[], mias: T[], suyas: T[]): T[] {
  const B = new Map(base.map(c => [c.id, c])),
    S = new Map(suyas.map(c => [c.id, c])),
    v = new Set<string>();
  const o: T[] = [];
  for (const m of mias) {
    v.add(m.id);
    const s = S.get(m.id);
    o.push(s ? fundirCosa(B.get(m.id), m, s) : m);
  }
  for (const s of suyas) if (!v.has(s.id)) o.push(s);
  return o.sort((a, b) => (a.id < b.id ? -1 : 1));
}
