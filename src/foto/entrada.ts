// Preparar una foto en el navegador: orientación, tamaño y peso. Y recortar el fondo, automático o a lazo.
import { lienzo2d, type Imagen } from './tratamiento';
const blobDe = (c: HTMLCanvasElement, t: string, q?: number) =>
  new Promise<Blob>((ok, mal) => c.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo preparar la foto'))), t, q));
export async function abreImagen(b: Blob): Promise<Imagen> {
  try {
    return await createImageBitmap(b, { imageOrientation: 'from-image' });
  } catch {
    return await new Promise<HTMLImageElement>((ok, mal) => {
      const u = URL.createObjectURL(b),
        i = new Image();
      i.onload = () => {
        ok(i);
        setTimeout(() => URL.revokeObjectURL(u), 4000);
      };
      i.onerror = () => {
        URL.revokeObjectURL(u);
        mal(new Error('No puedo abrir esa imagen'));
      };
      i.src = u;
    });
  }
}
/** Original en color, como mucho 2000 px. */
export async function prepara(b: Blob, max = 2000): Promise<{ blob: Blob; w: number; h: number }> {
  const i = await abreImagen(b),
    k = Math.min(1, max / Math.max(i.width, i.height));
  const [c, x] = lienzo2d(i.width * k, i.height * k);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(i, 0, 0, c.width, c.height);
  return { blob: await blobDe(c, 'image/jpeg', 0.87), w: c.width, h: c.height };
}
export async function pequena(b: Blob): Promise<string> {
  return await new Promise<string>(async ok => {
    const p = await prepara(b, 768);
    const l = new FileReader();
    l.onload = () => ok(l.result as string);
    l.readAsDataURL(p.blob);
  });
}
type Alfa = { a: Float32Array | Uint8Array; w: number; h: number };
async function remata(i: Imagen, m: Alfa): Promise<{ blob: Blob; w: number; h: number }> {
  const k = Math.min(1, 1300 / Math.max(i.width, i.height)),
    W = Math.round(i.width * k),
    H = Math.round(i.height * k);
  const [mc, mx] = lienzo2d(m.w, m.h),
    d = mx.createImageData(m.w, m.h);
  for (let q = 0; q < m.a.length; q++) d.data[q * 4 + 3] = m.a[q];
  mx.putImageData(d, 0, 0);
  const [c, x] = lienzo2d(W, H);
  x.imageSmoothingQuality = 'high';
  x.drawImage(i, 0, 0, W, H);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(mc, 0, 0, W, H);
  const p = x.getImageData(0, 0, W, H).data;
  let x0 = W,
    y0 = H,
    x1 = 0,
    y1 = 0,
    n = 0;
  for (let y = 0; y < H; y++)
    for (let a = 0; a < W; a++)
      if (p[(y * W + a) * 4 + 3] > 90) {
        n++;
        if (a < x0) x0 = a;
        if (a > x1) x1 = a;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (n < W * H * 0.01) throw new Error('No he encontrado el objeto. Prueba con el lazo.');
  const [r, rx] = lienzo2d(x1 - x0 + 1, y1 - y0 + 1);
  rx.drawImage(c, -x0, -y0);
  const w = await blobDe(r, 'image/webp', 0.9);
  return { blob: w.type === 'image/webp' ? w : await blobDe(r, 'image/png'), w: r.width, h: r.height };
}
/** Fondo liso (la típica foto de tienda): se vacía desde los bordes, sin descargar nada. */
export async function recorteLiso(b: Blob): Promise<{ blob: Blob; w: number; h: number } | null> {
  const i = await abreImagen(b),
    k = 640 / Math.max(i.width, i.height),
    [c, x] = lienzo2d(i.width * k, i.height * k),
    W = c.width,
    H = c.height;
  x.drawImage(i, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data;
  const bo: number[] = [];
  for (let a = 0; a < W; a++) bo.push(a, (H - 1) * W + a);
  for (let y = 0; y < H; y++) bo.push(y * W, y * W + W - 1);
  const med = [0, 1, 2].map(s => bo.map(q => d[q * 4 + s]).sort((a, b) => a - b)[bo.length >> 1]);
  const dist = (q: number) => Math.abs(d[q * 4] - med[0]) + Math.abs(d[q * 4 + 1] - med[1]) + Math.abs(d[q * 4 + 2] - med[2]);
  if (bo.filter(q => dist(q) > 42).length > bo.length * 0.12) return null;
  const f = new Uint8Array(W * H),
    pila = bo.filter(q => dist(q) < 42);
  pila.forEach(q => (f[q] = 1));
  while (pila.length) {
    const q = pila.pop()!,
      a = q % W;
    for (const v of [a ? q - 1 : -1, a < W - 1 ? q + 1 : -1, q - W, q + W])
      if (v >= 0 && v < W * H && !f[v] && dist(v) < 38) {
        f[v] = 1;
        pila.push(v);
      }
  }
  const s = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++)
    for (let a = 1; a < W - 1; a++) {
      let n = 0;
      for (let j = -1; j < 2; j++) for (let e = -1; e < 2; e++) n += 1 - f[(y + j) * W + a + e];
      s[y * W + a] = n < 5 ? 0 : Math.min(255, (n - 4) * 51);
    }
  return remata(i, { a: s, w: W, h: H });
}
/** Lazo a mano: puntos de 0 a 1. */
export async function recorteLazo(b: Blob, p: [number, number][]) {
  const i = await abreImagen(b),
    [c, x] = lienzo2d(900, (900 * i.height) / i.width);
  x.beginPath();
  p.forEach(([u, v], k) => (k ? x.lineTo(u * c.width, v * c.height) : x.moveTo(u * c.width, v * c.height)));
  x.closePath();
  x.fill();
  const d = x.getImageData(0, 0, c.width, c.height).data,
    a = new Uint8Array(c.width * c.height);
  for (let q = 0; q < a.length; q++) a[q] = d[q * 4 + 3];
  return remata(i, { a, w: c.width, h: c.height });
}
/** Con modelo (U²-Netp). El modelo y su motor se bajan solo la primera vez que se usa. */
export async function recorteListo(b: Blob, avance: (t: string) => void) {
  const liso = await recorteLiso(b);
  if (liso) return liso;
  avance('Descargando el recortador (solo la primera vez)…');
  const ort = await import('onnxruntime-web/wasm');
  const base = import.meta.env.BASE_URL;
  ort.env.wasm.numThreads = 1;
  const s = await ort.InferenceSession.create(base + 'recorte/u2netp.onnx', { executionProviders: ['wasm'] });
  avance('Recortando…');
  const i = await abreImagen(b),
    N = 320,
    [, x] = lienzo2d(N, N);
  x.drawImage(i, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data;
  let mx = 1;
  for (let q = 0; q < d.length; q++) if (q % 4 < 3 && d[q] > mx) mx = d[q];
  const t = new Float32Array(3 * N * N),
    M = [0.485, 0.456, 0.406],
    D = [0.229, 0.224, 0.225];
  for (let q = 0; q < N * N; q++) for (let c = 0; c < 3; c++) t[c * N * N + q] = (d[q * 4 + c] / mx - M[c]) / D[c];
  const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) });
  const o = r[s.outputNames[0]].data as Float32Array;
  let lo = 1e9,
    hi = -1e9;
  for (const v of o) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const a = new Uint8Array(N * N);
  for (let q = 0; q < a.length; q++) {
    const v = (o[q] - lo) / (hi - lo || 1);
    a[q] = 255 * Math.min(1, Math.max(0, (v - 0.3) / 0.4));
  }
  await s.release();
  return remata(i, { a, w: N, h: N });
}
