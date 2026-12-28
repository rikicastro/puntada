// El lienzo: una tela sin fin, una cámara y una lista de objetos en orden. Solo dibuja lo visible y solo cuando algo cambia.
import { cargarImagen, programa, textura, type FuenteImagen, type Programa } from './gl';
import * as S from './sombreadores';

export type Vec = { x: number; y: number };
export type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Una textura que se sabe pintar a varios tamaños. */
export type Estampa = {
  clave: string;
  ancho: number;
  alto: number;
  pintar: (ladoMayor: number) => FuenteImagen | Promise<FuenteImagen>;
  maximo?: number;
};

export type Pieza = {
  t: 'pieza';
  estampa: Estampa;
  x: number;
  y: number;
  w: number;
  h: number;
  giro: number;
  alto: number;
  esquinas?: [number, number, number, number];
  canto: number;
  cuelga?: number;
};
/** Hebra recta de agujero a agujero, o un agujero suelto. */
export type Hebra = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  grosor: number;
  lana?: boolean;
  comba?: number;
  alto?: number;
  semilla: number;
  hundeA?: boolean;
  hundeB?: boolean;
  agujero?: 'papel' | 'tela';
};
export type Hilos = {
  t: 'hilos';
  hebras: Hebra[];
  cosidas?: number;
  _vao?: WebGLVertexArrayObject;
  _buf?: WebGLBuffer;
  _n?: number;
};
export type Curva = {
  t: 'curva';
  puntos: Vec[];
  color: string;
  grosor: number;
  lana?: boolean;
  alto: number;
  blanda?: boolean;
  aguja?: Pieza;
  _m?: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number };
  _des?: Float32Array;
  _vel?: Float32Array;
  _sucia?: boolean;
};
export type Capa = Pieza | Hilos | Curva;
export type Objeto = {
  id: string;
  z: number;
  caja: Rect;
  capas: Capa[];
  mueve?: { x: number; y: number; alza: number };
  apaga?: number;
  opaco?: number;
  soloContorno?: boolean;
};

export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const NIVELES = [128, 256, 512, 1024, 2048];
type Entrada = { nivel: number; tex: WebGLTexture; bytes: number; usada: number; w: number; h: number };

export class Lienzo {
  gl!: WebGL2RenderingContext;
  cam = { x: 0, y: 0, zoom: 14 }; // zoom: píxeles CSS por celda
  objetos: Objeto[] = [];
  ancho = 1;
  alto = 1;
  dpr = 1;
  tareas = new Set<(dt: number) => boolean>(); // cada una devuelve true si quiere otro fotograma
  presupuesto = 260e6; // bytes de texturas
  private progs!: { tela: Programa; pieza: Programa; hilo: Programa; curva: Programa };
  private tex!: { tela: WebGLTexture; mancha: WebGLTexture; hilo: WebGLTexture };
  private esquinas!: WebGLBuffer;
  private vaoEsq!: WebGLVertexArrayObject;
  private cache = new Map<string, Entrada[]>();
  private pidiendo = new Set<string>();
  private cola: (() => Promise<void>)[] = [];
  private enCola = 0;
  private sucio = true;
  private t0 = 0;
  private reloj = 0;
  private imagenes: HTMLImageElement[] = [];
  lista = false;

  constructor(
    public canvas: HTMLCanvasElement,
    private guarda = false,
  ) {}

