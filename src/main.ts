import { hex, HILOS } from './bordado/hilos';
import * as D from './datos/estado';
import { atiende, lienzo, refresca, saltaCosido, separa, verTodo } from './mesa';
import { abierta, avisa, cierraHoja, h } from './ui/dom';
import { buscar, lista, quitaFiltro } from './ui/buscar';
import { ficha, fichaBordado } from './ui/ficha';
import { anios, mas, nube } from './ui/mas';
import { anadir } from './ui/nueva';

const orillo = document.getElementById('orillo')!,
  vacio = document.getElementById('vacio')!;
const boton = (t: string, f: () => void, clase = '') =>
  h(
    'button',
    {
      type: 'button',
      class: clase,
      onclick: () => {
        saltaCosido();
        f();
      },
    },
    t,
  );
const anio = boton('', () => void anios(), 'anio'),
  estadoNube = boton('', () => void nube(), 'nube');
const TEXTO_NUBE: Record<D.Nube, () => string> = {
  'al-dia': () => '',
  pendiente: () => `${D.estado.cambios || ''} sin subir`.trim(),
  enviando: () => 'Subiendo',
  'sin-conexion': () => (D.estado.cambios ? `${D.estado.cambios} sin subir` : 'Sin conexión'),
  'sin-frase': () => 'Falta la frase',
  error: () => 'No sincroniza',
};

function barra() {
  // los puntos del orillo son los hilos que de verdad hay en la tela
  const usados = [
    ...new Set(
      D.vivas()
        .filter(c => c.estado !== 'descosido')
        .flatMap(c => c.hilos),
    ),
  ]
    .filter(k => HILOS.some(q => q.id === k))
    .slice(0, 8);
  anio.textContent = String(D.estado.anio);
  anio.setAttribute('aria-label', `Tela de ${D.estado.anio}. Cambiar de año`);
  orillo
    .querySelector('.hilos')!
    .replaceChildren(...(usados.length ? usados : ['rojo']).map(k => h('i', { style: 'background:' + hex(k) })));
  const t = TEXTO_NUBE[D.estado.nube]();
  estadoNube.textContent = t;
  estadoNube.hidden = !t || (D.estado.nube === 'sin-frase' && !D.estado.aviso && !D.vivas().length);
  estadoNube.classList.toggle('mal', D.estado.nube === 'error' || !!D.estado.aviso);
  vacio.hidden = D.vivas().length > 0;
}
orillo.append(
  boton('Añadir', () => anadir(), 'anade'),
  boton('Buscar', buscar),
  boton('Lista', lista),
  boton('Más', mas),
  anio,
  h('div', { class: 'hilos', 'aria-hidden': 'true' }),
  estadoNube,
);
document.getElementById('primera')!.onclick = () => anadir();
document.querySelector<HTMLAnchorElement>('.salto')!.onclick = e => {
  e.preventDefault();
  lista();
};

addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (document.querySelector('dialog[open]')) return;
    saltaCosido();
    cierraHoja();
  }
  if (e.key === '/' && !(e.target as HTMLElement).matches('input, textarea, select')) {
    e.preventDefault();
    buscar();
  }
});
addEventListener('paste', e => {
  const f = [...(e.clipboardData?.files ?? [])].find(q => q.type.startsWith('image/'));
  const enCampo = (e.target as HTMLElement).matches?.('input, textarea');
  if (f) {
    e.preventDefault();
    anadir(f);
  } else if (!enCampo) {
    const t = e.clipboardData?.getData('text').trim();
    if (t) anadir(t);
  }
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  const f = [...(e.dataTransfer?.files ?? [])].find(q => q.type.startsWith('image/'));
  const t = e.dataTransfer?.getData('text/uri-list') || e.dataTransfer?.getData('text');
  if (f) anadir(f);
  else if (t) anadir(t);
});

const mide = () => {
  lienzo.medir(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 3));
};
async function arranca() {
  // las etiquetas y los tickets se pintan con estas dos letras: hay que tenerlas antes
  await Promise.all([document.fonts.load('500 20px Texto'), document.fonts.load('600 20px Rotulo'), D.abrir()]);
  barra();
  await lienzo.preparar();
  mide();
  addEventListener('resize', mide);
  atiende({
    toca: c => ficha(c.id),
    tocaBordado: b => fichaBordado(b),
    tocaTela: () => {
      if (abierta()) cierraHoja();
      else quitaFiltro();
    },
  });
  refresca();
  verTodo(true);
  let eran = JSON.stringify(D.vivas().map(c => c.id));
  D.escucha(q => {
    barra();
    if (q === 'datos') refresca();
  });
  D.vigila();
  void D.sincroniza().then(async () => {
    const son = JSON.stringify(D.vivas().map(c => c.id));
    if (son !== eran) {
      eran = son;
      verTodo();
      await separa();
      refresca();
    }
  });
  const u = new URLSearchParams(location.search),
    trae = u.get('url') || u.get('text') || u.get('title');
  if (trae) {
    history.replaceState(null, '', location.pathname);
    anadir(trae);
  }
  if ('serviceWorker' in navigator && import.meta.env.PROD)
    void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
  void navigator.storage?.persist?.();
}
arranca().catch(e => {
  console.error(e);
  avisa(
    (e as Error).message.includes('WebGL')
      ? 'Este navegador no puede pintar la tela, pero la lista funciona.'
      : 'Algo ha fallado al abrir: ' + (e as Error).message,
    { texto: 'Ver lista', hace: lista },
    60000,
  );
});

// en desarrollo, las pruebas usan los mismos módulos que la app
if (import.meta.env.DEV)
  void Promise.all([
    import('./mesa'),
    import('./ui/nueva'),
    import('./foto/entrada'),
    import('./datos/tipos'),
    import('./bordado/composicion'),
    import('./bordado/hilos'),
    import('./datos/almacen'),
    import('./copia-seguridad'),
    import('./exportar'),
    import('./ui/mas'),
    import('./ui/ficha'),
    import('./tienda'),
    import('./colocar'),
  ]).then(([M, N, E, T, C, H, A, Z, X, Y, F, I, K]) =>
    Object.assign(window, { P: { D, M, N, E, T, C, H, A, Z, X, Y, F, I, K } }),
  );
