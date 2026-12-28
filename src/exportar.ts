// La tela del año como cuadro: madera oscura, paspartú crema y la tela dentro. Se pinta a trozos para no agotar la memoria.
import { escaneo } from './materiales/estampas';
import { cajaDe, lienzo as mesa, pideFoto } from './mesa';
import * as D from './datos/estado';
import { Lienzo } from './motor/lienzo';
import { montar, montarBordado } from './tablero';

export async function exportar(avance: (t: string) => void): Promise<Blob> {
  const cosas = D.vivas(),
    propios = D.motivosVivos();
  if (!cosas.length) throw new Error('La tela está vacía');
  const l = new Lienzo(document.createElement('canvas'), true);
  await l.preparar();
  l.presupuesto = 200e6;
  l.objetos = [
    ...cosas.map(c => montar(c, pideFoto, propios)),
    ...D.bordadosVivos().map(b => montarBordado(b, cosas, propios)),
  ].sort((a, b) => a.z - b.z);
  const c = cajaDe(cosas);
  for (const o of l.objetos)
    if (!o.capas.length) continue;
    else
      for (const [k, v] of [
        ['x0', -1],
        ['x1', 1],
        ['y0', -1],
        ['y1', 1],
      ] as const)
        c[k] =
          v < 0
            ? Math.min(c[k], (o as unknown as { rect: typeof c }).rect[k] - 6)
            : Math.max(c[k], (o as unknown as { rect: typeof c }).rect[k] + 6);
  const W0 = c.x1 - c.x0 + 24,
    H0 = Math.max(c.y1 - c.y0 + 24, W0 * 0.5),
    marco = 0.052,
    paspartu = 0.062;
  // Safari no pasa de 16,7 millones de píxeles por canvas
  const ladoMax = 16.5e6,
    aire = (marco + paspartu) * Math.max(W0, H0),
    tot = (W0 + 2 * aire) * (H0 + 2 * aire),
    zoom = Math.min(34, Math.sqrt(ladoMax / tot));
  const w = Math.floor(W0 * zoom),
    h = Math.floor(H0 * zoom),
    A = Math.floor(aire * zoom),
    M = Math.floor(marco * Math.max(W0, H0) * zoom),
    out = document.createElement('canvas');
  out.width = w + 2 * A;
  out.height = h + 2 * A;
  const x = out.getContext('2d')!;
  const T = 1400,
    cx = (c.x0 + c.x1) / 2,
    cy = (c.y0 + c.y1) / 2,
    nx = Math.ceil(w / T),
    ny = Math.ceil(h / T);
  let hecho = 0;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      avance(`Pintando ${++hecho} de ${nx * ny}…`);
      l.cam = { zoom, x: cx + (i * T + T / 2 - w / 2) / zoom, y: cy + (j * T + T / 2 - h / 2) / zoom };
      l.medir(T, T, 1);
      for (let k = 0; k < 400 && (k < 2 || l.pendiente); k++) {
        await new Promise(r => setTimeout(r, 25));
        l.ahora();
      }
      l.ahora();
      const tw = Math.min(T, w - i * T),
        th = Math.min(T, h - j * T);
      x.drawImage(l.canvas, 0, 0, tw, th, A + i * T, A + j * T, tw, th);
    }
  l.gl.getExtension('WEBGL_lose_context')?.loseContext();
  mesa.pedir();
  await enmarca(x, out.width, out.height, M, A);
  return new Promise((ok, mal) =>
    out.toBlob(b => (b ? ok(b) : mal(new Error('El móvil no puede con una imagen tan grande'))), 'image/jpeg', 0.93),
  );
}

