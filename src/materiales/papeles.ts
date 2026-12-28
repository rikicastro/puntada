// Retales, papeles y cinta. Todo parte de escaneos reales; aquí solo se corta, se imprime y se deshilacha.
import { estampa, escaneo } from './estampas';
import { entre } from '../bordado/semilla';

type X = CanvasRenderingContext2D;
type P = [number, number];
export const TEXTO = '"Texto", system-ui, sans-serif',
  ROTULO = '"Rotulo", system-ui, sans-serif';

/** Celdas que mide un azulejo de cada escaneo. */
const ESCALA: Record<string, number> = {
  vaquero: 60,
  lino: 60,
  arpillera: 34,
  vichy: 44,
  tweed: 52,
  fieltro: 40,
  mantel: 46,
  rayas: 52,
  escoces: 56,
  cuadricula: 54,
  ventana: 50,
  punto: 36,
  papel: 26,
  arrugado: 60,
  kraft: 40,
  carton: 40,
};
async function trama(x: X, n: string, giro = 0, dx = 0, dy = 0) {
  const i = await escaneo(n);
  const p = x.createPattern(i, 'repeat')!;
  p.setTransform(
    new DOMMatrix()
      .rotate(giro)
      .translate(dx, dy)
      .scale((ESCALA[n] ?? 40) / i.width),
  );
  return p;
}
const traza = (x: X, p: P[]) => {
  x.beginPath();
  p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
  x.closePath();
};

export type Tela =
  | 'vaquero'
  | 'lino'
  | 'arpillera'
  | 'vichy'
  | 'tweed'
  | 'fieltro'
  | 'mantel'
  | 'rayas'
  | 'escoces'
  | 'cuadricula'
  | 'ventana'
  | 'punto';
export type Corte = 'deshilachado' | 'zigzag' | 'tijera';

