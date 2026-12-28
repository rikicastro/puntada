// Lo que se usa de vez en cuando: años, cuadro, copia, motivos y la frase de acceso.
import { ajuste, ponAjuste } from '../datos/almacen';
import { doc } from '../datos/almacen';
import type { Cosa, Tela } from '../datos/tipos';
import { buscaSitio, refresca, repasaGrandes, verTodo } from '../mesa';
import { D } from './comun';
import { abre, avisa, campo, cierraHoja, elegirArchivo, h } from './dom';
import { misMotivos } from './editor';
import { fichaBordado } from './ficha';

export function mas() {
  const linea = h('p', { class: 'nota', role: 'status' });
  const hace = (t: string, f: () => Promise<void>) =>
    h(
      'button',
      {
        type: 'button',
        onclick: async (e: Event) => {
          const b = e.currentTarget as HTMLButtonElement;
          b.disabled = true;
          linea.className = 'nota';
          try {
            await f();
            linea.textContent = '';
          } catch (x) {
            linea.className = 'nota mal';
            linea.textContent = (x as Error).message;
          }
          b.disabled = false;
        },
      },
      t,
    );
  const dice = (t: string) => {
    linea.textContent = t;
  };
  abre('Más', [
    h(
      'div',
      { class: 'menu' },
      h('button', { type: 'button', onclick: () => fichaBordado() }, 'Bordar palabras o un símbolo'),
      h('button', { type: 'button', onclick: misMotivos }, 'Mis motivos'),
      h('button', { type: 'button', onclick: () => void anios() }, 'Cambiar de año'),
      hace('Guardar la tela como cuadro', async () => {
        const { exportar } = await import('../exportar');
        const b = await exportar(dice);
        (await import('../copia-seguridad')).descarga(b, `puntada-${D.estado.anio}.jpg`);
      }),
      hace('Descargar copia de seguridad', async () => {
        const m = await import('../copia-seguridad');
        m.descarga(await m.hazCopia(dice), `puntada-copia-${new Date().toISOString().slice(0, 10)}.zip`);
      }),
      hace('Recuperar una copia', async () => {
        const f = await elegirArchivo('.zip,application/zip');
        if (!f) return;
        const n = await (await import('../copia-seguridad')).traeCopia(f);
        refresca();
        cierraHoja();
        verTodo();
        avisa(`Recuperado: ${n} ${n === 1 ? 'cosa' : 'cosas'}.`);
      }),
      h('button', { type: 'button', onclick: () => void nube() }, 'Sincronizar y frase de acceso'),
    ),
    linea,
  ]);
}

export async function nube() {
  const hay = await ajuste<string>('frase');
  const e = D.estado;
  const entrada = h('input', { type: 'password', autocomplete: 'current-password', id: 'frase' }),
    dice = h('p', { class: 'nota', role: 'status' });
  const cuenta = () => {
    dice.className = 'nota' + (e.nube === 'error' || e.aviso ? ' mal' : '');
    dice.textContent =
      e.aviso ||
      {
        'al-dia': 'Todo está guardado en tu repo privado.',
        pendiente: `Hay ${e.cambios} sin subir todavía.`,
        enviando: 'Sincronizando…',
        'sin-conexion': 'Sin conexión. Se sube solo cuando vuelva.',
        'sin-frase': 'Sin la frase, todo se queda solo en este dispositivo.',
        error: 'No se ha podido sincronizar.',
      }[e.nube];
  };
  const reloj = setInterval(cuenta, 400);
  cuenta();
  abre(
    'Sincronizar',
    [
      dice,
      h(
        'form',
        {
          onsubmit: async (x: Event) => {
            x.preventDefault();
            if (!entrada.value) return;
            await ponAjuste('frase', entrada.value);
            entrada.value = '';
            await D.sincroniza();
            cuenta();
          },
        },
        h('input', { type: 'text', autocomplete: 'username', value: 'puntada', hidden: true }),
        campo(hay ? 'Cambiar la frase de acceso' : 'Tu frase de acceso', entrada),
        h('button', { class: 'boton fuerte' }, 'Guardar frase'),
      ),
      hay
        ? h(
            'div',
            { style: 'margin-top:18px' },
            h('button', { type: 'button', class: 'boton', onclick: () => void D.sincroniza().then(cuenta) }, 'Sincronizar ahora'),
            h(
              'button',
              {
                type: 'button',
                class: 'quieto',
                onclick: async () => {
                  await ponAjuste('frase', '');
                  await D.sincroniza();
                  void nube();
                },
              },
              'Olvidar la frase en este dispositivo',
            ),
          )
        : '',
    ].filter(Boolean) as Node[],
    { alCerrar: () => clearInterval(reloj) },
  );
}

