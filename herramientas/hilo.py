"""Calcula la tira de hilo que usa el motor (public/tex/hilo.webp).

No es un dibujo ni ruido: cada fibra es un tubo que gira dentro de su cabo, y cada cabo gira dentro
de la hebra. Se rasterizan todas con z-buffer y se guardan normales, oclusión y transparencia, para
que la luz se calcule en el navegador según el ángulo real de cada puntada.

Imagen opaca de 2048 x 1024:
  mitad de arriba   R = normal a lo largo, G = normal a lo ancho, B = oclusión
  mitad de abajo    R = transparencia,     G = altura,            B = tono de la fibra
Cada mitad tiene dos filas de 256: 0 = algodón de bordar (mouliné), 1 = lana de tres cabos.
La tira se repite a lo largo. El hilo mide 176 px de grosor, centrado en la fila.
"""
import numpy as np
from PIL import Image
W, H, D = 2048, 256, 176.0
S = 2  # sobremuestreo
rng = np.random.default_rng(11)

def ruido(n, amp, armonicos=6):
    """n curvas suaves y periódicas a lo largo de la tira."""
    x = np.linspace(0, 2 * np.pi, W * S, endpoint=False); r = np.zeros((n, W * S))
    for k in range(1, armonicos + 1):
        r += rng.normal(0, 1, (n, 1)) / k * np.sin(k * x + rng.uniform(0, 6.28, (n, 1)))
    return r * amp

def hebra(cabos, R, rp, vueltas, vueltas_fibra, fibras, rf, pelo, aplasta):
    w, h = W * S, H * S; d = D * S
    zb = np.full((h, w), -9.0); N = np.zeros((h, w, 3)); N[..., 2] = 1; A = np.zeros((h, w)); T = np.full((h, w), .5)
    x = np.arange(w); cx = np.arange(w)
    def tubo(y, z, r, my, mz, tono, mezcla=.42, ez=1):
        dy = np.gradient(y); dz = np.gradient(z)
        hw = r * np.sqrt(1 + dy ** 2)
        for o in range(-int(np.ceil(hw.max())), int(np.ceil(hw.max())) + 1):
            yy = np.round(y).astype(int) + o; q = (yy - y) / hw
            ok = (np.abs(q) < 1) & (yy >= 0) & (yy < h)
            if not ok.any(): continue
            c = cx[ok]; yk = yy[ok]; qq = q[ok]; nz = np.sqrt(1 - qq ** 2); rr_ = r if np.isscalar(r) else r[ok]; zz = z[ok] + rr_ * nz * ez
            m = zz > zb[yk, c]
            if not m.any(): continue
            c, yk, qq, nz, zz = c[m], yk[m], qq[m], nz[m], zz[m]
            nn = np.stack([-(qq * dy[c] + nz * dz[c]) * .8, qq * (1 - mezcla) + my[c] * mezcla, nz * (1 - mezcla) + np.maximum(mz[c], .15) * mezcla], 1)
            nn /= np.linalg.norm(nn, axis=1, keepdims=True)
            zb[yk, c] = zz; N[yk, c] = nn; A[yk, c] = 1; T[yk, c] = tono
    centro = h / 2 + ruido(1, .012 * d)[0]
    for k in range(cabos):
        th = 2 * np.pi * (k / cabos + vueltas * x / w) + ruido(1, .16)[0]
        cy = np.cos(th) * R * d; cz = np.sin(th) * R * d * aplasta
        rr = rp * d * (1 + ruido(1, .05)[0])
        tcabo = rng.normal(0, .06)
        # alma del cabo: tapa los huecos entre fibras
        tubo(centro + cy, cz, rr * .9, np.cos(th) * .35, np.ones(w), .36 + tcabo, .25, aplasta * .9)
        for f in range(fibras):
            capa = 1 if f < fibras * .72 else rng.uniform(.8, .96)
            ph = 2 * np.pi * (f / (fibras * .72) + vueltas_fibra * x / w) + rng.uniform(0, 6.28) * (capa < 1) + ruido(1, .11)[0]
            y = centro + cy + rr * capa * np.cos(ph); z = cz + rr * capa * np.sin(ph) * aplasta
            # la forma grande: el cabo dentro de la hebra
            tubo(y, z, rf * d * rng.uniform(.6, 1.5), np.cos(ph) * .75 + np.cos(th) * .35, np.sin(ph), .5 + tcabo + rng.normal(0, .15))
    # pelillos que se escapan
    for _ in range(pelo):
        L = int(rng.uniform(.25, .9) * d); x0 = rng.integers(0, w); t = np.linspace(0, 1, L); lado = rng.choice([-1, 1])
        base = rng.uniform(.30, .47); sale = rng.uniform(.03, .13)
        y = h / 2 + lado * d * (base + sale * np.sin(np.pi * t ** rng.uniform(.6, 1.6))) + d * .015 * np.sin(t * rng.uniform(4, 12))
        cols = (x0 + np.arange(L)) % w
        for o in (-1, 0, 1):
            yy = np.clip(np.round(y).astype(int) + o, 0, h - 1); lib = zb[yy, cols] < .1 * d
            a = .62 if o == 0 else .3
            A[yy[lib], cols[lib]] = np.maximum(A[yy[lib], cols[lib]], a); T[yy[lib], cols[lib]] = .62; N[yy[lib], cols[lib]] = (0, lado * .3, .95)
    z = np.where(zb > -8, zb, -.45 * d) / d
    def borroso(a, r):
        k = np.exp(-np.linspace(-2.2, 2.2, 2 * r + 1) ** 2); k /= k.sum()
        b = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), 0, a)
        return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'wrap'), k, 'valid'), 1, b)
    ao = np.clip(1 - 5.2 * np.clip(borroso(z, 10 * S) - z, 0, 1), 0, 1) * np.clip(1 - 3.2 * np.clip(borroso(z, 3 * S) - z, 0, 1), 0, 1)
    ao *= np.clip(.52 + 1.25 * (z + .28), .35, 1)
    red = lambda a: a.reshape(H, S, W, S, *a.shape[2:]).mean((1, 3))
    A2 = red(A); p = np.maximum(A2, 1e-3)
    n = red(N * A[..., None]) / p[..., None]; n[A2 < .02] = (0, 0, 1)
    return n, np.where(A2 > .02, red(ao * A) / p, .7), A2, np.clip((red(z) + .5), 0, 1), np.where(A2 > .02, red(T * A) / p, .5)

filas = [hebra(6, .30, .185, 3, -13, 64, .0125, 150, .62), hebra(3, .245, .265, 6, -8, 100, .0125, 330, .9)]
arr, aba = [], []
for n, ao, a, z, t in filas:
    arr.append(np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, ao], -1)); aba.append(np.stack([a, z, np.clip(t, 0, 1)], -1))
im = Image.fromarray((np.clip(np.concatenate(arr + aba), 0, 1) * 255 + .5).astype('uint8'))
im.save('public/tex/hilo.webp', quality=93, method=6); im.save('../fuentes/hilo.png'); print(im.size)
