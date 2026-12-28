// Todos los sombreadores comparten una sola luz, que viene de arriba a la izquierda.
const LUZ = `
const vec3 LUZ = vec3(-.458, -.598, .658);          // y crece hacia abajo
const vec2 CAE = vec2(.61, .79);                    // hacia dónde caen las sombras
vec3 aLineal(vec3 c){ return pow(c, vec3(2.2)); }
vec3 aPantalla(vec3 c){ return pow(max(c, 0.), vec3(1. / 2.2)); }
`;
const CAMARA = `
uniform vec4 uCam;   // centro x, y en celdas; 2*zoom/ancho, 2*zoom/alto
vec4 proyecta(vec2 m){ return vec4((m.x - uCam.x) * uCam.z, -(m.y - uCam.y) * uCam.w, 0., 1.); }
`;

// ---------------------------------------------------------------- tela
export const telaV = `
in vec2 aEsq; out vec2 vM; uniform vec4 uCam;
void main(){ gl_Position = vec4(aEsq, 0., 1.); vM = uCam.xy + vec2(aEsq.x / uCam.z, -aEsq.y / uCam.w); }`;
export const telaF = `${LUZ}
in vec2 vM; out vec4 o; uniform sampler2D uTela, uMancha; uniform float uZoom;
void main(){
  vec3 c = texture(uTela, vM / 12., .35).rgb;
  vec3 medio = vec3(.884, .846, .772);
  c = mix(medio, c, mix(.34, 1., smoothstep(9., 36., uZoom)));
  // de lejos, solo queda el tono medio: sin moaré
  float lejos = 1. - smoothstep(1.6, 5., uZoom);
  c = mix(c, medio, lejos);
  float m = texture(uMancha, vM / 173.).g * .6 + texture(uMancha, vM.yx / 611. + .3).g * .4;
  float onda = texture(uMancha, vM / 1450. + .17, 3.).g;
  c *= 1.05 * (1. + (m - .5) * .075 + (onda - .5) * .09);
  o = vec4(c, 1.);
}`;