export async function irA(anio: number) {
  await D.abrir(anio);
  refresca();
  verTodo(true);
}
export async function anios() {
  const hoy = new Date().getFullYear(),
    prox = Math.max(hoy, ...D.estado.anios) + (D.estado.anios.includes(hoy) ? 1 : 0),
    l = [...new Set([...D.estado.anios, hoy])].sort((a, b) => b - a);
  const cuantas = new Map<number, number>();
  for (const a of l) cuantas.set(a, (await doc<Tela>('tela:' + a))?.local.cosas.filter(c => !c.borrada).length ?? 0);
  const quiero = D.vivas().filter(c => c.estado === 'quiero'),
    dest = D.estado.anio === hoy ? prox : hoy;
  abre('Cambiar de año', [
    h(
      'div',
      { class: 'menu' },
      l.map(a =>
        h(
          'button',
          {
            type: 'button',
            'aria-current': a === D.estado.anio ? 'true' : false,
            onclick: async () => {
              cierraHoja();
              await irA(a);
            },
          },
          `${a}`,
          h(
            'small',
            { class: 'nota' },
            `  ${cuantas.get(a)} ${cuantas.get(a) === 1 ? 'cosa' : 'cosas'}${a === D.estado.anio ? ', la que estás viendo' : ''}`,
          ),
        ),
      ),
    ),
    h('h3', {}, `Tela de ${dest}`),
    h('p', { class: 'nota' }, 'La tela que estás viendo se conserva tal cual.'),
    h(
      'div',
      { class: 'fila', style: 'margin-top:10px' },
      h(
        'button',
        {
          type: 'button',
          class: 'boton',
          onclick: async () => {
            cierraHoja();
            await irA(dest);
          },
        },
        'Empezar en blanco',
      ),
      quiero.length
        ? h(
            'button',
            {
              type: 'button',
              class: 'boton fuerte',
              onclick: () => {
                cierraHoja();
                void pasa(quiero, dest);
              },
            },
            `Pasar lo que sigo queriendo (${quiero.length})`,
          )
        : '',
    ),
  ]);
}
/** Copia a otro año lo que sigue pendiente. El id sale del original, así que pasarlo dos veces no lo duplica. */
export async function pasa(cosas: Cosa[], anio: number) {
  const de = D.estado.anio;
  await irA(anio);
  const ya = new Set(D.estado.tela.cosas.map(c => c.id));
  let n = 0;
  for (const c of [...cosas].sort((a, b) => b.lugar.ancho - a.lugar.ancho)) {
    const id = c.id + 'y' + anio;
    if (ya.has(id)) continue;
    const { otra: _, ...q } = c;
    const p = buscaSitio({ ...q, id, de: { anio: de, id: c.id }, lugar: { ...c.lugar, z: ++n } });
    await D.guarda([p]);
  }
  refresca();
  verTodo();
  for (let k = 0; k < Math.min(4, Math.round(n / 5)); k++) await repasaGrandes();
  avisa(n ? `${n} ${n === 1 ? 'cosa pasada' : 'cosas pasadas'} a ${anio}.` : 'Ya estaban todas.');
}