async function enmarca(x: CanvasRenderingContext2D, W: number, H: number, M: number, A: number) {
  const papel = await escaneo('papel'),
    madera = await escaneo('madera');
  // paspartú: papel crema con el corte en bisel blanco
  x.save();
  x.beginPath();
  x.rect(0, 0, W, H);
  x.rect(A, A, W - 2 * A, H - 2 * A);
  x.clip('evenodd');
  x.fillStyle = '#efe7d4';
  x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = 0.5;
  const p = x.createPattern(papel, 'repeat')!;
  x.fillStyle = p;
  x.fillRect(0, 0, W, H);
  x.restore();
  const b = Math.max(3, A * 0.035);
  const lado = (pts: [number, number][], color: string) => {
    x.beginPath();
    pts.forEach(([a, e], i) => (i ? x.lineTo(a, e) : x.moveTo(a, e)));
    x.closePath();
    x.fillStyle = color;
    x.fill();
  };
  const i0 = A - b,
    X = W - A + b,
    Y = H - A + b;
  lado(
    [
      [i0, i0],
      [X, i0],
      [X - b, A],
      [A, A],
    ],
    '#d8cfba',
  );
  lado(
    [
      [i0, i0],
      [A, A],
      [A, Y - b],
      [i0, Y],
    ],
    '#e2d9c5',
  );
  lado(
    [
      [i0, Y],
      [A, Y - b],
      [X - b, Y - b],
      [X, Y],
    ],
    '#fffdf6',
  );
  lado(
    [
      [X, i0],
      [X, Y],
      [X - b, Y - b],
      [X - b, A],
    ],
    '#faf5e8',
  );
  x.save();
  x.beginPath();
  x.rect(A, A, W - 2 * A, H - 2 * A);
  x.clip();
  x.shadowColor = 'rgba(40,26,12,.6)';
  x.shadowBlur = b * 2.4;
  x.shadowOffsetX = b * 0.6;
  x.shadowOffsetY = b * 0.9;
  x.lineWidth = b * 2;
  x.strokeStyle = '#d8cfba';
  x.strokeRect(A - b, A - b, W - 2 * A + 2 * b, H - 2 * A + 2 * b);
  x.restore();
  // cuatro listones de madera a inglete, con la veta a lo largo de cada uno
  const [lt, ltx] = (() => {
    const c = document.createElement('canvas');
    c.width = Math.max(W, H);
    c.height = M;
    return [c, c.getContext('2d')!] as const;
  })();
  const liston = (largo: number, dv: number) => {
    ltx.globalCompositeOperation = 'source-over';
    ltx.clearRect(0, 0, lt.width, M);
    const e = M * 3.2,
      vert = madera.height > madera.width;
    for (let k = 0; k * e < largo; k++) {
      ltx.save();
      if (vert) {
        ltx.translate(k * e + (k % 2 ? e : 0), 0);
        ltx.scale(k % 2 ? -1 : 1, 1);
        ltx.drawImage(madera, 0, madera.height * dv, madera.width, madera.height * 0.3, 0, 0, e, M);
      } else {
        ltx.translate(k * e + (k % 2 ? e : 0), 0);
        ltx.scale(k % 2 ? -1 : 1, 1);
        ltx.drawImage(madera, 0, madera.height * dv, madera.width, madera.height * 0.3, 0, 0, e, M);
      }
      ltx.restore();
    }
    ltx.globalCompositeOperation = 'multiply';
    ltx.fillStyle = '#6b4630';
    ltx.fillRect(0, 0, largo, M);
    ltx.globalCompositeOperation = 'source-over';
    for (const [y, g, c] of [
      [0, 0.07, 'rgba(255,225,190,.16)'],
      [0.1, 0.03, 'rgba(0,0,0,.35)'],
      [0.84, 0.03, 'rgba(255,225,190,.2)'],
      [0.93, 0.07, 'rgba(0,0,0,.45)'],
    ] as const) {
      ltx.fillStyle = c;
      ltx.fillRect(0, y * M, largo, g * M);
    }
  };
  x.save();
  x.shadowColor = 'rgba(30,18,8,.55)';
  x.shadowBlur = M * 0.35;
  x.shadowOffsetX = M * 0.09;
  x.shadowOffsetY = M * 0.13;
  x.lineWidth = M;
  x.strokeStyle = '#2c1a10';
  x.strokeRect(M / 2, M / 2, W - M, H - M);
  x.restore();
  [
    [W, 0, 0, 0, 0.05],
    [H, W, 0, 1, 0.35],
    [W, W, H, 2, 0.6],
    [H, 0, H, 3, 0.2],
  ].forEach(([largo, tx, ty, q, dv]) => {
    liston(largo, dv);
    x.save();
    x.translate(tx, ty);
    x.rotate((q * Math.PI) / 2);
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(largo, 0);
    x.lineTo(largo - M, M);
    x.lineTo(M, M);
    x.closePath();
    x.clip();
    x.drawImage(lt, 0, 0, largo, M, 0, 0, largo, M);
    if (q === 1 || q === 2) {
      x.fillStyle = 'rgba(0,0,0,.2)';
      x.fillRect(0, 0, largo, M);
    }
    x.restore();
  });
  x.strokeStyle = 'rgba(0,0,0,.5)';
  x.lineWidth = Math.max(1, M * 0.012);
  for (const [a, e, c, d] of [
    [0, 0, M, M],
    [W, 0, W - M, M],
    [W, H, W - M, H - M],
    [0, H, M, H - M],
  ]) {
    x.beginPath();
    x.moveTo(a, e);
    x.lineTo(c, d);
    x.stroke();
  }
}
