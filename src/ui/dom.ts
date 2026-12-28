// Un ayudante mínimo para crear elementos. Los textos entran siempre como texto, nunca como HTML.
type Hijo = Node | string | number | false | null | undefined;
export function h<K extends keyof HTMLElementTagNameMap>(
  e: K,
  a: Record<string, unknown> = {},
  ...hijos: (Hijo | Hijo[])[]
): HTMLElementTagNameMap[K] {
  const n = document.createElement(e);
  for (const k in a) {
    const v = a[k];
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v as EventListener);
    else if (k in n && !['list', 'form', 'type'].includes(k) && typeof v !== 'object')
      (n as unknown as Record<string, unknown>)[k] = v;
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of hijos.flat()) if (c !== false && c !== null && c !== undefined) n.append(c instanceof Node ? c : String(c));
  return n;
}
const hoja = () => document.getElementById('hoja')!;
let cierra: (() => void) | undefined,
  antes: Element | null = null;
/** Abre el panel. En el móvil sube desde abajo; en escritorio sale junto al orillo. */
export function abre(titulo: string, cuerpo: Node[], op: { alCerrar?: () => void; clase?: string; pie?: Node } = {}) {
  const previo = cierra;
  cierra = undefined;
  previo?.();
  if (hoja().hidden) antes = document.activeElement;
  cierra = op.alCerrar;
  const t = h('h2', { tabIndex: -1 }, titulo);
  hoja().className = op.clase ?? '';
  hoja().replaceChildren(
    h('header', {}, t, h('button', { type: 'button', class: 'quieto', onclick: () => cierraHoja() }, 'Cerrar')),
    h('div', { class: 'cuerpo' }, cuerpo),
    ...(op.pie ? [h('footer', {}, op.pie)] : []),
  );
  hoja().hidden = false;
  hoja().setAttribute('aria-label', titulo);
  document.body.classList.add('con-hoja');
  t.focus({ preventScroll: true });
}
export function cierraHoja() {
  if (hoja().hidden) return;
  hoja().hidden = true;
  document.body.classList.remove('con-hoja');
  const f = cierra;
  cierra = undefined;
  f?.();
  if (antes instanceof HTMLElement) antes.focus({ preventScroll: true });
}
export const abierta = () => !hoja().hidden;
let reloj = 0;
export function avisa(t: string, accion?: { texto: string; hace: () => void }, ms = 5000) {
  const a = document.getElementById('aviso')!;
  clearTimeout(reloj);
  a.replaceChildren(
    t,
    ...(accion
      ? [
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                a.replaceChildren();
                accion.hace();
              },
            },
            accion.texto,
          ),
        ]
      : []),
  );
  reloj = window.setTimeout(() => a.replaceChildren(), ms);
}
export const campo = (nombre: string, entrada: HTMLElement, nota?: string) =>
  h(
    'label',
    { class: 'campo' + (nota ? ' revisar' : '') },
    h('span', {}, nombre, nota ? h('em', {}, ' ' + nota) : false),
    entrada,
  );
export const opciones = (nombre: string, l: { v: string; t: string }[], ahora: string, cambia: (v: string) => void) =>
  h(
    'fieldset',
    { class: 'opciones' },
    h('legend', {}, nombre),
    l.map(o =>
      h(
        'label',
        {},
        h('input', { type: 'radio', name: nombre, value: o.v, checked: o.v === ahora, onchange: () => cambia(o.v) }),
        h('span', {}, o.t),
      ),
    ),
  );
export function elegirArchivo(acepta: string): Promise<File | null> {
  return new Promise(ok => {
    const i = h('input', { type: 'file', accept: acepta });
    i.style.display = 'none';
    document.body.append(i);
    i.onchange = () => {
      ok(i.files?.[0] ?? null);
      i.remove();
    };
    i.addEventListener('cancel', () => {
      ok(null);
      i.remove();
    });
    i.click();
  });
}