// ---------------------------------------------------------------- piezas planas (fotos, papeles, retales, mercería)
export const piezaV = `${CAMARA}
in vec2 aEsq; out vec2 vUV; out vec2 vL;
uniform vec4 uCaja;      // centro x, y, medio ancho, medio alto
uniform vec3 uGiro;      // cos, sen, escala
uniform float uMargen;   // celdas de más para que quepa la sombra
void main(){
  vec2 h = uCaja.zw; vec2 l = aEsq * (h + uMargen); vL = l;
  vUV = l / h * .5 + .5; l *= uGiro.z;
  gl_Position = proyecta(uCaja.xy + vec2(l.x * uGiro.x - l.y * uGiro.y, l.x * uGiro.y + l.y * uGiro.x));
}`;
export const piezaF = `${LUZ}
in vec2 vUV; in vec2 vL; out vec4 o;
uniform sampler2D uTex; uniform vec4 uCaja; uniform vec3 uGiro; uniform vec2 uTam;
uniform float uAlto;     // separación general de lo que hay debajo, en celdas
uniform vec4 uEsquinas;  // cuánto se levanta cada esquina: ai, ad, bi, bd
uniform float uCanto;    // grosor aparente del papel o la tela
uniform float uOpaco, uApaga, uSoloSombra;
float dentro(vec2 u){ vec2 s = step(vec2(0.), u) * step(u, vec2(1.)); return s.x * s.y; }
float alfa(vec2 u, float lod){ return textureLod(uTex, clamp(u, 0., 1.), lod).a * dentro(u); }
float alza(vec2 u){ u = clamp(u, 0., 1.); vec2 a = pow(1. - u, vec2(2.6)), b = pow(u, vec2(2.6));
  return uEsquinas.x * a.x * a.y + uEsquinas.y * b.x * a.y + uEsquinas.z * a.x * b.y + uEsquinas.w * b.x * b.y; }
vec2 aLocal(vec2 v){ return vec2(v.x * uGiro.x + v.y * uGiro.y, -v.x * uGiro.y + v.y * uGiro.x) / uGiro.z; }
float sombra(vec2 u, float alto, float lodBase){
  vec2 q = u - aLocal(CAE) * alto / (uCaja.zw * 2.);
  float r = alto * .55 + .06; vec2 paso = r / (uCaja.zw * 2.);
  float lod = max(lodBase, log2(max(r * uTam.x / (uCaja.z * 2.) * .7, 1.)));
  float s = alfa(q, lod) * 2.;
  s += alfa(q + paso * vec2(.9, .2), lod) + alfa(q + paso * vec2(-.9, -.2), lod) + alfa(q + paso * vec2(.2, -.9), lod) + alfa(q + paso * vec2(-.2, .9), lod);
  return s / 6.;
}
void main(){
  vec4 t = texture(uTex, clamp(vUV, 0., 1.)) * dentro(vUV);
  float lodBase = textureQueryLodAprox(vUV * uTam);
  float al = uAlto + alza(vUV - aLocal(CAE) * uAlto / (uCaja.zw * 2.));
  float hay = step(.001, uAlto + uCanto); // una marca plana no da sombra
  float s = hay * sombra(vUV, al, lodBase) * mix(.54, .34, smoothstep(.1, 2.2, al));
  float c = hay * sombra(vUV, .10 + uCanto * .5, lodBase) * .42;             // contacto
  float som = 1. - (1. - s) * (1. - c);
  // canto iluminado y canto en sombra
  vec2 d = aLocal(CAE) * max(uCanto, .0) / (uCaja.zw * 2.);
  float luzCanto = clamp(t.a - alfa(vUV - d, lodBase), 0., 1.), sombraCanto = clamp(t.a - alfa(vUV + d, lodBase), 0., 1.);
  vec3 col = t.rgb * (1. + .20 * luzCanto - .26 * sombraCanto);
  // ningún papel está del todo plano
  col *= 1. + .045 * dot(vUV - .5, -aLocal(CAE)) + .018 * sin(vUV.x * 5. + uCaja.x) * sin(vUV.y * 4. + uCaja.y);
  // la esquina levantada recibe la luz de otra manera
  float e = .02; vec2 g = vec2(alza(vUV + vec2(e, 0.)) - alza(vUV - vec2(e, 0.)), alza(vUV + vec2(0., e)) - alza(vUV - vec2(0., e)));
  col *= 1. + clamp(dot(g, aLocal(CAE)) * .34, -.22, .16);
  if (uSoloSombra > .5) { t.a = 0.; col = vec3(0.); }
  vec4 r = vec4(col, t.a) + vec4(.012, .010, .008, 1.) * som * (1. - t.a);
  o = mix(r, vec4(vec3(dot(r.rgb, vec3(.3, .6, .1))) * .5 + vec3(.40, .385, .35) * r.a, r.a) * .55, uApaga) * uOpaco;
}`.replace(
  'float dentro(',
  'float textureQueryLodAprox(vec2 px){ vec2 a = dFdx(px), b = dFdy(px); return max(0., .5 * log2(max(dot(a, a), dot(b, b)))); }\nfloat dentro(',
);

