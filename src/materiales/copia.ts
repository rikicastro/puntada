// Copias en papel de verdad: brillo de laboratorio, algodón mate, página de revista y fotocopia. Cada una envejece distinto.
import { lienzo2d, niveles, revelar, type Imagen, type Tratamiento } from '../foto/tratamiento';
import { azar, entre, semillaDe } from '../bordado/semilla';
import { escaneo, estampa } from './estampas';

export type Papel = 'brillo' | 'mate' | 'revista' | 'fotocopia';
export function papelDe(id: string, t: Tratamiento): Papel {
  const r = azar(semillaDe('papel' + id))();
  return t === 'color'
    ? r < 0.45
      ? 'brillo'
      : r < 0.75
        ? 'mate'
        : 'revista'
    : r < 0.36
      ? 'brillo'
      : r < 0.68
        ? 'mate'
        : r < 0.86
          ? 'revista'
          : 'fotocopia';
}

export function copia(id: string, imagen: () => Promise<Imagen>, w: number, h: number, trat: Tratamiento) {
  const tipo = papelDe(id, trat);
  return estampa(`foto:${id}:${tipo}:${w}x${h}#${trat}`, w, h, async (x, e, r) => {
    const im = await imagen(),
      fibra = await escaneo('papel'),
      arr = await escaneo('arrugado');
    const W = Math.ceil(w * e),
      H = Math.ceil(h * e),
      T = x.getTransform();
    // --- la hoja, cortada a mano: lados casi rectos y esquinas gastadas
    const lado = Math.min(w, h),
      borde: [number, number][] = [];
    const q: [number, number][] = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ].map(([a, b]) => [a + entre(r, -0.16, 0.16), b + entre(r, -0.16, 0.16)]);
    const tosco = tipo === 'revista' ? 0.1 : tipo === 'fotocopia' ? 0.05 : 0.012;
    for (let i = 0; i < 4; i++) {
      const a = q[i],
        b = q[(i + 1) % 4],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(L / (tosco > 0.04 ? 3.2 : 1.5)),
        dx = (b[0] - a[0]) / L,
        dy = (b[1] - a[1]) / L,
        roma = entre(r, 0.06, 0.3);
      for (let k = 0; k < n; k++) {
        const s = k ? k / n : roma / L;
        const d = k ? entre(r, -tosco, tosco) : 0;
        borde.push([a[0] + dx * L * s - dy * d, a[1] + dy * L * s + dx * d]);
      }
      borde.push([b[0] - dx * roma, b[1] - dy * roma]);
    }
    const hoja = () => {
      x.beginPath();
      borde.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
      x.closePath();
    };
    const [c, y] = lienzo2d(W, H);
    y.imageSmoothingQuality = 'high';
    const base = { brillo: '#f1ede4', mate: '#efe9dd', revista: '#ebe5d8', fotocopia: '#ebe8e0' }[tipo];
    y.fillStyle = base;
    y.fillRect(0, 0, W, H);
    // --- la tinta
    const m =
      tipo === 'revista'
        ? 0
        : tipo === 'fotocopia'
          ? lado * 0.05
          : tipo === 'mate'
            ? r() < 0.5
              ? lado * entre(r, 0.055, 0.085)
              : 0
            : r() < 0.72
              ? lado * entre(r, 0.028, 0.042)
              : 0;
    const pie = tipo === 'mate' && m ? m * entre(r, 0.1, 0.8) : 0;
    const X = Math.round(m * e),
      Y = Math.round(m * e),
      fw = W - 2 * X,
      fh = H - 2 * Y - Math.round(pie * e);
    const k = Math.max(fw / im.width, fh / im.height),
      sw = fw / k,
      sh = fh / k;
    const [t, z] = lienzo2d(fw, fh);
    z.fillStyle = '#fff';
    z.fillRect(0, 0, fw, fh);
    z.imageSmoothingQuality = 'high';
    z.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, fw, fh);
    revelar(z, t.width, t.height, trat, niveles(im));
    const d = z.getImageData(0, 0, t.width, t.height),
      D = d.data,
      gris = trat !== 'color'; // el negro impreso nunca es negro y el blanco es el del papel
    const [n0, n1, cal] = { brillo: [22, 248, 0.1], mate: [27, 243, 0.4], revista: [33, 238, 0.8], fotocopia: [26, 243, 0] }[
      tipo
    ] as [number, number, number];
    const paso = 0.17 * e,
      trama = tipo === 'revista' && paso >= 3.2,
      ca = Math.cos(0.785),
      sa = Math.sin(0.785);
    for (let j = 0, i = 0; j < t.height; j++)
      for (let a = 0; a < t.width; a++, i += 4) {
        if (tipo === 'fotocopia') {
          const l = (D[i] + D[i + 1] + D[i + 2]) / 765,
            v = Math.max(0, Math.min(1, (l - 0.5) * 1.75 + 0.52));
          D[i] = D[i + 1] = D[i + 2] = v * 255;
        }
        if (trama) {
          const u = (a * ca + j * sa) / paso,
            v = (-a * sa + j * ca) / paso,
            p = (Math.cos(u * 6.283) + Math.cos(v * 6.283)) / 4 + 0.5;
          for (let s = 0; s < 3; s++) {
            const l = D[i + s] / 255,
              g = Math.max(0, Math.min(1, (l - p) * 3.2 + 0.5));
            D[i + s] = 255 * (l * 0.5 + g * 0.5);
          }
        }
        for (let s = 0; s < 3; s++) D[i + s] = n0 + (D[i + s] / 255) * (n1 - n0);
        if (gris) {
          D[i] += cal * 5;
          D[i + 2] -= cal * 7;
        } else {
          const l = (D[i] + D[i + 1] + D[i + 2]) / 3,
            q = tipo === 'brillo' ? 0.92 : 0.82;
          for (let s = 0; s < 3; s++) D[i + s] = l + (D[i + s] - l) * q;
          D[i] += cal * 3;
          D[i + 2] -= cal * 6;
        }
      }
    z.putImageData(d, 0, 0);
    y.globalCompositeOperation = 'multiply';
    y.drawImage(t, X, Y);
    if (m) {
      y.globalAlpha = 0.22;
      y.filter = `blur(${Math.max(0.3, e * 0.03)}px)`;
      y.drawImage(t, X, Y);
      y.filter = 'none';
      y.globalAlpha = 1;
    } // la tinta cala un poco fuera
    // --- la fibra del papel se nota también debajo de la tinta
    const pat = y.createPattern(fibra, 'repeat')!;
    pat.setTransform(new DOMMatrix().rotate(entre(r, 0, 90)).scale((22 / fibra.width) * e));
    y.globalAlpha = tipo === 'brillo' ? 0.45 : 1;
    y.fillStyle = pat;
    y.fillRect(0, 0, W, H);
    if (tipo === 'mate') {
      y.globalCompositeOperation = 'soft-light';
      y.globalAlpha = 0.55;
      y.fillRect(0, 0, W, H);
    }
    y.globalCompositeOperation = 'multiply';
    if (tipo === 'revista' || tipo === 'fotocopia') {
      const p2 = y.createPattern(arr, 'repeat')!;
      p2.setTransform(new DOMMatrix().rotate(entre(r, 0, 360)).scale((48 / arr.width) * e));
      y.globalAlpha = tipo === 'revista' ? 0.85 : 0.6;
      y.fillStyle = p2;
      y.fillRect(0, 0, W, H);
    }
    y.globalAlpha = 1;
    // --- la hoja no está plana: ondas anchas que cogen luz de arriba a la izquierda
    y.globalCompositeOperation = 'soft-light';
    for (let i = 0; i < 3; i++) {
      const a = entre(r, 0, 3.14),
        cx = entre(r, 0.15, 0.85) * W,
        cy = entre(r, 0.15, 0.85) * H,
        R = entre(r, 0.22, 0.42) * Math.max(W, H),
        s = Math.sign(Math.cos(a) * 0.6 + Math.sin(a) * 0.8) || 1;
      const g = y.createLinearGradient(
          cx - Math.cos(a) * R * s,
          cy - Math.sin(a) * R * s,
          cx + Math.cos(a) * R * s,
          cy + Math.sin(a) * R * s,
        ),
        f = tipo === 'brillo' ? 0.2 : 0.3;
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.35, `rgba(255,252,240,${f})`);
      g.addColorStop(0.52, 'rgba(128,128,128,0)');
      g.addColorStop(0.7, `rgba(20,14,8,${f})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      y.fillStyle = g;
      y.fillRect(0, 0, W, H);
    }
    // --- reflejo del papel brillante: una ventana lejana, muy abierta
    if (tipo === 'brillo') {
      y.globalCompositeOperation = 'screen';
      const a = entre(r, 0.5, 1),
        c0 = entre(r, 0.05, 0.5) * W;
      const g = y.createLinearGradient(c0, 0, c0 + Math.cos(a) * W * 0.5, Math.sin(a) * W * 0.5);
      g.addColorStop(0, 'rgba(255,250,240,0)');
      g.addColorStop(0.4, 'rgba(255,250,240,.13)');
      g.addColorStop(0.62, 'rgba(255,250,240,.17)');
      g.addColorStop(0.7, 'rgba(255,250,240,.03)');
      g.addColorStop(1, 'rgba(255,250,240,0)');
      y.fillStyle = g;
      y.fillRect(0, 0, W, H);
    }
    // --- vida: algún doblez, motas y roces
    y.globalCompositeOperation = 'source-over';
    y.lineCap = 'round';
    if (r() < 0.6) {
      const s = [r() < 0.5, r() < 0.5],
        L = lado * entre(r, 0.08, 0.17),
        ax = s[0] ? W : 0,
        ay = s[1] ? H : 0,
        dx = (s[0] ? -1 : 1) * L * e,
        dy = (s[1] ? -1 : 1) * L * e * entre(r, 0.7, 1.3);
      y.strokeStyle = 'rgba(255,253,246,.6)';
      y.lineWidth = e * 0.07;
      y.beginPath();
      y.moveTo(ax + dx, ay);
      y.quadraticCurveTo(ax + dx * 0.55, ay + dy * 0.5, ax, ay + dy);
      y.stroke();
      y.strokeStyle = 'rgba(30,20,12,.28)';
      y.lineWidth = e * 0.05;
      y.translate(e * 0.06, e * 0.07);
      y.stroke();
      y.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (tipo === 'revista') {
      const vx = entre(r, 0.35, 0.65) * W;
      for (const [o, cc] of [
        [-0.09, 'rgba(255,250,238,.42)'],
        [0.05, 'rgba(30,20,10,.26)'],
      ] as const) {
        y.strokeStyle = cc;
        y.lineWidth = e * 0.11;
        y.beginPath();
        y.moveTo(vx + o * e, 0);
        y.lineTo(vx + o * e + W * 0.004, H);
        y.stroke();
      }
    }
    for (let i = 0; i < 16; i++) {
      y.fillStyle = r() < 0.6 ? 'rgba(255,253,246,.5)' : 'rgba(40,30,22,.28)';
      y.beginPath();
      y.arc(r() * W, r() * H, e * entre(r, 0.02, 0.055), 0, 7);
      y.fill();
    }
    // --- a la tela
    x.save();
    hoja();
    x.clip();
    x.setTransform(1, 0, 0, 1, T.e, T.f);
    x.drawImage(c, -1, -1, W + 2, H + 2);
    x.restore();
    // canto: arriba a la izquierda coge luz, abajo a la derecha se apaga; la tinta salta en las esquinas
    x.save();
    hoja();
    x.clip();
    x.lineJoin = 'round';
    for (const [ox, oy, cc, g] of [
      [0.05, 0.06, 'rgba(255,253,246,.75)', 0.1],
      [-0.05, -0.06, 'rgba(48,36,26,.34)', 0.13],
    ] as const) {
      x.save();
      x.translate(ox, oy);
      x.strokeStyle = cc;
      x.lineWidth = g;
      const p = new Path2D();
      (ox > 0
        ? [
            [w, 0],
            [0, 0],
            [0, h],
          ]
        : [
            [w, 0],
            [w, h],
            [0, h],
          ]
      ).forEach((v, i) => (i ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1])));
      x.stroke(p);
      x.restore();
    }
    if (!m)
      for (let i = 0; i < 34; i++) {
        const s = Math.floor(r() * 4),
          cerca = r() < 0.6 ? r() ** 3 * 0.5 : r(),
          u = r() < 0.5 ? cerca : 1 - cerca;
        const px = s % 2 ? (s === 1 ? w : 0) : u * w,
          py = s % 2 ? u * h : s ? h : 0;
        x.fillStyle = 'rgba(247,243,233,.8)';
        x.beginPath();
        x.ellipse(px, py, entre(r, 0.04, 0.22), entre(r, 0.03, 0.1), s % 2 ? 1.57 : 0, 0, 7);
        x.fill();
      }
    x.restore();
  });
}
