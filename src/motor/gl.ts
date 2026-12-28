// Lo mínimo de WebGL2 que necesita el lienzo.

export type Programa = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> };

export function programa(gl: WebGL2RenderingContext, vert: string, frag: string): Programa {
  const p = gl.createProgram()!;
  for (const [tipo, fuente] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + fuente);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'enlace');
  const u: Programa['u'] = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0;
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i)!;
    const nombre = a.name.replace('[0]', '');
    u[nombre] = gl.getUniformLocation(p, nombre)!;
  }
  return { p, u };
}

export type FuenteImagen = HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas;

export function textura(
  gl: WebGL2RenderingContext,
  img: FuenteImagen,
  op: { repetir?: boolean; premultiplicar?: boolean; aniso?: number; maxLod?: number } = {},
): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, op.premultiplicar ?? true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img as TexImageSource);
  gl.generateMipmap(gl.TEXTURE_2D);
  const borde = op.repetir ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borde);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borde);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (op.maxLod !== undefined) gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, op.maxLod);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext && op.aniso)
    gl.texParameterf(
      gl.TEXTURE_2D,
      ext.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(op.aniso, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
    );
  return t;
}

export function cargarImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => mal(new Error('No se pudo cargar ' + src));
    i.src = src;
  });
}
