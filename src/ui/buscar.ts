// Buscar, filtrar y la lista sencilla.
import { CATEGORIAS, dinero, type Cosa } from '../datos/tipos';
import { cajaDe, coincide, filtro, hayFiltro, refresca, verTodo, viaja } from '../mesa';
import { numero } from '../tienda';
import { D } from './comun';
import { abre, campo, h } from './dom';
import { ficha } from './ficha';

const ESTADOS = [
  { v: '', t: 'Todo' },
  { v: 'quiero', t: 'Lo quiero' },
  { v: 'comprado', t: 'Comprado' },
  { v: 'descosido', t: 'Descosido' },
];
const nombreEstado = { quiero: 'Lo quiero', comprado: 'Comprado', descosido: 'Ya no me interesa' };

function filas(cosas: Cosa[]): HTMLElement {
  return h(
    'ul',
    { class: 'lista' },
    cosas.map(c => {
      const img = h('img', { alt: '', loading: 'lazy' });
      if (c.foto)
        void D.blobDe(c.foto.id)
          .then(b => {
            const u = URL.createObjectURL(b);
            img.onload = () => URL.revokeObjectURL(u);
            img.src = u;
          })
          .catch(() => {});
      return h(
        'li',
        {},
        h(
          'button',
          { type: 'button', onclick: () => ficha(c.id) },
          img,
          h('span', {}, c.nombre || 'Sin nombre', h('small', {}, [nombreEstado[c.estado], c.tienda].filter(Boolean).join(', '))),
          dinero(c.precio, c.moneda),
        ),
      );
    }),
  );
}

export function quitaFiltro() {
  Object.assign(filtro, { texto: '', categoria: '', estado: '', etiqueta: '', min: undefined, max: undefined });
  refresca();
}
export function buscar() {
  const res = h('div'),
    cuenta = h('p', { class: 'nota', role: 'status' });
  let reloj = 0;
  const aplica = () => {
    refresca();
    document.getElementById('orillo')!.classList.toggle('filtrando', hayFiltro());
    if (!hayFiltro()) {
      cuenta.textContent = '';
      res.replaceChildren();
      return;
    }
    const l = D.vivas().filter(coincide);
    cuenta.textContent = l.length === 1 ? '1 cosa' : l.length + ' cosas';
    res.replaceChildren(filas(l));
    clearTimeout(reloj);
    reloj = window.setTimeout(() => {
      if (l.length) viaja(cajaDe(l), { aire: 1.2, max: 11 });
    }, 280);
  };
  const etiquetas = [...new Set(D.vivas().flatMap(c => c.etiquetas))].sort((a, b) => a.localeCompare(b, 'es'));
  const precio = (k: 'min' | 'max') =>
    h('input', {
      inputmode: 'decimal',
      value: filtro[k] ?? '',
      oninput: (e: Event) => {
        filtro[k] = numero((e.target as HTMLInputElement).value);
        aplica();
      },
    });
  const texto = h('input', {
    type: 'search',
    value: filtro.texto,
    autocomplete: 'off',
    oninput: () => {
      filtro.texto = texto.value;
      aplica();
    },
  });
  abre('Buscar', [
    campo('Nombre, tienda, nota o etiqueta', texto),
    h(
      'div',
      { class: 'fila' },
      campo(
        'Categoría',
        h(
          'select',
          {
            onchange: (e: Event) => {
              filtro.categoria = (e.target as HTMLSelectElement).value;
              aplica();
            },
          },
          h('option', { value: '' }, 'Todas'),
          CATEGORIAS.map(c => h('option', { value: c.id, selected: c.id === filtro.categoria }, c.nombre)),
        ),
      ),
      campo(
        'Estado',
        h(
          'select',
          {
            onchange: (e: Event) => {
              filtro.estado = (e.target as HTMLSelectElement).value;
              aplica();
            },
          },
          ESTADOS.map(s => h('option', { value: s.v, selected: s.v === filtro.estado }, s.t)),
        ),
      ),
    ),
    h(
      'div',
      { class: 'fila' },
      campo('Desde', precio('min')),
      campo('Hasta', precio('max')),
      etiquetas.length
        ? campo(
            'Etiqueta',
            h(
              'select',
              {
                onchange: (e: Event) => {
                  filtro.etiqueta = (e.target as HTMLSelectElement).value;
                  aplica();
                },
              },
              h('option', { value: '' }, 'Todas'),
              etiquetas.map(t => h('option', { value: t, selected: t === filtro.etiqueta }, t)),
            ),
          )
        : '',
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'quieto',
        onclick: () => {
          quitaFiltro();
          buscar();
          verTodo();
        },
      },
      'Quitar filtros',
    ),
    cuenta,
    res,
  ]);
  aplica();
  if (matchMedia('(pointer: fine)').matches) texto.focus();
}

const ORDENES: Record<string, [string, (a: Cosa, b: Cosa) => number]> = {
  nuevo: ['Lo último primero', (a, b) => (a.creada < b.creada ? 1 : -1)],
  nombre: ['Nombre', (a, b) => (a.nombre || '~').localeCompare(b.nombre || '~', 'es')],
  barato: ['Más barato primero', (a, b) => (a.precio ?? 1e9) - (b.precio ?? 1e9)],
  caro: ['Más caro primero', (a, b) => (b.precio ?? -1) - (a.precio ?? -1)],
};
let orden = 'nuevo';
export function lista() {
  const l = [...D.vivas()].sort(ORDENES[orden][1]);
  abre(
    'Lista',
    l.length
      ? [
          campo(
            'Orden',
            h(
              'select',
              {
                onchange: (e: Event) => {
                  orden = (e.target as HTMLSelectElement).value;
                  lista();
                },
              },
              Object.entries(ORDENES).map(([k, [t]]) => h('option', { value: k, selected: k === orden }, t)),
            ),
          ),
          filas(l),
        ]
      : [h('p', {}, 'Todavía no hay nada en esta tela.')],
  );
}
