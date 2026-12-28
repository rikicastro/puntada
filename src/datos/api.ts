// Conversación con el Worker. La frase viaja solo en la cabecera.
import { ajuste } from './almacen';
export const API: string = import.meta.env.VITE_API ?? 'https://puntada.rikicastro.workers.dev';
export class Fallo extends Error {
  constructor(
    public estado: number,
    m: string,
  ) {
    super(m);
  }
}
export async function pide(ruta: string, op: RequestInit = {}, ms = 20000): Promise<Response> {
  const frase = await ajuste<string>('frase');
  if (!frase) throw new Fallo(401, 'Falta la frase de acceso');
  let r: Response;
  try {
    r = await fetch(API + ruta, {
      ...op,
      cache: 'no-store',
      signal: AbortSignal.timeout(ms),
      headers: { ...(op.headers as Record<string, string>), Authorization: 'Bearer ' + encodeURIComponent(frase) },
    });
  } catch {
    throw new Fallo(0, 'Sin conexión');
  }
  if (!r.ok) {
    const t = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Fallo(r.status, t.error ?? 'Error ' + r.status);
  }
  return r;
}
export const aBase64 = (b: Blob): Promise<string> =>
  new Promise((ok, mal) => {
    const l = new FileReader();
    l.onload = () => ok((l.result as string).split(',')[1] ?? '');
    l.onerror = () => mal(l.error);
    l.readAsDataURL(b);
  });
export const deBase64 = (t: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));
export async function leeDoc<T>(ruta: string): Promise<{ sha: string; valor: T } | null> {
  let r: Response;
  try {
    r = await pide('/datos/' + ruta);
  } catch (e) {
    if (e instanceof Fallo && e.estado === 404) return null;
    throw e;
  }
  const j = (await r.json()) as { sha: string; content: string; encoding: string };
  const t = j.encoding === 'base64' && j.content ? deBase64(j.content) : await (await pide('/datos/' + ruta + '?crudo=1')).text();
  return { sha: j.sha, valor: JSON.parse(t) };
}
export async function escribeDoc(ruta: string, valor: unknown, sha: string | null): Promise<string> {
  const b = await aBase64(new Blob([JSON.stringify(valor, null, 1)]));
  const r = await pide('/datos/' + ruta, { method: 'PUT', body: b, headers: sha ? { 'X-Sha': sha } : {} });
  return ((await r.json()) as { sha: string }).sha;
}
export async function subeFoto(id: string, b: Blob) {
  try {
    await pide('/datos/fotos/' + id, { method: 'PUT', body: await aBase64(b) }, 90000);
  } catch (e) {
    if (!(e instanceof Fallo && (e.estado === 409 || e.estado === 422))) throw e;
  }
} // 409 o 422: ya estaba, y es la misma
