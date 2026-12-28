"""Teje la tela Aida (public/tex/aida.webp): 12 x 12 celdas que se repiten, con un agujero exacto en cada vértice.

Cuatro hilos de urdimbre y cuatro de trama por celda, en tafetán. La luz queda ya puesta porque la tela no gira.
El color y las manchas suaves salen de un escaneo real (ambientCG Fabric062, CC0).
"""
import numpy as np
from PIL import Image
C, P = 12, 340; N = C * P
rng = np.random.default_rng(5)
u = (np.arange(N) + .5) / P
desv = np.array([.185, .395, .605, .815])
pos = (np.arange(C)[:, None] + desv).ravel() + rng.normal(0, .008, C * 4)
radio = .103 * (1 + rng.normal(0, .06, C * 4))
def onda(n, amp, ks):
    r = np.zeros((n, N)); x = u / C * 2 * np.pi
    for k in ks: r += rng.normal(0, 1, (n, 1)) * np.sin(k * x + rng.uniform(0, 6.28, (n, 1)))
    return r * amp / np.sqrt(len(ks))
def hilos(par):
    """altura y normales de los hilos que corren a lo largo del eje 1 (columnas), numerados en el eje 0"""
    z = np.full((N, N), -1.); nx = np.zeros((N, N)); ny = np.zeros((N, N)); tono = np.zeros((N, N))
    cen = pos[:, None] + onda(C * 4, .010, range(1, 30, 3)); rad = radio[:, None] * (1 + onda(C * 4, .07, range(5, 90, 7)))
    # altura: pasa por encima y por debajo de cada cruce
    cruces = np.concatenate([pos - C, pos, pos + C]); 
    for i in range(C * 4):
        signo = np.where((np.arange(C * 12) + i + par) % 2 == 0, 1., -1.)
        k = np.clip(np.searchsorted(cruces, u) - 1, 0, len(cruces) - 2); t = (u - cruces[k]) / (cruces[k + 1] - cruces[k]); t = .5 - .5 * np.cos(np.pi * t)
        zc = (signo[k] * (1 - t) + signo[k + 1] * t) * .052; dz = np.gradient(zc) * P
        tt = rng.normal(0, .035)
        for f in range(-1, 2):
            c = cen[i] + f * C; lo = max(0, int((c.min() - .16) * P)); hi = min(N, int((c.max() + .16) * P))
            if hi <= lo: continue
            o = (u[lo:hi, None] - c[None]) / rad[i][None]; d = np.clip(1 - o ** 2, 0, 1); den = np.abs(o) < 1
            # torsión: surcos diagonales de las fibras
            fase = (u[None] * 7.3 + np.arcsin(np.clip(o, -1, 1)) * 1.15 + i * .37) * 2 * np.pi
            s = np.sin(fase); s2 = np.sin(fase * 3.1 + i)
            zz = np.where(den, zc[None] + rad[i][None] * np.sqrt(d) * .8 + .0035 * s + .0025 * s2, -1.)
            b = z[lo:hi]; m = zz > b; b[m] = zz[m]
            across = np.where(den, o * .85 + .17 * np.cos(fase) + .13 * np.cos(fase * 3.1 + i) + .10 * np.cos(fase * 6.7), 0); along = np.broadcast_to(-dz[None] * .8, o.shape) + .13 * np.cos(fase) + .08 * np.cos(fase * 6.7)
            nx[lo:hi][m] = along[m]; ny[lo:hi][m] = across[m]; tono[lo:hi][m] = (tt + .035 * s)[m]
    return z, nx, ny, tono
z1, a1, b1, t1 = hilos(0); z2, a2, b2, t2 = hilos(1)
z2, a2, b2, t2 = z2.T, a2.T, b2.T, t2.T
arriba = z1 >= z2; z = np.where(arriba, z1, z2); nx = np.where(arriba, a1, b2); ny = np.where(arriba, b1, a2); tono = np.where(arriba, t1, t2)
fondo = z < -.5; z[fondo] = -.16
def borr(a, r):
    k = np.exp(-np.linspace(-2.2, 2.2, 2 * r + 1) ** 2); k /= k.sum()
    for e in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'wrap'), k, 'valid'), e, a)
    return a
ao = np.clip(1 - 4.6 * np.clip(borr(z, 28) - z, 0, 1), .0, 1) * np.clip(1 - 3 * np.clip(borr(z, 10) - z, 0, 1), 0, 1)
L = np.array([-.46, -.60, .66]); L /= np.linalg.norm(L)
nz = 1 / np.sqrt(1 + nx ** 2 + ny ** 2); dif = np.clip((nx * L[0] + ny * L[1] + L[2]) * nz, 0, 1.3)
luz = (.46 + .72 * dif) * (.42 + .58 * ao) * (1 + tono); luz[fondo] = .40
luz = luz / luz.mean()
esc = np.asarray(Image.open('../fuentes/acg/Fabric062/Fabric062_1K-JPG_Color.jpg').convert('RGB').resize((N, N))) / 255.
man = esc / esc.mean((0, 1)); man = 1 + (np.stack([borr(man[..., c], 80) for c in range(3)], -1) - 1) * 1.2
base = np.array([236, 223, 200]) / 255.
sombra = np.array([.86, .80, .70])  # lo oscuro tira a tostado, no a gris
k = np.clip(luz, 0, 1.35)[..., None]
rgb = base * np.where(k < 1, k * (sombra + (1 - sombra) * k), 1 + (k - 1) * .42) * man
im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype('uint8')); im = im.resize((2048, 2048), Image.LANCZOS)
im.save('public/tex/aida.webp', quality=84, method=6); im.crop((0, 0, 700, 700)).save('../fuentes/aida.png'); print(im.size, np.asarray(im).mean((0, 1)))