export function retal(clave: string, tela: Tela, w: number, h: number, corte: Corte, tinte?: string) {
  if (tela === 'fieltro' || tela === 'punto') corte = corte === 'deshilachado' ? 'tijera' : corte;
  return estampa(
    `retal:${clave}:${tela}:${w}x${h}:${corte}:${tinte ?? ''}`,
    w,
    h,
    async (x, e, r) => {
      const f = corte === 'deshilachado' ? 1.1 : 0;
      const pat = await trama(x, tela, entre(r, -4, 4), entre(r, 0, 40), entre(r, 0, 40));
      // cuatro esquinas que no son del todo cuadradas
      const j = () => entre(r, 0, 1.3),
        q: P[] = [
          [f + j(), f + j()],
          [w - f - j(), f + j()],
          [w - f - j(), h - f - j()],
          [f + j(), h - f - j()],
        ];
      const borde: P[] = [];
      for (let i = 0; i < 4; i++) {
        const a = q[i],
          b = q[(i + 1) % 4],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]),
          ux = (b[0] - a[0]) / L,
          uy = (b[1] - a[1]) / L,
          nx = uy,
          ny = -ux;
        const comba = entre(r, -0.35, 0.35);
        if (corte === 'zigzag') {
          const n = Math.round(L / 1.15);
          for (let k = 0; k < n; k++) {
            const t = k / n,
              c = comba * Math.sin(Math.PI * t);
            borde.push([a[0] + ux * L * t + nx * c, a[1] + uy * L * t + ny * c]);
            borde.push([a[0] + ux * L * (t + 0.5 / n) + nx * (0.62 + c), a[1] + uy * L * (t + 0.5 / n) + ny * (0.62 + c)]);
          }
        } else {
          const n = Math.round(L / (corte === 'tijera' ? 1.6 : 0.35));
          for (let k = 0; k < n; k++) {
            const t = k / n,
              c = comba * Math.sin(Math.PI * t) + (corte === 'tijera' ? entre(r, -0.05, 0.05) : entre(r, -0.09, 0.09));
            borde.push([a[0] + ux * L * t + nx * c, a[1] + uy * L * t + ny * c]);
          }
        }
      }
      if (corte === 'deshilachado') {
        // flecos: hilos de la propia tela, con su color
        x.lineCap = 'round';
        x.strokeStyle = pat;
        for (let i = 0; i < 4; i++) {
          const a = q[i],
            b = q[(i + 1) % 4],
            L = Math.hypot(b[0] - a[0], b[1] - a[1]),
            ux = (b[0] - a[0]) / L,
            uy = (b[1] - a[1]) / L,
            nx = uy,
            ny = -ux;
          for (let s = 0; s < L; s += entre(r, 0.09, 0.2)) {
            const l = entre(r, 0.35, 1.15) * (r() < 0.06 ? 1.5 : 1),
              d = entre(r, -0.3, 0.3);
            const X0 = a[0] + ux * s,
              Y0 = a[1] + uy * s;
            x.lineWidth = entre(r, 0.05, 0.1);
            x.globalAlpha = entre(r, 0.75, 1);
            x.beginPath();
            x.moveTo(X0 - nx * 0.5, Y0 - ny * 0.5);
            x.quadraticCurveTo(
              X0 + nx * l * 0.6 + ux * d * 0.2,
              Y0 + ny * l * 0.6 + uy * d * 0.2,
              X0 + nx * l + ux * d,
              Y0 + ny * l + uy * d,
            );
            x.stroke();
          }
        }
        x.globalAlpha = 1;
        // se intuye la trama abierta cerca del borde
      }
      traza(x, borde);
      x.fillStyle = pat;
      x.fill();
      if (tinte) {
        x.save();
        x.globalCompositeOperation = 'source-atop';
        x.globalCompositeOperation = 'multiply';
        traza(x, borde);
        x.clip();
        x.fillStyle = tinte;
        x.fillRect(-2, -2, w + 4, h + 4);
        x.restore();
      }
      // arrugas suaves de haber estado doblado
      x.save();
      traza(x, borde);
      x.clip();
      x.globalCompositeOperation = 'soft-light';
      for (let i = 0; i < 2; i++) {
        const v = r() < 0.5,
          c = entre(r, 0.25, 0.75) * (v ? w : h);
        const g = v ? x.createLinearGradient(c - 2.2, 0, c + 2.2, 0) : x.createLinearGradient(0, c - 2.2, 0, c + 2.2);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.42, 'rgba(255,255,255,.34)');
        g.addColorStop(0.5, 'rgba(0,0,0,.05)');
        g.addColorStop(0.58, 'rgba(0,0,0,.36)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g;
        x.fillRect(-2, -2, w + 4, h + 4);
      }
      x.restore();
      void e;
    },
    1024,
  );
}

/** Contorno de papel rasgado: devuelve el borde impreso y el alma blanca que asoma. */
function rasgado(r: () => number, w: number, h: number, lados: [boolean, boolean, boolean, boolean]): { cara: P[]; alma: P[] } {
  const q: P[] = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ],
    cara: P[] = [],
    alma: P[] = [];
  for (let i = 0; i < 4; i++) {
    const a = q[i],
      b = q[(i + 1) % 4],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / L,
      uy = (b[1] - a[1]) / L,
      nx = -uy,
      ny = ux;
    if (!lados[i]) {
      cara.push(a);
      alma.push(a);
      continue;
    }
    let v = 0;
    const n = Math.round(L / 0.22),
      f1 = entre(r, 0, 9);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      v = v * 0.82 + entre(r, -0.12, 0.12);
      const m = Math.sin(t * 5 + f1) * 0.5 + 0.7,
        d = Math.max(0, m + v) * Math.min(1, Math.min(t, 1 - t) * 12),
        an = Math.max(0.02, 0.28 + v * 0.9 + Math.sin(t * 17 + f1) * 0.16);
      alma.push([a[0] + ux * L * t + nx * d, a[1] + uy * L * t + ny * d]);
      cara.push([a[0] + ux * L * t + nx * (d + an), a[1] + uy * L * t + ny * (d + an)]);
    }
  }
  return { cara, alma };
}

