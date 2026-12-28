// Elegir cómo se cose una cosa: tratamiento de la foto, hilos, propuestas y cambios a mano.
import { proponer, TRAZOS } from '../bordado/composicion';
import { hex, HILOS, MEZCLAS } from '../bordado/hilos';
import { admite, FRASES } from '../bordado/letras';
import { CENEFAS, MOTIVOS } from '../bordado/motivos';
import { D } from './comun';
import { nuevaFoto } from '../datos/estado';
import type { Ancla, Cosa, Labor, Tratamiento } from '../datos/tipos';
import type { Imagen } from '../foto/tratamiento';
import { pideFoto } from '../mesa';
import { dibuja, retrata } from '../muestras';
import { tamano } from '../tablero';
import { semillaDe } from '../bordado/semilla';
import { campo, h, opciones } from './dom';
import { lazo } from './lazo';

const NOMBRES: Record<Labor['forma'], string> = {
  nada: 'Sin bordado',
  cruz: 'Motivo en cruz',
  letras: 'Palabras',
  linea: 'Símbolo',
  hebra: 'Hebra larga',
  relleno: 'Relleno',
  bloque: 'Colores de la foto',
};
const madeja = (color: string) => {
  const s = `<svg viewBox="0 0 60 38" aria-hidden="true"><g fill="none" stroke="${color}" stroke-width="3.4">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M6 ${8 + i * 4.4}C16 ${2 + i * 5.2} 44 ${2 + i * 5.2} 54 ${8 + i * 4.4}"/>`).join('')}</g><g stroke="#0003" stroke-width=".7" fill="none">${[0, 1, 2, 3, 4].map(i => `<path d="M8 ${10 + i * 4.4}C18 ${4.4 + i * 5.2} 42 ${4.4 + i * 5.2} 52 ${10 + i * 4.4}"/>`).join('')}</g><rect x="13" y="3" width="7" height="32" fill="#24201c"/><rect x="40" y="3" width="7" height="32" fill="#24201c"/></svg>`;
  const t = document.createElement('template');
  t.innerHTML = s;
  return t.content.firstElementChild!;
};

/** Panel de costura sobre un borrador. Modifica `c` en el sitio y avisa con `cambia`. */
export function costura(c: Cosa, cambia: () => void): HTMLElement {
  const raiz = h('div'),
    cual = h('div', { class: 'tres' }),
    aviso = h('p', { class: 'nota', role: 'status' });
  let tanda = 0,
    img: Imagen | undefined,
    vuelta = 0,
    labores: Labor[] = [];
  const usados = D.vivas()
    .map(q => q.labor.motivo ?? '')
    .filter(Boolean);
  const ajusta = () => {
    c.lugar.ancho = tamano(c, semillaDe(c.id));
  };
  const pinta = () => {
    const v = ++vuelta;
    cual.replaceChildren(
      ...labores.map((l, i) => {
        const lienzo = h('canvas', { width: 300, height: 300 });
        void retrata({ ...c, labor: l }, D.motivosVivos(), lienzo, () => v === vuelta && raiz.isConnected).catch(() => {});
        return h(
          'button',
          {
            type: 'button',
            class: 'muestra',
            'aria-pressed': String(l === c.labor),
            'aria-label': `Propuesta ${i + 1}: ${NOMBRES[l.forma]}`,
            onclick: () => {
              c.labor = l;
              cambia();
              cual.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
              mano();
            },
          },
          lienzo,
        );
      }),
    );
  };
  const otras = async () => {
    const f = c.tratamiento === 'recorte' && c.recorte ? c.recorte : c.foto;
    img = f ? await pideFoto(f.id).catch(() => undefined) : undefined;
    labores = proponer(c, img, tanda++, D.motivosVivos(), usados);
    if (tanda > 1 || !c.labor) c.labor = labores[0];
    else if (!labores.includes(c.labor)) labores = [c.labor, ...labores.slice(0, 2)];
    cambia();
    pinta();
    mano();
  };
  // --- foto
  const bandeja = h('div');
  const trata = (t: Tratamiento) => {
    c.tratamiento = t;
    if (t !== 'recorte') {
      ajusta();
    }
    if (c.labor.forma === 'bloque') tanda = 0;
    cambia();
    void otras();
  };
  const recorta = async (como: 'solo' | 'lazo') => {
    if (!c.foto) return;
    aviso.className = 'nota';
    try {
      const b = await D.blobDe(c.foto.id),
        E = await import('../foto/entrada');
      let r;
      if (como === 'lazo') {
        const p = await lazo(b);
        if (!p) return;
        r = await E.recorteLazo(b, p);
      } else {
        aviso.textContent = 'Recortando…';
        r = await E.recorteListo(b, t => {
          aviso.textContent = t;
        });
      }
      c.recorte = { id: await nuevaFoto(r.blob), w: r.w, h: r.h };
      aviso.textContent = '';
      ajusta();
      trata('recorte');
      fotos();
    } catch (e) {
      console.warn(e);
      aviso.className = 'nota mal';
      aviso.textContent = (e as Error).message.startsWith('No ')
        ? (e as Error).message
        : 'No he podido recortarla sola. Rodéala a mano con el lazo.';
      fotos();
    }
  };
  const fotos = () =>
    bandeja.replaceChildren(
      ...(c.foto
        ? [
            opciones(
              'Foto',
              [
                { v: 'bn', t: 'Blanco y negro' },
                { v: 'bn-color', t: 'B/N, color al abrir' },
                { v: 'color', t: 'Color' },
                { v: 'recorte', t: 'Recortada' },
              ],
              c.tratamiento,
              v => {
                if (v === 'recorte' && !c.recorte) void recorta('solo');
                else trata(v as Tratamiento);
              },
            ),
            h('button', { type: 'button', class: 'quieto', onclick: () => void recorta('lazo') }, 'Recortar a mano con el lazo'),
            aviso,
          ]
        : []),
    );
  // --- hilos
  const caja = h('div');
  const hilos = () => {
    const pon = (l: string[]) => {
      c.hilos = l.length ? l.slice(0, 4) : ['rojo'];
      cambia();
      hilos();
      pinta();
    };
    caja.replaceChildren(
      h(
        'div',
        { class: 'mezclas' },
        MEZCLAS.map(m =>
          h(
            'button',
            { type: 'button', onclick: () => pon([...m.hilos]) },
            h(
              'span',
              { style: 'padding-left:5px;display:flex' },
              m.hilos.map(k => h('i', { style: 'background:' + hex(k) })),
            ),
            m.nombre,
          ),
        ),
      ),
      h('p', { class: 'nota', style: 'margin:12px 0 6px' }, 'O elige tú: el primero manda y caben tres más.'),
      h(
        'div',
        { class: 'madejas' },
        HILOS.map(k => {
          const n = c.hilos.indexOf(k.id);
          return h(
            'button',
            {
              type: 'button',
              class: 'madeja',
              title: k.nombre,
              'aria-label': k.nombre,
              'aria-pressed': String(n >= 0),
              onclick: () =>
                pon(
                  n >= 0
                    ? c.hilos.filter(q => q !== k.id)
                    : c.hilos.length < 4
                      ? [...c.hilos, k.id]
                      : [...c.hilos.slice(0, 3), k.id],
                ),
            },
            madeja(k.hex),
            k.nombre.split(' ')[0],
            n >= 0 && h('b', {}, n + 1),
          );
        }),
      ),
    );
  };
  // --- a mano
  const detalle = h('div');
  const mano = () => {
    const l = c.labor,
      pon = (x: Partial<Labor>) => {
        c.labor = { ...c.labor, ...x };
        labores = [c.labor, ...labores.filter(q => q !== l).slice(0, 2)];
        cambia();
        pinta();
        mano();
      };
    const col = c.hilos.map(hex);
    const rejilla = (
      it: { id: string; nombre: string; filas: string[] }[],
      ahora: string | undefined,
      elige: (id: string) => void,
    ) =>
      h(
        'div',
        { class: 'motivos' },
        it.map(m =>
          h(
            'button',
            {
              type: 'button',
              title: m.nombre,
              'aria-label': m.nombre,
              'aria-pressed': String(m.id === ahora),
              onclick: () => elige(m.id),
            },
            dibuja(m.filas, [col[0], col[1] ?? col[0], col[2] ?? col[0], col[3] ?? col[1] ?? col[0]]),
          ),
        ),
      );
    detalle.replaceChildren(
      campo(
        'Forma de coser',
        h(
          'select',
          {
            onchange: (e: Event) => {
              const f = (e.target as HTMLSelectElement).value as Labor['forma'];
              for (let k = 0; k < 12; k++) {
                const p = proponer(c, img, k, D.motivosVivos()).find(q => q.forma === f);
                if (p) return pon({ ...p });
              }
              pon({ forma: f });
            },
          },
          (Object.keys(NOMBRES) as Labor['forma'][])
            .filter(f => f !== 'bloque' || c.foto)
            .map(f => h('option', { value: f, selected: f === l.forma }, NOMBRES[f])),
        ),
      ),
      ...(l.forma !== 'nada' && l.forma !== 'bloque'
        ? [
            opciones(
              'Esquina',
              [
                { v: 'ai', t: 'Arriba izq.' },
                { v: 'ad', t: 'Arriba der.' },
                { v: 'bi', t: 'Abajo izq.' },
                { v: 'bd', t: 'Abajo der.' },
              ],
              l.ancla,
              v => pon({ ancla: v as Ancla }),
            ),
          ]
        : []),
      ...(l.forma === 'letras'
        ? [
            campo(
              'Palabras (cortas)',
              h('input', {
                value: l.texto ?? '',
                maxLength: 22,
                list: 'frases',
                onchange: (e: Event) => {
                  const t = admite((e.target as HTMLInputElement).value).trim();
                  if (t) pon({ texto: t });
                },
              }),
            ),
            h(
              'datalist',
              { id: 'frases' },
              FRASES.map(f => h('option', { value: f })),
            ),
          ]
        : []),
      ...(l.forma === 'linea'
        ? [
            campo(
              'Símbolo',
              h(
                'select',
                { onchange: (e: Event) => pon({ simbolo: (e.target as HTMLSelectElement).value }) },
                TRAZOS.map(t => h('option', { value: t.id, selected: t.id === l.simbolo }, t.nombre)),
              ),
            ),
          ]
        : []),
      ...(l.forma === 'cruz'
        ? [
            h('h3', {}, 'Motivo'),
            rejilla([...D.motivosVivos(), ...MOTIVOS], l.motivo, id => pon({ motivo: id })),
            campo(
              'Cenefa',
              h(
                'select',
                { onchange: (e: Event) => pon({ cenefa: (e.target as HTMLSelectElement).value || undefined }) },
                h('option', { value: '' }, 'Ninguna'),
                CENEFAS.map(q => h('option', { value: q.id, selected: q.id === l.cenefa }, q.nombre)),
              ),
            ),
          ]
        : []),
    );
  };
  raiz.append(
    bandeja,
    h(
      'div',
      { class: 'fila', style: 'justify-content:space-between' },
      h('h3', {}, 'Bordado'),
      h('button', { type: 'button', class: 'quieto', onclick: () => void otras() }, 'Otras tres'),
    ),
    cual,
    h('details', {}, h('summary', { class: 'quieto' }, 'Cambiarlo a mano'), detalle),
    h('h3', {}, 'Hilo'),
    caja,
  );
  fotos();
  hilos();
  void otras();
  return raiz;
}
