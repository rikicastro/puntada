// Qué direcciones se pueden visitar. Nada local ni privado.
export function ipPrivada(ip: string): boolean {
  const h = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const [a, b, c] = h.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b < 128) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b < 32) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113)
    );
  }
  if (h.includes(':'))
    return (
      !/^[23]/.test(h) || h.startsWith('2001:db8') || h.startsWith('2002:') || h.startsWith('2001:0:') || h.startsWith('2001::')
    );
  return false;
}
export function urlValida(t: string): URL {
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    throw new Error('Ese link no es válido');
  }
  const h = u.hostname.toLowerCase();
  if (!/^https?:$/.test(u.protocol)) throw new Error('Solo valen links http y https');
  if (u.username || u.password || (u.port && !['80', '443'].includes(u.port))) throw new Error('Ese link no se puede leer');
  const lit = h.startsWith('[') || /^[\d.]+$/.test(h);
  if (
    lit
      ? ipPrivada(h) || !/^\d+\.\d+\.\d+\.\d+$|^\[/.test(h)
      : !h.includes('.') || /\.(local|internal|localhost|lan|home|corp|arpa|test|onion)\.?$/.test(h)
  )
    throw new Error('Esa dirección no está permitida');
  return u;
}
async function resuelve(h: string) {
  if (h.startsWith('[') || /^[\d.]+$/.test(h)) return;
  const r = await Promise.all(
    ['A', 'AAAA'].map(t =>
      fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(h)}&type=${t}`, {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(4000),
      }).then(q => q.json() as Promise<{ Answer?: { type: number; data: string }[] }>),
    ),
  );
  const ips = r
    .flatMap(q => q.Answer ?? [])
    .filter(a => a.type === 1 || a.type === 28)
    .map(a => a.data);
  if (!ips.length) throw new Error('No encuentro esa web');
  if (ips.some(ipPrivada)) throw new Error('Esa dirección no está permitida');
}
export async function visita(t: string, acepta: string, ms = 9000): Promise<{ r: Response; url: string }> {
  let u = urlValida(t);
  const s = AbortSignal.timeout(ms);
  for (let i = 0; i < 6; i++) {
    await resuelve(u.hostname);
    const r = await fetch(u, {
      redirect: 'manual',
      signal: s,
      headers: {
        Accept: acepta,
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.6',
        'User-Agent': 'Mozilla/5.0 (compatible; puntada/1.0)',
      },
    });
    const l = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && l) {
      await r.body?.cancel();
      u = urlValida(new URL(l, u).href);
      continue;
    }
    return { r, url: u.href };
  }
  throw new Error('Demasiadas redirecciones');
}
/** Corta el cuerpo si pasa del tamaño máximo. */
export function tope(max: number, corta = false) {
  let n = 0;
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(c, k) {
      n += c.byteLength;
      if (n > max) {
        if (corta) k.terminate();
        else k.error(new Error('Demasiado grande'));
      } else k.enqueue(c);
    },
  });
}