export type Papel = 'milimetrado' | 'patron' | 'vegetal' | 'kraft' | 'recorte' | 'liso';
export function papel(clave: string, tipo: Papel, w: number, h: number, nota = '', titulo = false) {
  return estampa(
    `papel:${clave}:${tipo}:${w}x${h}:${nota}${titulo ? ':t' : ''}`,
    w,
    h,
    async (x, _e, r) => {
      const lados: [boolean, boolean, boolean, boolean] =
        tipo === 'vegetal' || tipo === 'liso' ? [false, false, false, false] : [r() < 0.35, r() < 0.55, r() < 0.75, r() < 0.35];
      if (!lados.some(Boolean) && tipo !== 'vegetal' && tipo !== 'liso') lados[2] = true;
      const { cara, alma } = rasgado(r, w, h, lados);
      const pap = await trama(x, 'papel'),
        kr = await trama(x, 'kraft'),
        arr = await trama(x, 'arrugado', 0, entre(r, 0, 30), entre(r, 0, 30));
      if (tipo !== 'vegetal') {
        traza(x, alma);
        x.fillStyle = tipo === 'kraft' ? '#d9c3a0' : '#fbf8f1';
        x.fill();
      }
      traza(x, cara);
      x.save();
      x.clip();
      if (tipo === 'vegetal') {
        x.fillStyle = 'rgba(247,241,226,.97)';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(255,255,255,.55)';
        x.lineWidth = 0.1;
        x.strokeRect(0.05, 0.05, w - 0.1, h - 0.1);
      } else {
        x.fillStyle = tipo === 'kraft' ? kr : pap;
        x.fillRect(0, 0, w, h);
      }
      if (tipo === 'milimetrado') {
        x.globalCompositeOperation = 'multiply';
        x.fillStyle = '#f4f5ea';
        x.fillRect(0, 0, w, h);
        for (const [paso, lw, a] of [
          [0.36, 0.018, 0.42],
          [1.8, 0.03, 0.6],
          [3.6, 0.05, 0.8],
        ] as const) {
          x.strokeStyle = `rgba(205,112,70,${a})`;
          x.lineWidth = lw;
          x.beginPath();
          for (let k = 0.3; k < w; k += paso) {
            x.moveTo(k, 0);
            x.lineTo(k, h);
          }
          for (let k = 0.5; k < h; k += paso) {
            x.moveTo(0, k);
            x.lineTo(w, k);
          }
          x.stroke();
        }
      }
      if (tipo === 'patron') {
        x.globalCompositeOperation = 'multiply';
        x.fillStyle = '#ecd9b4';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(52,44,40,.75)';
        x.lineWidth = 0.09;
        const c = (k: number) => {
          x.beginPath();
          x.moveTo(-1, h * 0.82 - k);
          x.bezierCurveTo(w * 0.3, h * 0.95 - k, w * 0.55, h * 0.3 - k, w + 1, h * 0.22 - k);
          x.stroke();
        };
        c(0);
        x.setLineDash([0.6, 0.34]);
        c(1.3);
        x.setLineDash([0.14, 0.3]);
        c(2.6);
        x.setLineDash([]);
        x.beginPath();
        x.moveTo(w * 0.2, h * 0.1);
        x.lineTo(w * 0.2, h * 0.56);
        x.moveTo(w * 0.2 - 0.4, h * 0.1 + 0.9);
        x.lineTo(w * 0.2, h * 0.1);
        x.lineTo(w * 0.2 + 0.4, h * 0.1 + 0.9);
        x.stroke();
        for (let k = 0; k < 4; k++) {
          const t = 0.2 + k * 0.2;
          x.beginPath();
          x.moveTo(w * t, h * (0.86 - t * 0.72));
          x.lineTo(w * t + 0.5, h * (0.86 - t * 0.72) + 0.75);
          x.lineTo(w * t - 0.25, h * (0.86 - t * 0.72) + 0.9);
          x.closePath();
          x.fillStyle = 'rgba(52,44,40,.75)';
          x.fill();
        }
        x.font = `600 1.5px ${ROTULO}`;
        x.fillStyle = 'rgba(52,44,40,.8)';
        for (const [n, a, b] of [
          ['38', 0.74, 0.2],
          ['40', 0.78, 0.34],
          ['42', 0.84, 0.5],
        ] as const)
          x.fillText(n, w * a, h * b);
      }
      if (tipo === 'recorte') {
        x.globalCompositeOperation = 'multiply';
        x.fillStyle = '#f0e6cf';
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(40,34,30,.52)';
        const col = Math.max(1, Math.round(w / 9)),
          cw = (w - 1) / col;
        for (let c = 0; c < col; c++)
          for (let y = 1.2; y < h - 0.6; y += 0.62) {
            if (r() < 0.06) continue;
            x.fillRect(0.9 + c * cw, y, (cw - 0.8) * (r() < 0.16 ? entre(r, 0.3, 0.8) : 1), 0.17);
          }
      }
      if (tipo !== 'vegetal') {
        x.globalCompositeOperation = 'multiply';
        x.globalAlpha = tipo === 'liso' ? 0.35 : 0.6;
        x.fillStyle = arr;
        x.fillRect(0, 0, w, h);
        x.globalAlpha = 1;
      }
      if (nota) {
        x.globalCompositeOperation = 'multiply';
        if (tipo !== 'liso' && tipo !== 'kraft') {
          x.globalCompositeOperation = 'source-over';
        }
        if (titulo) {
          x.strokeStyle = 'rgba(33,30,40,.28)';
          x.lineWidth = 0.07;
          for (let y = 6.2; y < h - 1.5; y += 2.9) {
            x.beginPath();
            x.moveTo(0, y);
            x.lineTo(w, y);
            x.stroke();
          }
          escribe(x, nota, 3.2, 3.8, w - 5, h - 5, 2.23, `600 1px ${ROTULO}`);
        } else escribe(x, nota, 1.1, 1.3, w - 2, h - 1.8, 1.15);
      }
      x.restore();
    },
    1024,
  );
}
function escribe(x: X, t: string, X0: number, Y0: number, w: number, h: number, cuerpo: number, letra = `500 1px ${TEXTO}`) {
  x.fillStyle = 'rgba(33,30,40,.86)';
  x.textBaseline = 'top';
  for (let c = cuerpo; c > 0.5; c *= 0.9) {
    x.font = letra.replace('1px', c + 'px');
    const l: string[] = [];
    let a = '';
    for (const p of t.replace(/\s+/g, ' ').split(' ')) {
      const b = a ? a + ' ' + p : p;
      if (x.measureText(b).width > w && a) {
        l.push(a);
        a = p;
      } else a = b;
    }
    l.push(a);
    if (l.length * c * 1.3 <= h || c < 0.56) {
      l.slice(0, Math.floor(h / c / 1.3)).forEach((s, i) => x.fillText(s, X0, Y0 + i * c * 1.3));
      return;
    }
  }
}

