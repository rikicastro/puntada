// La ficha: una etiqueta tejida con los datos, y debajo lo que se puede hacer.
import { hex, HILOS, MEZCLAS } from '../bordado/hilos';
import { bloqueDe, mirar, TRAZOS } from '../bordado/composicion';
import { admite } from '../bordado/letras';
import { altoDe, CATEGORIAS, dinero, fecha, nuevoId, type Bordado, type Cosa, type Estado } from '../datos/tipos';
import {
  buscaSitio,
  cose,
  descose,
  lienzo,
  mueve,
  muestraEnColor,
  pideFoto,
  ponBordado,
  previsualiza,
  refresca,
  repasaGrandes,
  saltaCosido,
  verCosa,
} from '../mesa';
import { D } from './comun';
import { abre, avisa, campo, cierraHoja, h, opciones } from './dom';
import { editar } from './nueva';

const googleShopping = (t: string) => 'https://www.google.com/search?tbm=shop&hl=es&q=' + encodeURIComponent(t);
const busca = (id: string) => D.vivas().find(c => c.id === id);

export async function ponEstado(c: Cosa, e: Estado) {
  if (c.estado === e) return;
  const hoy = new Date().toISOString(),
    q: Cosa = { ...c, estado: e };
  if (e === 'comprado') q.comprada = hoy;
  if (e === 'descosido') q.descosida = hoy;
  if (e === 'quiero') {
    delete q.comprada;
    delete q.descosida;
  }
  if (e === 'descosido') await descose(c.id, () => D.guarda([q]));
  else {
    const lista = c.estado === 'descosido' ? { ...buscaSitio(q, true) } : q;
    await cose(c.id, () => D.guarda([lista]), { segundos: c.estado === 'descosido' ? 2.6 : 2, posar: c.estado === 'descosido' });
  }
  await repasaGrandes();
}