  async preparar(base = import.meta.env.BASE_URL) {
    this.imagenes = await Promise.all(['aida', 'mancha', 'hilo'].map(n => cargarImagen(`${base}tex/${n}.webp`)));
    this.montar();
    this.canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lista = false;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.cache.clear();
      this.pidiendo.clear();
      for (const o of this.objetos)
        for (const c of o.capas) {
          if (c.t === 'hilos') {
            c._vao = undefined;
            c._buf = undefined;
          }
          if (c.t === 'curva') {
            c._m = undefined;
          }
        }
      this.montar();
      this.pedir();
    });
    this.pedir();
  }
  private montar() {
    const gl = this.canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.guarda,
    })!;
    if (!gl) throw new Error('Este navegador no tiene WebGL2');
    this.gl = gl;
    this.progs = {
      tela: programa(gl, S.telaV, S.telaF),
      pieza: programa(gl, S.piezaV, S.piezaF),
      hilo: programa(gl, S.hiloV, S.hiloF),
      curva: programa(gl, S.curvaV, S.curvaF),
    };
    this.tex = {
      tela: textura(gl, this.imagenes[0], { repetir: true, aniso: 4 }),
      mancha: textura(gl, this.imagenes[1], { repetir: true }),
      hilo: textura(gl, this.imagenes[2], { repetir: true, aniso: 4, maxLod: 4 }),
    };
    this.esquinas = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.esquinas);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vaoEsq = gl.createVertexArray()!;
    gl.bindVertexArray(this.vaoEsq);
    for (const p of [this.progs.tela, this.progs.pieza]) {
      const l = gl.getAttribLocation(p.p, 'aEsq');
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.lista = true;
  }

  medir(w: number, h: number, dpr: number) {
    this.ancho = w;
    this.alto = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.sucio = true;
    this.pintar(performance.now());
  }
  pedir() {
    this.sucio = true;
    if (!this.reloj)
      this.reloj = requestAnimationFrame(t => {
        this.reloj = 0;
        this.pintar(t);
      });
  }

  aMundo(px: number, py: number): Vec {
    return { x: this.cam.x + (px - this.ancho / 2) / this.cam.zoom, y: this.cam.y + (py - this.alto / 2) / this.cam.zoom };
  }
  aPantalla(x: number, y: number): Vec {
    return { x: (x - this.cam.x) * this.cam.zoom + this.ancho / 2, y: (y - this.cam.y) * this.cam.zoom + this.alto / 2 };
  }
  vista(): Rect {
    const a = this.ancho / 2 / this.cam.zoom,
      b = this.alto / 2 / this.cam.zoom;
    return { x0: this.cam.x - a, x1: this.cam.x + a, y0: this.cam.y - b, y1: this.cam.y + b };
  }

  private pintar(t: number) {
    if (!this.lista) return;
    const dt = Math.min(0.05, (t - this.t0) / 1000 || 0.016);
    this.t0 = t;
    let sigue = false;
    for (const f of [...this.tareas]) sigue = f(dt) || sigue;
    const muelles = this.moverHilos(dt);
    if (this.sucio || sigue || muelles) {
      this.sucio = false;
      this.escena(this.canvas.width, this.canvas.height, this.cam.x, this.cam.y, this.cam.zoom * this.dpr);
    }
    this.limpiar();
    if (sigue || muelles || this.sucio) {
      const s = this.sucio;
      this.pedir();
      this.sucio = s || sigue || muelles;
    }
  }

  /** Dibuja la escena en el destino actual. `zoom` en píxeles reales por celda. */
  escena(w: number, h: number, cx: number, cy: number, zoom: number, voltea = false) {
    const gl = this.gl;
    gl.viewport(0, 0, w, h);
    const cam: [number, number, number, number] = [cx, cy, (2 * zoom) / w, ((2 * zoom) / h) * (voltea ? -1 : 1)];
    gl.disable(gl.BLEND);
    gl.useProgram(this.progs.tela.p);
    gl.bindVertexArray(this.vaoEsq);
    gl.uniform4f(this.progs.tela.u.uCam, ...cam);
    gl.uniform1f(this.progs.tela.u.uZoom, zoom);
    this.ata(0, this.tex.tela, this.progs.tela.u.uTela);
    this.ata(1, this.tex.mancha, this.progs.tela.u.uMancha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    for (const k of ['pieza', 'hilo', 'curva'] as const) {
      gl.useProgram(this.progs[k].p);
      gl.uniform4f(this.progs[k].u.uCam, ...cam);
      if (this.progs[k].u.uZoom) gl.uniform1f(this.progs[k].u.uZoom, zoom);
    }
    const v: Rect = { x0: cx - w / 2 / zoom, x1: cx + w / 2 / zoom, y0: cy - h / 2 / zoom, y1: cy + h / 2 / zoom };
    for (const o of this.objetos) {
      const mx = o.mueve?.x ?? 0,
        my = o.mueve?.y ?? 0,
        c = o.caja;
      if (c.x1 + mx < v.x0 || c.x0 + mx > v.x1 || c.y1 + my < v.y0 || c.y0 + my > v.y1 || o.opaco === 0) continue;
      for (const capa of o.capas) {
        if (capa.t === 'pieza') this.pieza(capa, o, zoom);
        else if (capa.t === 'hilos') this.hilos(capa, o);
        else this.curva(capa, o, zoom);
      }
    }
    gl.bindVertexArray(null);
  }
  private ata(n: number, t: WebGLTexture, u: WebGLUniformLocation) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(u, n);
  }

  private pieza(p: Pieza, o: Objeto, zoom: number) {
    const e = this.busca(p.estampa, Math.max(p.w, p.h) * zoom);
    if (!e) return;
    const gl = this.gl,
      { p: pr, u } = this.progs.pieza;
    gl.useProgram(pr);
    gl.bindVertexArray(this.vaoEsq);
    const alza = o.mueve?.alza ?? 0,
      alto = p.alto + alza * 2.6,
      esq = p.esquinas ?? [0, 0, 0, 0];
    const g = p.giro + (p.cuelga ?? 0);
    gl.uniform4f(u.uCaja, p.x + (o.mueve?.x ?? 0), p.y + (o.mueve?.y ?? 0) - alza * 0.5, p.w / 2, p.h / 2);
    gl.uniform3f(u.uGiro, Math.cos(g), Math.sin(g), 1 + alza * 0.02);
    gl.uniform1f(u.uMargen, (alto + Math.max(...esq)) * 1.7 + 0.8);
    gl.uniform2f(u.uTam, e.w, e.h);
    gl.uniform1f(u.uAlto, alto);
    gl.uniform4f(u.uEsquinas, ...esq);
    gl.uniform1f(u.uCanto, p.canto);
    gl.uniform1f(u.uOpaco, o.opaco ?? 1);
    gl.uniform1f(u.uApaga, o.apaga ?? 0);
    gl.uniform1f(u.uSoloSombra, 0);
    this.ata(0, e.tex, u.uTex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private hilos(h: Hilos, o: Objeto) {
    const gl = this.gl,
      { p, u } = this.progs.hilo;
    if (!h._vao) this.subir(h);
    const n = Math.min(h._n!, Math.ceil(h.cosidas ?? h._n!));
    if (!n) return;
    gl.useProgram(p);
    gl.uniform3f(u.uMueve, o.mueve?.x ?? 0, (o.mueve?.y ?? 0) - (o.mueve?.alza ?? 0) * 0.5, o.mueve?.alza ?? 0);
    gl.uniform1f(u.uApaga, o.apaga ?? 0);
    gl.uniform1f(u.uOpaco, o.opaco ?? 1);
    this.ata(0, this.tex.hilo, u.uHilo);
    gl.bindVertexArray(h._vao!);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  private subir(h: Hilos) {
    const gl = this.gl,
      { p } = this.progs.hilo,
      N = 13;
    const f = new Float32Array(h.hebras.length * N),
      b = new Uint8Array(f.buffer);
    h.hebras.forEach((s, i) => {
      const k = i * N;
      f[k] = s.x0;
      f[k + 1] = s.y0;
      f[k + 2] = s.x1;
      f[k + 3] = s.y1;
      f[k + 4] = s.grosor;
      f[k + 5] = s.semilla;
      f[k + 6] = s.comba ?? 0;
      f[k + 7] = s.alto ?? 0.12;
      const c = rgb(s.color);
      b.set([...c, s.agujero ? (s.agujero === 'papel' ? 191 : 255) : s.lana ? 100 : 0], (k + 8) * 4);
      f[k + 9] = s.hundeA === false ? 0 : 1;
      f[k + 10] = s.hundeB === false ? 0 : 1;
      f[k + 11] = 0;
      f[k + 12] = 1;
    });
    h._vao = gl.createVertexArray()!;
    h._buf = gl.createBuffer()!;
    h._n = h.hebras.length;
    gl.bindVertexArray(h._vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.esquinas);
    let l = gl.getAttribLocation(p, 'aEsq');
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, h._buf);
    gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW);
    for (const [nom, tam, tipo, des] of [
      ['iAB', 4, gl.FLOAT, 0],
      ['iForma', 4, gl.FLOAT, 16],
      ['iColor', 4, gl.UNSIGNED_BYTE, 32],
      ['iFin', 4, gl.FLOAT, 36],
    ] as const) {
      l = gl.getAttribLocation(p, nom);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, tam, tipo, tipo === gl.UNSIGNED_BYTE, N * 4, des);
      gl.vertexAttribDivisor(l, 1);
    }
  }
  /** Avance de una hebra concreta mientras se cose: 0 nada, 1 entera. */
  avance(h: Hilos, i: number, hasta: number) {
    if (!h._vao) this.subir(h);
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, h._buf!);
    gl.bufferSubData(gl.ARRAY_BUFFER, (i * 13 + 12) * 4, new Float32Array([hasta]));
  }

  private curva(c: Curva, o: Objeto, zoom: number) {
    const gl = this.gl,
      { p, u } = this.progs.curva;
    if (c.puntos.length < 2) return;
    if (!c._m || c._sucia) this.subirCurva(c);
    gl.useProgram(p);
    const a = o.mueve?.alza ?? 0;
    gl.uniform3f(u.uMueve, o.mueve?.x ?? 0, (o.mueve?.y ?? 0) - a * 0.5, a);
    gl.uniform1f(u.uApaga, o.apaga ?? 0);
    gl.uniform1f(u.uOpaco, o.opaco ?? 1);
    this.ata(0, this.tex.hilo, u.uHilo);
    gl.bindVertexArray(c._m!.vao);
    if (zoom * c.grosor > 1.2) {
      gl.uniform1f(u.uSombra, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, c._m!.n);
    }
    gl.uniform1f(u.uSombra, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, c._m!.n);
    if (c.aguja) {
      const n = c.puntos.length - 1,
        d = c._des,
        ax = c.puntos[n].x + (d ? d[n * 2] : 0),
        ay = c.puntos[n].y + (d ? d[n * 2 + 1] : 0);
      const ag = c.aguja;
      this.pieza({ ...ag, x: ax + ag.x, y: ay + ag.y }, o, zoom);
    }
  }
  private subirCurva(c: Curva) {
    const gl = this.gl,
      { p } = this.progs.curva;
    const d = c._des;
    const P = c.puntos.map((q, i) => (d ? { x: q.x + d[i * 2], y: q.y + d[i * 2 + 1] } : q));
    const m: Vec[] = [];
    const n = P.length;
    for (let i = 0; i < n - 1; i++) {
      const a = P[Math.max(0, i - 1)],
        b = P[i],
        e = P[i + 1],
        f = P[Math.min(n - 1, i + 2)];
      const pasos = Math.max(2, Math.ceil(Math.hypot(e.x - b.x, e.y - b.y) / 0.3));
      for (let k = 0; k < pasos; k++) {
        const t = k / pasos,
          t2 = t * t,
          t3 = t2 * t;
        const g = (a0: number, b0: number, e0: number, f0: number) =>
          0.5 * (2 * b0 + (e0 - a0) * t + (2 * a0 - 5 * b0 + 4 * e0 - f0) * t2 + (3 * b0 - a0 - 3 * e0 + f0) * t3);
        m.push({ x: g(a.x, b.x, e.x, f.x), y: g(a.y, b.y, e.y, f.y) });
      }
    }
    m.push(P[n - 1]);
    const N = 9,
      F = new Float32Array(m.length * 2 * N),
      B = new Uint8Array(F.buffer);
    let arco = 0;
    const col = rgb(c.color);
    m.forEach((q, i) => {
      const a = m[Math.max(0, i - 1)],
        b = m[Math.min(m.length - 1, i + 1)];
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      if (i) arco += Math.hypot(q.x - m[i - 1].x, q.y - m[i - 1].y);
      const punta = Math.min(1, 0.55 + (arco / c.grosor) * 0.3);
      for (const lado of [-1, 1]) {
        const k = (i * 2 + (lado > 0 ? 1 : 0)) * N;
        F.set([q.x, q.y, (b.x - a.x) / L, (b.y - a.y) / L, arco, lado, c.grosor * punta, c.alto * Math.min(1, arco / 2)], k);
        B.set([...col, c.lana ? 100 : 0], (k + 8) * 4);
      }
    });
    if (!c._m) {
      const vao = gl.createVertexArray()!,
        buf = gl.createBuffer()!;
      c._m = { vao, buf, n: 0 };
    }
    gl.bindVertexArray(c._m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, c._m.buf);
    gl.bufferData(gl.ARRAY_BUFFER, F, gl.DYNAMIC_DRAW);
    c._m.n = m.length * 2;
    c._sucia = false;
    for (const [nom, tam, tipo, des] of [
      ['aPos', 2, gl.FLOAT, 0],
      ['aTg', 2, gl.FLOAT, 8],
      ['aUV', 4, gl.FLOAT, 16],
      ['aColor', 4, gl.UNSIGNED_BYTE, 32],
    ] as const) {
      const l = gl.getAttribLocation(p, nom);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, tam, tipo, tipo === gl.UNSIGNED_BYTE, N * 4, des);
    }
  }

  /** Empuja lo que cuelga (al arrastrar o al pasar la mano). */
  empujar(o: Objeto, dx: number, dy: number) {
    for (const c of o.capas) {
      if (c.t === 'curva' && c.blanda) {
        const n = c.puntos.length;
        c._des ??= new Float32Array(n * 2);
        c._vel ??= new Float32Array(n * 2);
        for (let i = 1; i < n; i++) {
          const k = (i / n) ** 1.3;
          c._des[i * 2] -= dx * k * 0.8;
          c._des[i * 2 + 1] -= dy * k * 0.8;
          const l = Math.hypot(c._des[i * 2], c._des[i * 2 + 1]),
            m = 7 * k;
          if (l > m) {
            c._des[i * 2] *= m / l;
            c._des[i * 2 + 1] *= m / l;
          }
        }
        c._sucia = true;
      }
      if (c.t === 'pieza' && c.cuelga !== undefined) c.cuelga = Math.max(-0.35, Math.min(0.35, c.cuelga + dx * 0.03));
    }
    this.pedir();
  }
  private moverHilos(dt: number): boolean {
    let vivo = false;
    const v = this.vista();
    for (const o of this.objetos)
      for (const c of o.capas) {
        if (c.t === 'curva' && c._des && c._vel) {
          const dentro = !(o.caja.x1 < v.x0 || o.caja.x0 > v.x1 || o.caja.y1 < v.y0 || o.caja.y0 > v.y1);
          let e = 0;
          for (let i = 2; i < c._des.length; i++) {
            const k = 1 - (i >> 1) / c.puntos.length;
            c._vel[i] += (-c._des[i] * (60 + 90 * k) - c._vel[i] * 7) * dt;
            c._des[i] += c._vel[i] * dt;
            e += Math.abs(c._des[i]) + Math.abs(c._vel[i]) * 0.05;
          }
          if (e < 0.02 * c.puntos.length || !dentro) {
            c._des = undefined;
            c._vel = undefined;
          } else vivo = true;
          c._sucia = true;
        } else if (c.t === 'pieza' && c.cuelga) {
          const p = c as Pieza & { _w?: number };
          p._w = ((p._w ?? 0) + -c.cuelga * 70 * dt) * Math.exp(-2.6 * dt);
          c.cuelga += p._w * dt;
          if (Math.abs(c.cuelga) < 0.001 && Math.abs(p._w) < 0.01) c.cuelga = 0;
          else vivo = true;
        }
      }
    return vivo;
  }

  // ---- texturas a varios tamaños, con un tope de memoria
  private busca(e: Estampa, px: number): Entrada | undefined {
    const tope = e.maximo ?? 2048;
    let i = NIVELES.findIndex(n => n >= px * 0.85);
    if (i < 0) i = NIVELES.length - 1;
    const quiere = Math.min(NIVELES[i], tope);
    const l = this.cache.get(e.clave) ?? [];
    const ahora = this.t0;
    let mejor: Entrada | undefined;
    for (const x of l)
      if (
        !mejor ||
        (x.nivel >= quiere ? x.nivel < mejor.nivel || mejor.nivel < quiere : x.nivel > mejor.nivel && mejor.nivel < quiere)
      )
        mejor = x;
    if (mejor) mejor.usada = ahora;
    if (!mejor || mejor.nivel < quiere) this.encarga(e, mejor ? quiere : Math.min(quiere, 512));
    return mejor;
  }
  private encarga(e: Estampa, nivel: number) {
    const k = e.clave + '@' + nivel;
    if (this.pidiendo.has(k)) return;
    this.pidiendo.add(k);
    this.cola.push(async () => {
      try {
        const img = await e.pintar(nivel);
        if (!this.lista) return;
        const w = (img as HTMLCanvasElement).width,
          h = (img as HTMLCanvasElement).height;
        const tex = textura(this.gl, img, { aniso: 4 });
        const l = this.cache.get(e.clave) ?? [];
        l.push({ nivel, tex, bytes: w * h * 5.33, usada: this.t0, w, h });
        this.cache.set(e.clave, l);
        this.pedir();
      } catch (x) {
        console.warn('estampa', e.clave, x);
        setTimeout(() => this.pidiendo.delete(k), 4000);
        return;
      }
      this.pidiendo.delete(k);
    });
    this.tirar();
  }
  private tirar() {
    while (this.enCola < 3 && this.cola.length) {
      const f = this.cola.shift()!;
      this.enCola++;
      f().finally(() => {
        this.enCola--;
        this.tirar();
      });
    }
  }
  /** Pinta ya, sin esperar al siguiente fotograma. */
  ahora() {
    this.sucio = true;
    this.pintar(performance.now());
  }
  /** ¿Queda alguna textura por llegar? */
  get pendiente() {
    return this.cola.length + this.enCola > 0;
  }
  private limpiar() {
    let total = 0;
    const todas: [string, Entrada][] = [];
    for (const [k, l] of this.cache)
      for (const e of l) {
        total += e.bytes;
        todas.push([k, e]);
      }
    if (total < this.presupuesto) return;
    todas.sort((a, b) => a[1].usada - b[1].usada || b[1].bytes - a[1].bytes);
    for (const [k, e] of todas) {
      if (total < this.presupuesto * 0.8) break;
      if (e.usada >= this.t0) break;
      const l = this.cache.get(k)!;
      if (l.length === 1 && e.nivel <= 256) continue;
      this.gl.deleteTexture(e.tex);
      total -= e.bytes;
      const q = l.filter(x => x !== e);
      if (q.length) this.cache.set(k, q);
      else this.cache.delete(k);
    }
  }
  olvidar(clave: string) {
    for (const k of [...this.cache.keys()])
      if (k.startsWith(clave)) {
        for (const e of this.cache.get(k)!) this.gl.deleteTexture(e.tex);
        this.cache.delete(k);
      }
  }
  soltar(o: Objeto) {
    const gl = this.gl;
    for (const c of o.capas) {
      if (c.t === 'hilos' && c._vao) {
        gl.deleteVertexArray(c._vao);
        gl.deleteBuffer(c._buf!);
        c._vao = undefined;
      }
      if (c.t === 'curva' && c._m) {
        gl.deleteVertexArray(c._m.vao);
        gl.deleteBuffer(c._m.buf);
        c._m = undefined;
      }
    }
  }
}
