// De lo que devuelve el Worker sobre una página a los campos de una cosa. Todo son datos: nunca se ejecuta nada.
import { CATEGORIAS } from './datos/tipos';
export type Leido = {
  nombre?: string;
  precio?: number;
  moneda?: string;
  tienda?: string;
  foto?: string;
  marca?: string;
  categoria?: string;
};
type Pagina = { url: string; estado: number; titulo: string; ld: string[]; meta: [string, string][] };
export function numero(t: unknown): number | undefined {
  if (typeof t === 'number') return t > 0 ? t : undefined;
  if (typeof t !== 'string') return undefined;
  let s = t.replace(/[^\d.,]/g, '');
  if (!s) return undefined;
  const c = s.lastIndexOf(','),
    p = s.lastIndexOf('.');
  if (c > p) s = s.replace(/\./g, '').replace(',', '.');
  else if (p > c && c >= 0) s = s.replace(/,/g, '');
  else if (c < 0 && (s.match(/\./g) ?? []).length > 1) s = s.replace(/\./g, '');
  else if (c < 0 && /^\d{1,3}\.\d{3}$/.test(s)) s = s.replace('.', '');
  const n = parseFloat(s);
  return n > 0 && n < 1e7 ? n : undefined;
}
const limpia = (t: unknown) => {
  if (typeof t !== 'string') return undefined;
  const e = document.createElement('textarea');
  e.innerHTML = t.replace(/</g, '&lt;');
  return e.value.replace(/\s+/g, ' ').trim() || undefined;
};
const PISTAS: [string, RegExp][] = [
  ['cocina', /cocin|sart[eé]n|olla|cafe|taza|tetera|vajilla|cuchill|plato|kitchen|mug/i],
  ['musica', /vinilo|\blp\b|guitarra|piano|teclado midi|altavoz|m[uú]sica|vinyl/i],
  [
    'tecnologia',
    /auricular|port[aá]til|c[aá]mara|monitor|tel[eé]fono|m[oó]vil|usb|consola|ratón|teclado|smart|headphone|laptop|camera/i,
  ],
  ['ropa', /zapat|camis|pantal|vestido|chaqueta|abrigo|bolso|mochila|sudadera|jersey|falda|gafas|reloj|shoe|shirt|jacket|bag/i],
  ['libros', /libro|novela|tapa (blanda|dura)|c[oó]mic|isbn|cuaderno|l[aá]piz|book/i],
  ['plantas', /planta|maceta|semilla|cactus|jard[ií]n/i],
  ['deporte', /bici|running|yoga|pesas|deport|raqueta|bal[oó]n|bike/i],
  ['viaje', /maleta|viaje|vuelo|camping|tienda de campa/i],
  [
    'casa',
    /silla|sof[aá]|l[aá]mpara|mesa|alfombra|estanter|cama|manta|espejo|cojín|jarr[oó]n|mueble|sill[oó]n|chair|lamp|table/i,
  ],
];
export const adivinaCategoria = (t: string) => PISTAS.find(([, r]) => r.test(t))?.[0];
/** «…/p/billy-estanteria-blanco-00263850/» → «Billy estanteria blanco». */
export function nombreDelLink(u: string): string | undefined {
  let ruta = new URL(u).pathname;
  try {
    ruta = decodeURIComponent(ruta);
  } catch {
    /* mal codificado: vale tal cual */
  }
  const t = ruta
    .split('/')
    .map(q =>
      q
        .replace(/\.\w{2,5}$/, '')
        .replace(/[-_+]+/g, ' ')
        .replace(/\b[a-z]?\d{5,}\b/gi, '')
        .trim(),
    )
    .filter(q => /[a-záéíóúñ]{3,}.* /i.test(q + ' '))
    .sort((a, b) => b.length - a.length)[0];
  return t ? t[0].toUpperCase() + t.slice(1, 90) : undefined;
}
/** `pedida` es el link que se pegó: si la tienda ha retirado el producto, suele mandar a otra página. */
export function interpreta(p: Pagina, pedida = p.url): Leido {
  const o: Leido = {};
  const cosas: Record<string, unknown>[] = [];
  const baja = (v: unknown, n = 0) => {
    if (n > 6 || !v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach(x => baja(x, n + 1));
    const x = v as Record<string, unknown>;
    cosas.push(x);
    for (const k of ['@graph', 'mainEntity', 'hasVariant', 'itemListElement', 'item']) baja(x[k], n + 1);
  };
  for (const t of p.ld)
    try {
      baja(JSON.parse(t));
    } catch {
      /* bloque roto */
    }
  const tipo = (x: Record<string, unknown>) => ([] as unknown[]).concat(x['@type'] as unknown).join(' ');
  const prod =
    cosas.find(x => /(^|\s|\/)(Product|IndividualProduct|Book|Vehicle)(\s|$)/.test(tipo(x))) ??
    cosas.find(x => /ProductGroup|ProductModel/.test(tipo(x)));
  const primera = (v: unknown): unknown =>
    Array.isArray(v)
      ? primera(v[0])
      : v && typeof v === 'object'
        ? primera((v as Record<string, unknown>).url ?? (v as Record<string, unknown>).contentUrl)
        : v;
  if (prod) {
    o.nombre = limpia(prod.name);
    o.foto = primera(prod.image) as string;
    const m = prod.brand as { name?: string } | string;
    o.marca = limpia(typeof m === 'string' ? m : m?.name);
    const of = ([] as unknown[])
      .concat(prod.offers ?? (prod.hasVariant as Record<string, unknown>[])?.[0]?.offers ?? [])
      .flatMap(f => {
        const g = f as Record<string, unknown>;
        return [g, ...(([] as unknown[]).concat(g?.offers ?? []) as Record<string, unknown>[])];
      });
    for (const f of of) {
      if (!f) continue;
      const e = ([] as unknown[]).concat(f.priceSpecification ?? [])[0] as Record<string, unknown> | undefined;
      o.precio ??= numero(f.price ?? f.lowPrice ?? e?.price);
      o.moneda ??= (f.priceCurrency ?? e?.priceCurrency) as string;
    }
  }
  const m = (...k: string[]) => {
    for (const q of k) {
      const v = p.meta.find(([a]) => a === q)?.[1];
      if (v) return v;
    }
    return undefined;
  };
  o.nombre ??= limpia(m('og:title', 'twitter:title', 'name')) ?? limpia(p.titulo);
  o.precio ??= numero(m('product:price:amount', 'og:price:amount', 'product:sale_price:amount', 'price', 'twitter:data1'));
  o.moneda ??= m('product:price:currency', 'og:price:currency', 'pricecurrency');
  o.foto ??= m('og:image:secure_url', 'og:image', 'twitter:image', 'image');
  const h = new URL(p.url).hostname.replace(/^www\d?\./, '');
  o.tienda = limpia(m('og:site_name', 'application-name')) ?? h;
  if (o.foto)
    try {
      o.foto = new URL(o.foto, p.url).href;
    } catch {
      o.foto = undefined;
    }
  if (o.nombre) {
    o.nombre = o.nombre
      .split(/\s[|–—]\s/)[0]
      .replace(new RegExp('\\s*[-:]\\s*' + o.tienda.replace(/[^\w ]/g, '.') + '.*$', 'i'), '')
      .slice(0, 110);
  }
  if (o.nombre) o.nombre = o.nombre.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
  // una portada o un muro de «¿eres un robot?» solo da el nombre de la tienda: eso no es un producto
  if (!o.nombre || o.nombre.toLowerCase() === o.tienda.toLowerCase() || o.nombre.toLowerCase() === h) delete o.nombre;
  if (!['EUR', 'USD', 'GBP', 'JPY'].includes(o.moneda ?? '')) o.moneda = o.precio && !o.moneda ? 'EUR' : undefined;
  const ruta = (u: string) => new URL(u).pathname.replace(/\/$/, '').toLowerCase();
  if (!prod && ruta(pedida) !== ruta(p.url) && !ruta(p.url).endsWith(ruta(pedida).split('/').pop()!)) {
    o.nombre = nombreDelLink(pedida);
    delete o.foto;
    delete o.precio;
    delete o.moneda;
  }
  o.categoria = adivinaCategoria(
    (o.nombre ?? '') + ' ' + (prod || pedida === p.url ? (m('og:description', 'description') ?? '') : ''),
  );
  if (!CATEGORIAS.some(c => c.id === o.categoria)) delete o.categoria;
  return o;
}