export function ficha(id: string) {
  const c = busca(id);
  if (!c) return;
  const cat = CATEGORIAS.find(k => k.id === c.categoria)?.nombre ?? '';
  const foto = h('img', { class: 'previa', alt: c.nombre ? 'Foto de ' + c.nombre : 'Foto', hidden: true });
  let url = '';
  const f = c.foto;
  if (f && c.tratamiento === 'bn-color')
    void D.blobDe(f.id)
      .then(b => {
        foto.src = url = URL.createObjectURL(b);
        foto.hidden = false;
      })
      .catch(() => {});
  const fechas = [
    `Apuntado el ${fecha(c.creada)}`,
    c.estado === 'comprado' && c.comprada ? `comprado el ${fecha(c.comprada)}` : '',
    c.estado === 'descosido' && c.descosida ? `descosido el ${fecha(c.descosida)}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const tejida = h(
    'div',
    { class: 'tejida' },
    h('h3', {}, c.nombre || 'Sin nombre'),
    c.precio !== undefined && h('div', { class: 'precio' }, dinero(c.precio, c.moneda)),
    (c.tienda || c.link) &&
      h(
        'p',
        {},
        c.link
          ? h('a', { href: c.link, target: '_blank', rel: 'noopener noreferrer' }, 'Ver en ' + (c.tienda || 'la tienda'))
          : c.tienda,
      ),
    c.nota && h('p', { class: 'escrita' }, c.nota),
    h('p', { class: 'nota' }, [cat, ...c.etiquetas].join(', ')),
    h('p', { class: 'nota' }, fechas),
  );
  const otra = c.otra;
  const choque =
    otra &&
    h(
      'div',
      { class: 'choque' },
      h('p', {}, 'Se cambió a la vez en dos sitios. Esta es la última versión; la otra decía:'),
      h(
        'p',
        {},
        h('b', {}, [otra.nombre, dinero(otra.precio, otra.moneda), otra.nota].filter(Boolean).join(', ') || 'otra costura'),
      ),
      h(
        'div',
        { class: 'fila' },
        h(
          'button',
          {
            type: 'button',
            class: 'boton',
            onclick: async () => {
              const { otra: _, ...q } = c;
              await D.guarda([q]);
              ficha(id);
            },
          },
          'Quedarme con esta',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'boton',
            onclick: async () => {
              await D.guarda([{ ...otra, lugar: c.lugar }]);
              refresca();
              ficha(id);
            },
          },
          'Usar la otra',
        ),
      ),
    );
  const acciones = h(
    'div',
    { class: 'menu' },
    h('button', { type: 'button', onclick: () => editar(c) }, 'Editar datos, bordado o hilo'),
    c.estado !== 'descosido' && h('button', { type: 'button', onclick: () => colocarla(id) }, 'Mover, girar o agrandar'),
    c.nombre &&
      h('button', { type: 'button', onclick: () => open(googleShopping(c.nombre), '_blank', 'noopener') }, 'Buscar en tiendas'),
    h('button', { type: 'button', class: 'mal', onclick: () => borra(c) }, 'Borrar del todo'),
  );
  abre(
    'Ficha',
    [
      foto,
      choque || '',
      tejida,
      opciones(
        'Estado',
        [
          { v: 'quiero', t: 'Lo quiero' },
          { v: 'comprado', t: 'Comprado' },
          { v: 'descosido', t: 'Ya no me interesa' },
        ],
        c.estado,
        v => {
          cierraHoja();
          verCosa(c);
          void ponEstado(c, v as Estado).then(() => {
            if (v === 'descosido')
              avisa(
                'Descosido. Quedan los agujeritos.',
                {
                  texto: 'Recuperar',
                  hace: () => {
                    const q = busca(id);
                    if (q) void ponEstado(q, 'quiero');
                  },
                },
                9000,
              );
          });
        },
      ),
      acciones,
    ].filter(Boolean) as Node[],
    {
      clase: 'ficha',
      alCerrar: () => {
        URL.revokeObjectURL(url);
        muestraEnColor('');
      },
    },
  );
  muestraEnColor(id);
  verCosa(c);
}
function borra(c: Cosa) {
  abre('Borrar del todo', [
    h(
      'p',
      {},
      `«${c.nombre || 'Esta cosa'}» desaparecerá de la tela, sin agujeritos ni marca. Si solo has cambiado de idea, usa «Ya no me interesa», que se puede recuperar.`,
    ),
    h(
      'div',
      { class: 'fila', style: 'margin-top:18px' },
      h('button', { type: 'button', class: 'boton', onclick: () => ficha(c.id) }, 'Dejarla'),
      h(
        'button',
        {
          type: 'button',
          class: 'boton fuerte',
          onclick: async () => {
            cierraHoja();
            await D.guarda([{ ...c, borrada: true }]);
            refresca();
            await repasaGrandes();
            avisa('Borrada.', { texto: 'Deshacer', hace: () => void D.guarda([{ ...c }]).then(refresca) }, 9000);
          },
        },
        'Borrar',
      ),
    ),
  ]);
}

/** Tamaño, giro y capa. Se puede seguir arrastrando con el dedo mientras está abierto. */
export function colocarla(id: string) {
  const c0 = busca(id);
  if (!c0) return;
  let c = structuredClone(c0),
    hecho = false;
  const prueba = () => {
    const a = busca(id);
    if (a) {
      c.lugar.x = a.lugar.x;
      c.lugar.y = a.lugar.y;
    }
    previsualiza(c);
  };
  const rango = (n: string, min: number, max: number, paso: number, v: number, pon: (v: number) => void) =>
    campo(
      n,
      h('input', {
        type: 'range',
        min,
        max,
        step: paso,
        value: v,
        oninput: (e: Event) => {
          pon(+(e.target as HTMLInputElement).value);
          prueba();
        },
      }),
    );
  abre(
    'Colocar',
    [
      h('p', { class: 'nota' }, 'Puedes arrastrarla por la tela mientras tanto: en el móvil, deja el dedo puesto un momento.'),
      rango('Tamaño', 16, 110, 1, c.lugar.ancho, v => {
        c.lugar.ancho = v;
      }),
      rango('Giro', -14, 14, 0.5, (c.lugar.giro * 180) / Math.PI, v => {
        c.lugar.giro = (v * Math.PI) / 180;
      }),
      h(
        'div',
        { class: 'fila' },
        h(
          'button',
          {
            type: 'button',
            class: 'boton',
            onclick: () => {
              c.lugar.z = Math.max(...D.vivas().map(q => q.lugar.z)) + 1;
              prueba();
            },
          },
          'Traer encima',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'boton',
            onclick: () => {
              c.lugar.z = Math.min(...D.vivas().map(q => q.lugar.z)) - 1;
              prueba();
            },
          },
          'Llevar debajo',
        ),
      ),
    ],
    {
      pie: h(
        'button',
        {
          type: 'button',
          class: 'boton fuerte ancho',
          onclick: async () => {
            hecho = true;
            const ahora = busca(id);
            if (ahora) {
              c.lugar.x = ahora.lugar.x;
              c.lugar.y = ahora.lugar.y;
            }
            previsualiza(null);
            cierraHoja();
            if (c.labor.forma === 'bloque' && c.lugar.ancho !== c0.lugar.ancho) c = await rehazBloque(c);
            await mueve(c);
          },
        },
        'Dejarla así',
      ),
      alCerrar: () => {
        if (!hecho) {
          previsualiza(null);
          refresca();
        }
      },
    },
  );
  verCosa(c);
}
async function rehazBloque(c: Cosa): Promise<Cosa> {
  const f = c.tratamiento === 'recorte' && c.recorte ? c.recorte : c.foto;
  if (!f) return c;
  const i = await pideFoto(f.id),
    w = c.lugar.ancho;
  return { ...c, labor: { ...c.labor, bloque: bloqueDe(i, w, altoDe(c, w), c.labor.variante, c.labor.semilla, mirar(i)) } };
}

/** Un bordado grande: cambiarlo, escribir algo propio o descoserlo. */
export function fichaBordado(b?: Bordado) {
  const nuevo = !b,
    p = lienzo.cam;
  let q: Bordado = b
    ? structuredClone(b)
    : {
        id: 'b-' + nuevoId(),
        forma: 'letras',
        texto: 'ojalá',
        x: Math.round(p.x),
        y: Math.round(p.y),
        escala: 11,
        hilos: ['rojo'],
        une: [],
        z: 0,
        mod: '',
        mio: true,
      };
  const cuerpo = h('div'),
    pinta = () =>
      cuerpo.replaceChildren(
        opciones(
          'Qué se borda',
          [
            { v: 'letras', t: 'Palabras' },
            { v: 'linea', t: 'Símbolo' },
          ],
          q.forma,
          v => {
            q =
              v === 'letras'
                ? { ...q, forma: 'letras', texto: q.texto ?? 'ojalá', simbolo: undefined, escala: 11 }
                : { ...q, forma: 'linea', simbolo: q.simbolo ?? 's-enredadera', texto: undefined, escala: 1.6 };
            pinta();
          },
        ),
        q.forma === 'letras'
          ? campo(
              'Palabras',
              h('input', {
                value: q.texto ?? '',
                maxLength: 28,
                oninput: (e: Event) => {
                  q.texto = admite((e.target as HTMLInputElement).value);
                },
              }),
            )
          : campo(
              'Símbolo',
              h(
                'select',
                {
                  onchange: (e: Event) => {
                    q.simbolo = (e.target as HTMLSelectElement).value;
                  },
                },
                TRAZOS.map(t => h('option', { value: t.id, selected: t.id === q.simbolo }, t.nombre)),
              ),
            ),
        q.forma === 'letras'
          ? campo(
              'Tamaño',
              h('input', {
                type: 'range',
                min: 6,
                max: 20,
                step: 1,
                value: q.escala,
                oninput: (e: Event) => {
                  q.escala = +(e.target as HTMLInputElement).value;
                },
              }),
            )
          : campo(
              'Tamaño',
              h('input', {
                type: 'range',
                min: 0.8,
                max: 3,
                step: 0.1,
                value: q.escala,
                oninput: (e: Event) => {
                  q.escala = +(e.target as HTMLInputElement).value;
                },
              }),
            ),
        h('h3', {}, 'Hilo'),
        h(
          'div',
          { class: 'mezclas' },
          [
            ...MEZCLAS.map(m => ({ nombre: m.nombre, hilos: m.hilos.slice(0, 2) })),
            ...HILOS.filter(k => ['negro', 'azulon', 'botella', 'fucsia', 'crudo'].includes(k.id)).map(k => ({
              nombre: k.nombre,
              hilos: [k.id],
            })),
          ].map(m =>
            h(
              'button',
              {
                type: 'button',
                'aria-pressed': String(m.hilos.join() === q.hilos.join()),
                onclick: () => {
                  q.hilos = [...m.hilos];
                  pinta();
                },
              },
              h(
                'span',
                { style: 'padding-left:5px;display:flex' },
                m.hilos.map(k => h('i', { style: 'background:' + hex(k) })),
              ),
              m.nombre,
            ),
          ),
        ),
      );
  pinta();
  abre(
    nuevo ? 'Bordar algo suelto' : 'Este bordado',
    [
      h(
        'p',
        { class: 'nota' },
        nuevo
          ? 'Se cose en lo que estás viendo, en el primer sitio donde no pise otro bordado.'
          : 'Cruza varias cosas a la vez y se termina cuando las has comprado todas.',
      ),
      cuerpo,
      !nuevo &&
        h(
          'button',
          {
            type: 'button',
            class: 'quieto mal',
            onclick: () => {
              cierraHoja();
              void descose(b!.id, () => D.guarda([], undefined, [{ ...b!, borrado: true, quitado: true }]));
            },
          },
          'Descoserlo',
        ),
    ].filter(Boolean) as Node[],
    {
      pie: h(
        'button',
        {
          type: 'button',
          class: 'boton fuerte ancho',
          onclick: async () => {
            if (q.forma === 'letras' && !q.texto?.trim()) return;
            cierraHoja();
            saltaCosido();
            if (b) q.mio = true;
            await ponBordado(q);
          },
        },
        nuevo ? 'Coser' : 'Cambiar',
      ),
    },
  );
}
