// ZIP sin comprimir: las fotos ya vienen comprimidas y así no hace falta ninguna librería.
const T = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function hacerZip(l: { nombre: string; datos: Uint8Array }[]): Blob {
  const e = new TextEncoder(),
    partes: Uint8Array[] = [],
    ind: Uint8Array[] = [];
  let pos = 0,
    tam = 0;
  for (const f of l) {
    const n = e.encode(f.nombre),
      c = crc(f.datos),
      cab = (central: boolean) => {
        const b = new DataView(new ArrayBuffer(central ? 46 : 30));
        let o = 0;
        const s = (v: number) => {
            b.setUint16(o, v, true);
            o += 2;
          },
          w = (v: number) => {
            b.setUint32(o, v, true);
            o += 4;
          };
        w(central ? 0x02014b50 : 0x04034b50);
        if (central) s(20);
        s(20);
        s(0x800);
        s(0);
        s(0);
        s(0x5a21);
        w(c);
        w(f.datos.length);
        w(f.datos.length);
        s(n.length);
        s(0);
        if (central) {
          s(0);
          s(0);
          s(0);
          w(0);
          w(pos);
        }
        return new Uint8Array(b.buffer);
      };
    const cc = cab(true);
    ind.push(cc, n);
    tam += cc.length + n.length;
    const lo = cab(false);
    partes.push(lo, n, f.datos);
    pos += lo.length + n.length + f.datos.length;
  }
  const b = new DataView(new ArrayBuffer(22));
  b.setUint32(0, 0x06054b50, true);
  b.setUint16(8, l.length, true);
  b.setUint16(10, l.length, true);
  b.setUint32(12, tam, true);
  b.setUint32(16, pos, true);
  return new Blob([...partes, ...ind, new Uint8Array(b.buffer)] as BlobPart[], { type: 'application/zip' });
}
export async function leerZip(blob: Blob): Promise<Map<string, Uint8Array>> {
  const b = new Uint8Array(await blob.arrayBuffer()),
    v = new DataView(b.buffer);
  let f = b.length - 22;
  while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) throw new Error('El archivo no es un ZIP válido');
  const n = v.getUint16(f + 10, true);
  let p = v.getUint32(f + 16, true);
  const o = new Map<string, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const met = v.getUint16(p + 10, true),
      c = v.getUint32(p + 16, true),
      com = v.getUint32(p + 20, true),
      ln = v.getUint16(p + 28, true),
      le = v.getUint16(p + 30, true),
      lc = v.getUint16(p + 32, true),
      loc = v.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(b.subarray(p + 46, p + 46 + ln));
    const d0 = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true);
    let d: Uint8Array = b.slice(d0, d0 + com);
    if (met === 8)
      d = new Uint8Array(
        await new Response(new Blob([d as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),
      );
    else if (met) throw new Error('ZIP con una compresión que no conozco');
    if (crc(d) !== c) throw new Error('El ZIP está dañado: ' + nombre);
    if (!nombre.endsWith('/')) o.set(nombre, d);
    p += 46 + ln + le + lc;
  }
  return o;
}