// ---------------------------------------------------------------- hilo
// Una hebra es un segmento de agujero a agujero (instancias) o una tira curva (malla). La luz es la misma.
const HILO_LUZ = `
uniform sampler2D uHilo;
vec4 hebra(float u, float v, float fila, vec2 tg, vec3 color, float semilla, float px, float hundido, out float alfa){
  // u: a lo largo, en grosores; v: a lo ancho, -.5..5; px: grosor en pantalla
  float cerca = smoothstep(4., 11., px);
  vec3 n = vec3(0., v * 1.7, 1.); float ao = 1. - .9 * v * v, tono = .5; float fw = 1. / max(px, .01);
  alfa = clamp((.47 - abs(v)) / fw + .5, 0., 1.);
  n.y += .35 * sin((u * .55 - v * .8) * 6.283) * smoothstep(1.5, 5., px); 
  if (cerca > 0.) {
    vec2 uv = vec2(u * .0859375 + semilla * 7.13, (fila + clamp(v * .6875 + .5, .01, .99)) * .25);
    vec3 a = texture(uHilo, uv).rgb, b = texture(uHilo, uv + vec2(0., .5)).rgb;
    float borde = step(abs(v * .6875), .49);
    n = mix(n, vec3(a.rg * 2. - 1., 0.), cerca); n.z = mix(n.z, sqrt(max(.02, 1. - dot(n.xy, n.xy))), cerca);
    ao = mix(ao, a.b, cerca); tono = mix(tono, b.b, cerca); alfa = mix(alfa, b.r * borde, cerca);
  }
  n = normalize(n);
  vec2 bn = vec2(-tg.y, tg.x);
  vec3 N = normalize(vec3(tg * n.x + bn * n.y, n.z));
  float dif = max(dot(N, LUZ), 0.);
  vec3 base = aLineal(color) * (1. + (tono - .5) * .55);
  vec3 h = normalize(LUZ + vec3(0., 0., 1.));
  // brillo de algodón: alargado en la dirección de la fibra
  vec3 T = normalize(vec3(tg + bn * (fila > .5 ? .55 : .3), 0.)); float th = dot(T, h);
  float brillo = pow(max(1. - th * th, 0.), 9.) * pow(max(dot(N, h), 0.), 7.) * (fila > .5 ? .055 : .13);
  float oc = ao * ao;
  float h2 = mix(.16, 1., hundido);
  vec3 c = base * (.30 * ao + 1.18 * dif * mix(oc, 1., .25)) * h2;
  c += (mix(base, vec3(1.), .5)) * brillo * oc * h2;
  // dentro del algodón la luz rebota y satura las sombras
  c += base * base * .10 * (1. - dif);
  return vec4(aPantalla(c), 1.);
}`;
export const hiloV = `${CAMARA}
in vec2 aEsq;
in vec4 iAB;      // de dónde a dónde
in vec4 iForma;   // grosor, semilla, comba, altura
in vec4 iColor;   // rgb + fila (0 algodón, 1 lana, >=.6 agujero)
in vec4 iFin;     // se hunde en a, se hunde en b, tramo visible desde, hasta
uniform float uZoom; uniform vec3 uMueve; // desplazamiento al arrastrar + lo que se levanta
out vec2 vP; flat out vec4 vForma, vColor, vFin; flat out vec2 vT; flat out float vL;
void main(){
  vec2 d = iAB.zw - iAB.xy; float L = max(length(d), .0001); vec2 t = d / L, b = vec2(-t.y, t.x);
  float w = iForma.x; float m = w * .75 + iForma.w * 1.6 + abs(iForma.z) + 1.5 / uZoom;
  vec2 q = vec2(mix(-m, L + m, aEsq.x * .5 + .5), aEsq.y * m);
  if (iFin.w <= iFin.z) q = vec2(0.);
  vP = q; vForma = iForma; vColor = iColor; vFin = iFin; vT = t; vL = L;
  gl_Position = proyecta(iAB.xy + t * q.x + b * q.y + uMueve.xy);
}`;
export const hiloF = `${LUZ}${HILO_LUZ}
in vec2 vP; flat in vec4 vForma, vColor, vFin; flat in vec2 vT; flat in float vL; out vec4 o;
uniform float uZoom, uApaga, uOpaco; uniform vec3 uMueve;
float perfil(float x, float w){
  float a = clamp((x / w + .16) / .78, 0., 1.), b = clamp(((vL - x) / w + .16) / .78, 0., 1.);
  return w * mix(1., .30 + .70 * sqrt(1. - (1. - a) * (1. - a)), vFin.x) * mix(1., .30 + .70 * sqrt(1. - (1. - b) * (1. - b)), vFin.y);
}
void main(){
  float w = vForma.x;
  if (vColor.a > .6) {                                    // agujero: en papel (.75) o en tela (1.)
    float r = length(vP) / w; float fw = 1. / (uZoom * w);
    float hoyo = 1. - smoothstep(.62 - fw, 1. + fw, r);
    float labio = (1. - smoothstep(.9, 1.7, r)) * clamp(dot(normalize(vP + 1e-4), CAE) , 0., 1.);
    float a = hoyo * (vColor.a > .9 ? .62 : .86);
    o = (vec4(vColor.rgb * a, a) + vec4(1.) * labio * .38 * (1. - a) * step(vColor.a, .9)) * uOpaco * (1. - uApaga * .5); return;
  }
  float x = vP.x, lt = x / vL;
  float ini = vL * vFin.z, fin = vL * vFin.w;
  float ss = vForma.y * 40.; float larga = smoothstep(2., 7., vL / w);
  float comba = vForma.z * 4. * lt * (1. - lt) + w * larga * (.055 * sin(x * .9 / w * .35 + ss) + .035 * sin(x / w * .83 + ss * 1.7)) * smoothstep(0., 2., min(x, vL - x) / w);
  float ww = perfil(x, w) * (1. + larga * (.055 * sin(x / w * .61 + ss * 2.3) + .045 * sin(x / w * 1.37 + ss))); float v = (vP.y - comba) / ww;
  float tope = .13 * w; float fwx = 1. / uZoom;
  float dentroX = clamp((x - ini + tope) / fwx + .5, 0., 1.) * clamp((fin - x + tope) / fwx + .5, 0., 1.);
  float hund = mix(1., smoothstep(-.10, .62, x / w), vFin.x) * mix(1., smoothstep(-.10, .62, (vL - x) / w), vFin.y);
  float al; vec4 c = hebra(x / w + larga * .35 * sin(x / w * .23 + ss), v, step(.3, vColor.a), vT, vColor.rgb, vForma.y, ww * uZoom, hund, al);
  al *= dentroX;
  // sombra sobre lo que haya debajo
  float som = 0.;
  if (uZoom * w > 1.2) {
    float alto = vForma.w * smoothstep(-.05, .5, min(x, vL - x) / max(w, .001)) ;
    vec2 q = vP - vec2(dot(CAE, vT), dot(CAE, vec2(-vT.y, vT.x))) * (alto + .02);
    float d = abs(q.y - comba) / w; float bl = .30 + alto * .9;
    som = (1. - smoothstep(.5 - bl * .4, .5 + bl, d)) * smoothstep(-.18, .25, (q.x - ini) / w) * smoothstep(-.18, .25, (fin - q.x) / w) * mix(.56, .30, smoothstep(.2, 1.5, alto));
  }
  o = vec4(c.rgb * al, al) + vec4(.015, .008, .005, 1.) * som * (1. - al);
  o = mix(o, vec4(vec3(dot(o.rgb, vec3(.3, .6, .1))) * .4 + vec3(.45, .43, .39) * o.a, o.a) * .5, uApaga) * uOpaco;
}`;