/** Etiqueta colgante de precio. */
export function etiqueta(clave: string, precio: string, tono: 'kraft' | 'blanca' | 'roja' = 'kraft') {
  const w = 5.4 + Math.max(0, precio.length - 4) * 0.82,
    h = 4.6;
  return estampa(
    `etiqueta:${precio}:${tono}:${clave}`,
    w,
    h,
    async x => {
      x.beginPath();
      x.moveTo(1.5, 0);
      x.lineTo(w, 0);
      x.lineTo(w, h);
      x.lineTo(1.5, h);
      x.lineTo(0, h - 1.4);
      x.lineTo(0, 1.4);
      x.closePath();
      x.fillStyle = await trama(x, tono === 'blanca' ? 'papel' : tono === 'roja' ? 'papel' : 'kraft');
      x.fill();
      if (tono === 'roja') {
        x.save();
        x.clip();
        x.globalCompositeOperation = 'multiply';
        x.fillStyle = '#c4202a';
        x.fillRect(0, 0, w, h);
        x.restore();
      }
      x.save();
      x.clip();
      x.globalCompositeOperation = 'multiply';
      x.globalAlpha = 0.5;
      x.fillStyle = await trama(x, 'arrugado', 20);
      x.fillRect(0, 0, w, h);
      x.restore();
      x.strokeStyle = tono === 'roja' ? 'rgba(255,240,230,.75)' : 'rgba(60,40,28,.45)';
      x.lineWidth = 0.06;
      x.strokeRect(1.75, 0.42, w - 2.15, h - 0.84);
      x.fillStyle = tono === 'roja' ? '#fff6ea' : '#2b211c';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      const cx = 1.75 + (w - 2.15) / 2;
      let c = 2.35;
      do {
        x.font = `600 ${c}px ${ROTULO}`;
        c *= 0.95;
      } while (x.measureText(precio).width > w - 2.9 && c > 0.6);
      x.fillText(precio, cx, h / 2 + 0.1);
      x.beginPath();
      x.arc(1.02, h / 2, 0.55, 0, 7);
      x.fillStyle = tono === 'kraft' ? '#8d2a22' : '#c9b48c';
      x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.beginPath();
      x.arc(1.02, h / 2, 0.27, 0, 7);
      x.fill();
    },
    512,
  );
}
/** Ticket de compra con los datos de la propia cosa. */
export function ticket(clave: string, lineas: { tienda: string; nombre: string; precio: string; fecha: string }) {
  const w = 11,
    h = 17;
  return estampa(
    `ticket:${clave}:${Object.values(lineas).join('|')}`,
    w,
    h,
    async (x, _e, r) => {
      x.beginPath();
      x.moveTo(0, 0.4);
      const n = 22;
      for (let i = 0; i <= n; i++) x.lineTo((w * i) / n, i % 2 ? 0 : 0.42);
      for (let i = n; i >= 0; i--) x.lineTo((w * i) / n, h - (i % 2 ? 0 : 0.42));
      x.closePath();
      x.fillStyle = await trama(x, 'papel');
      x.fill();
      x.save();
      x.clip();
      x.globalCompositeOperation = 'multiply';
      x.globalAlpha = 0.8;
      x.fillStyle = await trama(x, 'arrugado', 90, entre(r, 0, 20));
      x.fillRect(0, 0, w, h);
      x.globalAlpha = 1;
      x.fillStyle = 'rgba(62,60,86,.82)';
      x.textAlign = 'center';
      const cabe = (t: string, max: number, c: number, p = 500) => {
        x.font = `${p} ${c}px ${ROTULO}`;
        let s = t;
        while (x.measureText(s).width > max && s.length > 2) s = s.slice(0, -2) + '…';
        return s;
      };
      x.fillText(cabe(lineas.tienda || 'Compra', w - 1.4, 1.5, 600), w / 2, 3.1);
      x.fillText(cabe(lineas.fecha, w - 2, 0.85), w / 2, 4.3);
      x.textAlign = 'left';
      const raya = (y: number) => {
        x.beginPath();
        x.setLineDash([0.28, 0.2]);
        x.lineWidth = 0.06;
        x.strokeStyle = 'rgba(62,60,86,.6)';
        x.moveTo(0.8, y);
        x.lineTo(w - 0.8, y);
        x.stroke();
        x.setLineDash([]);
      };
      raya(4.8);
      x.fillText(cabe(lineas.nombre, w - 1.6, 0.95), 0.8, 6.2);
      for (let i = 0; i < 3; i++) {
        x.fillRect(0.8, 7.2 + i * 0.9, entre(r, 2, 5), 0.16);
        x.fillRect(w - 2.4, 7.2 + i * 0.9, 1.6, 0.16);
      }
      raya(10);
      x.font = `600 1.5px ${ROTULO}`;
      x.fillText('Total', 0.8, 11.8);
      x.textAlign = 'right';
      x.fillText(cabe(lineas.precio, 5.4, 1.4, 600), w - 0.8, 11.8);
      let k = 1.4;
      while (k < w - 1.4) {
        const b = entre(r, 0.06, 0.24);
        x.fillRect(k, 13.2, b, 2.2);
        k += b + entre(r, 0.07, 0.24);
      }
      x.restore();
    },
    1024,
  );
}
/** Cinta de algodón o de carrocero: sujeta papeles, no decora. */
export function cinta(clave: string, w: number, tono = '#e9dfc8') {
  const h = 2.7;
  return estampa(
    `cinta:${clave}:${w}:${tono}`,
    w,
    h,
    async (x, _e, r) => {
      const p: P[] = [[0, 0]];
      for (let i = 0; i <= 14; i++) p.push([w - (i % 2 ? 0.22 : 0) - entre(r, 0, 0.08), (h * i) / 14]);
      for (let i = 14; i >= 0; i--) p.push([(i % 2 ? 0.22 : 0) + entre(r, 0, 0.08), (h * i) / 14]);
      traza(x, p);
      x.fillStyle = await trama(x, 'papel');
      x.fill();
      x.save();
      x.clip();
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = tono;
      x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(90,70,40,.13)';
      x.lineWidth = 0.035;
      x.beginPath();
      for (let k = 0; k < w; k += 0.13) {
        x.moveTo(k + entre(r, 0, 0.04), 0);
        x.lineTo(k + entre(r, 0, 0.06), h);
      }
      x.stroke();
      x.globalAlpha = 0.7;
      x.fillStyle = await trama(x, 'arrugado', 45);
      x.fillRect(0, 0, w, h);
      x.restore();
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = 'rgba(0,0,0,.10)';
      x.fillRect(0, 0, w, h);
    },
    512,
  );
}
/** Sobre abierto, para la nota o como base. */
export function sobre(clave: string, w: number, h: number) {
  return estampa(
    `sobre:${clave}:${w}x${h}`,
    w,
    h,
    async x => {
      x.fillStyle = await trama(x, 'kraft');
      x.beginPath();
      x.rect(0, 0, w, h);
      x.fill();
      x.save();
      x.clip();
      x.lineWidth = 0.08;
      for (const [d, c] of [
        [0.12, 'rgba(255,245,220,.5)'],
        [0, 'rgba(70,42,20,.55)'],
      ] as const) {
        x.strokeStyle = c;
        x.beginPath();
        x.moveTo(0, h + d);
        x.lineTo(w * 0.46, h * 0.52 + d);
        x.quadraticCurveTo(w / 2, h * 0.48 + d, w * 0.54, h * 0.52 + d);
        x.lineTo(w, h + d);
        x.moveTo(0, d);
        x.lineTo(w * 0.45, h * 0.6 + d);
        x.quadraticCurveTo(w / 2, h * 0.66 + d, w * 0.55, h * 0.6 + d);
        x.lineTo(w, d);
        x.stroke();
      }
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = 'rgba(120,80,40,.10)';
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(w / 2, h * 0.65);
      x.lineTo(w, 0);
      x.fill();
      x.globalAlpha = 0.6;
      x.fillStyle = await trama(x, 'arrugado', 12);
      x.fillRect(0, 0, w, h);
      x.restore();
    },
    1024,
  );
}
