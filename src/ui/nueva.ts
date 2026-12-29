// Añadir y editar. Un solo formulario: con pegar un link o soltar una foto casi todo queda puesto.
import { pide } from '../datos/api';
import { nuevaFoto } from '../datos/estado';
import { CATEGORIAS, MONEDAS, nuevoId, type Cosa } from '../datos/tipos';
import { materialesPara, proponer } from '../bordado/composicion';
import { semillaDe } from '../bordado/semilla';
import { pequena, prepara } from '../foto/entrada';
import { buscaSitio, cose, encima, giroDe, pideFoto, repasaGrandes, verCosa } from '../mesa';
import { tamano } from '../tablero';
import { adivinaCategoria, interpreta, nombreDelLink, numero, type Leido } from '../tienda';
import { costura } from './costura';
import { D } from './comun';
import { abre, avisa, campo, cierraHoja, elegirArchivo, h } from './dom';

const vacia = (): Cosa => {
  const id = nuevoId();
  return {
    id,
    nombre: '',
    moneda: 'EUR',
    tienda: '',
    link: '',
    categoria: 'otros',
    etiquetas: [],
    nota: '',
    estado: 'quiero',
    creada: new Date().toISOString(),
    lugar: { x: 0, y: 0, ancho: 34, giro: giroDe(id), z: 1 },
    hilos: ['rojo'],
    tratamiento: 'bn',
    labor: { forma: 'nada', variante: '', ancla: 'ad', semilla: 1 },
    materiales: [],
    mod: '',
  };
};
const esLink = (t: string) => /^https?:\/\/\S+$/i.test(t.trim()) || /^(www\.)?[\w-]+(\.[\w-]+)+\/\S*$/i.test(t.trim());
const conHttp = (t: string) => (/^https?:/i.test(t.trim()) ? t.trim() : 'https://' + t.trim());
/** Un texto compartido puede traer el link en medio. */
const linkEn = (t: string) => t.match(/https?:\/\/[^\s"<>]+/i)?.[0];

/** Primer paso: qué has visto. */
export function anadir(empieza?: File | string) {
  const entrada = h('input', {
    type: 'text',
    placeholder: 'https://… o «lámpara de papel»',
    autocomplete: 'off',
    enterkeyhint: 'go',
    'aria-label': 'Link o nombre',
  });
  const va = () => {
    const t = entrada.value.trim();
    if (!t) return entrada.focus();
    const l = linkEn(t) ?? (esLink(t) ? conHttp(t) : '');
    formulario(vacia(), l ? { link: l } : { nombre: t });
  };
  abre('Añadir', [
    h(
      'form',
      {
        onsubmit: (e: Event) => {
          e.preventDefault();
          va();
        },
      },
      campo('Pega un link o escribe qué es', entrada),
      h('button', { class: 'boton fuerte ancho' }, 'Seguir'),
    ),
    h('p', { style: 'margin:20px 0 8px' }, 'También vale una foto o una captura de pantalla.'),
    h(
      'button',
      {
        type: 'button',
        class: 'boton ancho',
        onclick: async () => {
          const f = await elegirArchivo('image/*');
          if (f) formulario(vacia(), { foto: f });
        },
      },
      'Elegir foto o captura',
    ),
    ...(matchMedia('(pointer: fine)').matches
      ? [h('p', { class: 'nota', style: 'margin-top:10px' }, 'O pégala aquí mismo con Cmd V.')]
      : []),
  ]);
  if (empieza instanceof File) formulario(vacia(), { foto: empieza });
  else if (empieza) {
    const l = linkEn(empieza);
    formulario(vacia(), l ? { link: l } : { nombre: empieza });
  } else if (matchMedia('(pointer: fine)').matches) entrada.focus();
}
export const editar = (c: Cosa) => formulario(structuredClone(c), {}, true);

function formulario(c: Cosa, trae: { link?: string; nombre?: string; foto?: File }, edita = false) {
  if (trae.link) c.link = trae.link;
  if (trae.nombre) {
    c.nombre = trae.nombre;
    c.categoria = adivinaCategoria(trae.nombre) ?? c.categoria;
  }
  const revisar = new Set(c.revisar ?? []);
  let costuraAbierta = edita,
    tocadas = new Set<string>(),
    vivo = true;
  const estado = h('p', { class: 'nota', role: 'status' }),
    previa = h('img', { class: 'previa', alt: 'Foto elegida', hidden: true });
  let url = '';
  const ensena = async () => {
    if (!c.foto) {
      previa.hidden = true;
      return;
    }
    const b = await D.blobDe(c.foto.id).catch(() => null);
    if (!b || !vivo) return;
    URL.revokeObjectURL(url);
    previa.src = url = URL.createObjectURL(b);
    previa.hidden = false;
  };
  const toca = (k: string) => () => {
    tocadas.add(k);
    revisar.delete(k);
    marcas();
  };
  const nombre = h('input', { value: c.nombre, autocomplete: 'off', oninput: toca('nombre') }),
    precio = h('input', {
      inputmode: 'decimal',
      value: c.precio === undefined ? '' : String(c.precio).replace('.', ','),
      oninput: toca('precio'),
    }),
    tienda = h('input', { value: c.tienda, autocomplete: 'off', oninput: toca('tienda') }),
    link = h('input', { type: 'url', value: c.link, autocomplete: 'off', oninput: toca('link') }),
    etiquetas = h('input', {
      value: c.etiquetas.join(', '),
      autocomplete: 'off',
      placeholder: 'salón, regalo',
      oninput: toca('etiquetas'),
    }),
    nota = h('textarea', { value: c.nota, oninput: toca('nota') });
  const moneda = h(
      'select',
      { onchange: toca('moneda') },
      MONEDAS.map(m => h('option', { value: m, selected: m === c.moneda }, m)),
    ),
    categoria = h(
      'select',
      { onchange: toca('categoria') },
      CATEGORIAS.map(k => h('option', { value: k.id, selected: k.id === c.categoria }, k.nombre)),
    );
  const campos: Record<string, HTMLElement> = {
    nombre: campo('Nombre', nombre),
    precio: campo('Precio', precio),
    categoria: campo('Categoría', categoria),
    tienda: campo('Tienda', tienda),
    etiquetas: campo('Etiquetas', etiquetas),
  };
  const marcas = () => {
    for (const k in campos) {
      const s = campos[k].querySelector('span')!;
      s.querySelector('em')?.remove();
      campos[k].classList.toggle('revisar', revisar.has(k));
      if (revisar.has(k)) s.append(h('em', {}, ' lo ha leído la IA, revísalo'));
    }
  };
  const rellena = (l: Leido & { etiquetas?: string[] }, ia = false) => {
    const pon = (k: string, e: HTMLInputElement | HTMLSelectElement, v: string | undefined) => {
      if (
        !v ||
        tocadas.has(k) ||
        (e.value && k !== 'categoria' && k !== 'moneda') ||
        (ia && k === 'categoria' && categoria.value !== 'otros')
      )
        return;
      e.value = v;
      if (ia && campos[k]) revisar.add(k);
    };
    pon('nombre', nombre, l.nombre && l.nombre[0].toUpperCase() + l.nombre.slice(1));
    pon('precio', precio, l.precio === undefined || l.precio === null ? undefined : String(l.precio).replace('.', ','));
    pon('moneda', moneda, l.moneda);
    pon('tienda', tienda, l.tienda);
    pon('categoria', categoria, l.categoria);
    pon('etiquetas', etiquetas, l.etiquetas?.join(', '));
    marcas();
  };
  const ponFoto = async (b: Blob) => {
    const p = await prepara(b);
    c.foto = { id: await nuevaFoto(p.blob), w: p.w, h: p.h };
    delete c.recorte;
    if (c.tratamiento === 'recorte') c.tratamiento = 'bn';
    c.lugar.ancho = tamano(c, semillaDe(c.id));
    await ensena();
    if (costuraAbierta) ponCostura();
    return p.blob;
  };
  const conIA = async (b?: Blob, texto?: string) => {
    estado.textContent = 'Leyendo la imagen…';
    try {
      const r = (await (
        await pide('/ia', { method: 'POST', body: JSON.stringify({ imagen: b ? await pequena(b) : undefined, texto }) }, 45000)
      ).json()) as Leido & { etiquetas?: string[] };
      rellena(r, true);
      estado.textContent = revisar.size ? 'La IA ha rellenado lo marcado en rojo. Échale un ojo.' : '';
    } catch (e) {
      estado.textContent = (e as Error).message + (/mano/.test((e as Error).message) ? '' : '. Rellénalo a mano.');
    }
  };
  const leer = async () => {
    c.link = link.value.trim();
    if (!c.link) return;
    let host = '';
    try {
      host = new URL(conHttp(c.link)).hostname.replace(/^www\./, '');
    } catch {
      estado.textContent = 'Ese link no parece bueno';
      return;
    }
    if (!tienda.value) tienda.value = host;
    estado.className = 'nota';
    estado.textContent = 'Leyendo la tienda…';
    try {
      const p = await (await pide('/leer', { method: 'POST', body: JSON.stringify({ url: conHttp(c.link) }) }, 25000)).json();
      if (!vivo) return;
      if (p.estado >= 400) throw new Error('Esta tienda no deja leer la página');
      const l = interpreta(p, conHttp(c.link));
      if (tienda.value === host && l.tienda) tienda.value = '';
      rellena(l);
      if (!tienda.value) tienda.value = host;
      let b: Blob | undefined;
      if (l.foto && !c.foto) {
        estado.textContent = 'Trayendo la foto…';
        try {
          b = await ponFoto(await (await pide('/foto', { method: 'POST', body: JSON.stringify({ url: l.foto }) }, 30000)).blob());
        } catch {
          /* se puede poner a mano */
        }
      }
      if (!l.nombre || (l.precio === undefined && b)) {
        if (b || l.nombre) await conIA(b, l.nombre);
      } else estado.textContent = c.foto ? '' : 'No he podido traer la foto. Puedes poner una captura.';
    } catch (e) {
      const n = nombreDelLink(conHttp(c.link));
      if (vivo && n) rellena({ nombre: n, categoria: adivinaCategoria(n) });
      estado.className = 'nota mal';
      estado.textContent = (e as Error).message + '. Ponlo a mano o sube una captura.';
    }
  };
  const recoge = (): boolean => {
    c.nombre = nombre.value.trim();
    c.precio = precio.value.trim() ? numero(precio.value) : undefined;
    c.moneda = moneda.value;
    c.tienda = tienda.value.trim();
    c.link = link.value.trim() ? conHttp(link.value) : '';
    c.categoria = categoria.value;
    c.etiquetas = [
      ...new Set(
        etiquetas.value
          .split(',')
          .map(t => t.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
    c.nota = nota.value.trim();
    if (c.link && !/^https?:\/\//i.test(c.link)) c.link = '';
    c.revisar = revisar.size ? [...revisar] : undefined;
    if (!c.nombre && !c.foto) {
      estado.className = 'nota mal';
      estado.textContent = 'Pon al menos un nombre o una foto.';
      nombre.focus();
      return false;
    }
    if (precio.value.trim() && c.precio === undefined) {
      estado.className = 'nota mal';
      estado.textContent = 'Ese precio no lo entiendo.';
      precio.focus();
      return false;
    }
    return true;
  };
  const taller = h('div');
  const ponCostura = () => {
    costuraAbierta = true;
    c.nombre = nombre.value.trim();
    c.categoria = categoria.value;
    if (c.labor.forma === 'nada' && !edita) c.labor = undefined as never;
    taller.replaceChildren(costura(c, () => {}));
  };
  let guardando = false;
  const guarda = async () => {
    if (guardando || !recoge()) return;
    guardando = true;
    vivo = false;
    if (!edita) {
      if (!costuraAbierta) await automatica(c);
      c.lugar.z = encima();
      c.materiales = materialesPara(c);
      const q = buscaSitio(c);
      cierraHoja();
      verCosa(q);
      await cose(q.id, () => D.guarda([q]), { posar: true });
      avisa('Cosido.', { texto: 'Ver ficha', hace: () => void import('./ficha').then(m => m.ficha(q.id)) });
      await repasaGrandes();
    } else {
      const antes = D.vivas().find(q => q.id === c.id)!;
      if (
        (antes.precio === undefined) !== (c.precio === undefined) ||
        !!antes.nota !== !!c.nota ||
        antes.categoria !== c.categoria
      )
        c.materiales = materialesPara(c);
      const q = c.estado === 'descosido' ? c : buscaSitio(c, true);
      cierraHoja();
      verCosa(q);
      const cambia = JSON.stringify(antes.labor) !== JSON.stringify(q.labor);
      await (cambia ? cose(q.id, () => D.guarda([q])) : D.guarda([q]));
      await repasaGrandes();
    }
  };
  abre(
    edita ? 'Editar' : 'Nueva',
    [
      previa,
      estado,
      h(
        'form',
        {
          id: 'nueva',
          onsubmit: (e: Event) => {
            e.preventDefault();
            void guarda();
          },
        },
        campos.nombre,
        h('div', { class: 'fila' }, campos.precio, campo('Moneda', moneda)),
        campos.categoria,
        h(
          'details',
          { open: edita },
          h('summary', { class: 'quieto' }, 'Tienda, link, etiquetas y nota'),
          campos.tienda,
          campo('Link', link),
          h('button', { type: 'button', class: 'quieto', onclick: () => void leer() }, 'Leer los datos del link'),
          campos.etiquetas,
          campo('Nota', nota),
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'quieto',
          onclick: async () => {
            const f = await elegirArchivo('image/*');
            if (f) {
              const b = await ponFoto(f);
              if (!nombre.value) await conIA(b);
            }
          },
        },
        c.foto || trae.link ? 'Cambiar la foto' : 'Poner una foto',
      ),
      h(
        'details',
        {
          open: edita,
          ontoggle: (e: Event) => {
            if ((e.target as HTMLDetailsElement).open && !taller.childElementCount) ponCostura();
          },
        },
        h('summary', { class: 'quieto' }, 'Elegir foto, bordado e hilo'),
        taller,
      ),
    ],
    {
      pie: h('button', { class: 'boton fuerte ancho', form: 'nueva' }, edita ? 'Guardar' : 'Coser en la tela'),
      alCerrar: () => {
        vivo = false;
        URL.revokeObjectURL(url);
      },
    },
  );
  marcas();
  void ensena();
  if (trae.link) void leer();
  if (trae.foto) {
    estado.textContent = 'Preparando la foto…';
    void ponFoto(trae.foto)
      .then(b => conIA(b))
      .catch(e => {
        estado.className = 'nota mal';
        estado.textContent = (e as Error).message;
      });
  }
  if (trae.nombre && matchMedia('(pointer: fine)').matches) precio.focus();
}

/** La app decide mirando el tablero entero: no todo lleva bordado y no se repite lo de al lado. */
export async function automatica(c: Cosa): Promise<void> {
  const cosas = D.vivas().filter(q => q.estado !== 'descosido'),
    ultimas = [...cosas].sort((a, b) => (a.creada < b.creada ? 1 : -1)).slice(0, 4),
    sin = ultimas.filter(q => q.labor.forma === 'nada').length;
  const f = c.foto;
  const img = f ? await pideFoto(f.id).catch(() => undefined) : undefined;
  c.lugar.ancho = tamano(c, semillaDe(c.id));
  const ya = ultimas.map(q => q.labor.forma),
    usados = cosas.map(q => q.labor.motivo ?? q.labor.simbolo ?? q.labor.texto ?? '');
  const quiereNada = cosas.length > 1 && sin < 2 && ya[0] !== 'nada';
  const l = [0, 1, 2, 3].flatMap(t => proponer(c, img, t, D.motivosVivos(), usados));
  c.labor =
    (quiereNada
      ? l.find(q => q.forma === 'nada')
      : (l.find(
          q =>
            q.forma !== 'nada' && !ya.slice(0, 2).includes(q.forma) && !usados.includes(q.motivo ?? q.simbolo ?? q.texto ?? '-'),
        ) ?? l.find(q => q.forma !== 'nada'))) ?? l[0];
}