// Hebra curva: tira de triángulos con longitud de arco.
export const curvaV = `${CAMARA}
in vec2 aPos; in vec2 aTg; in vec4 aUV; in vec4 aColor; // aUV: arco, lado (-1..1), grosor, altura
uniform float uSombra; uniform vec3 uMueve; uniform float uZoom;
out vec4 vUV; out vec2 vT; flat out vec4 vColor;
void main(){
  vec2 b = vec2(-aTg.y, aTg.x); float ancho = aUV.z * .72 + 1. / uZoom; 
  vec2 p = aPos + uMueve.xy;
  if (uSombra > .5) { ancho = aUV.z * .5 + .10 + aUV.w * .8; p += vec2(.61, .79) * (aUV.w + .05); }
  vUV = vec4(aUV.x, aUV.y * ancho / aUV.z, aUV.z, aUV.w); vT = aTg; vColor = aColor;
  gl_Position = proyecta(p + b * aUV.y * ancho);
}`;
export const curvaF = `${LUZ}${HILO_LUZ}
in vec4 vUV; in vec2 vT; flat in vec4 vColor; out vec4 o; uniform float uSombra, uZoom, uApaga, uOpaco;
void main(){
  if (uSombra > .5) { float m = .5 + (.10 + vUV.w * .8) / vUV.z; float s = 1. - smoothstep(.22, m, abs(vUV.y)); o = vec4(.015, .008, .005, 1.) * s * mix(.52, .28, smoothstep(.2, 1.5, vUV.w)) * uOpaco * (1. - uApaga * .7); return; }
  float al; vec4 c = hebra(vUV.x / vUV.z, vUV.y, step(.3, vColor.a), normalize(vT), vColor.rgb, .37, vUV.z * uZoom, 1., al);
  o = vec4(c.rgb * al, al);
  o = mix(o, vec4(vec3(dot(o.rgb, vec3(.3, .6, .1))) * .4 + vec3(.45, .43, .39) * o.a, o.a) * .5, uApaga) * uOpaco;
}`;
