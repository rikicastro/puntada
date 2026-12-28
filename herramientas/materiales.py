"""Prepara los escaneos CC0: les pone la luz del tablero (arriba a la izquierda) y los guarda en public/tex."""
import numpy as np, os
from PIL import Image
os.makedirs('public/tex', exist_ok=True)
L = np.array([-.458, .598, .658])  # normales GL: y hacia arriba
A = lambda i, k: f'../fuentes/acg/{i}/{i}_1K-JPG_{k}.jpg'
P = lambda i, k: f'../fuentes/ph/{i}/{k}.jpg'
lista = {
  'vaquero': (P('denim_fabric_03', 'Diffuse'), P('denim_fabric_03', 'nor_gl'), 1.6, 1.25), 'lino': (P('rough_linen', 'Diffuse'), P('rough_linen', 'nor_gl'), 1.4, 1.1),
  'arpillera': (P('hessian_230', 'Diffuse'), P('hessian_230', 'nor_gl'), 1.2, 1.25), 'vichy': (P('gingham_check', 'Diffuse'), P('gingham_check', 'nor_gl'), 1.4, 1.2),
  'tweed': (P('wool_boucle', 'Diffuse'), P('wool_boucle', 'nor_gl'), 1.3, 1.3), 'fieltro': (A('Fabric034', 'Color'), A('Fabric034', 'NormalGL'), 1.2, 1.2),
  'mantel': (A('Fabric055', 'Color'), A('Fabric055', 'NormalGL'), 1.2, 1.), 'rayas': (A('Fabric071', 'Color'), A('Fabric071', 'NormalGL'), 1.2, 1.),
  'escoces': (A('Fabric080', 'Color'), A('Fabric080', 'NormalGL'), 1.2, 1.), 'cuadricula': (A('Fabric087', 'Color'), A('Fabric087', 'NormalGL'), 1., 1.),
  'ventana': (A('Fabric067', 'Color'), A('Fabric067', 'NormalGL'), 1., 1.), 'punto': (A('Fabric068', 'Color'), A('Fabric068', 'NormalGL'), 1.2, 1.),
  'papel': (A('Paper001', 'Color'), A('Paper001', 'NormalGL'), .35, 1.02), 'arrugado': (A('Paper003', 'Color'), A('Paper003', 'NormalGL'), 1.0, .86),
  'kraft': (A('Paper006', 'Color'), A('Paper006', 'NormalGL'), 1.2, 1.), 'carton': (A('Cardboard002', 'Color'), A('Cardboard002', 'NormalGL'), 1., 1.),
  'madera': (A('Wood067', 'Color'), A('Wood067', 'NormalGL'), 1., 1.),
}
for k, (c, n, fuerza, expo) in lista.items():
    lado = 1024 if k in ('madera', 'arrugado', 'vaquero', 'lino') else 768
    c = np.asarray(Image.open(c).convert('RGB')) / 255.; n = np.asarray(Image.open(n).convert('RGB').resize(c.shape[1::-1])) / 127.5 - 1
    n = n * (fuerza, fuerza, 1); n /= np.linalg.norm(n, axis=2, keepdims=True); luz = np.clip(n @ L, 0, None) / L[2]
    c = np.minimum(c, .93) if k == 'arrugado' else c
    o = (np.clip((c ** 2.2) * (.35 + .65 * luz)[..., None] * expo, 0, 1)) ** (1 / 2.2)
    if k in ('arrugado', 'papel'): o = np.clip(o / o.mean((0, 1)) * ((.955, .95, .935) if k == 'arrugado' else (.965, .955, .93)), 0, 1)   # capas que se multiplican: casi blancas
    if k in ('mantel', 'escoces'): g = o.mean(2, keepdims=True); o = np.clip(g + (o - g) * .70, 0, 1) * (.90, .84, .80)     # tintes de algodón lavado
    m = Image.fromarray((o * 255).astype('uint8')).resize((lado, lado), Image.LANCZOS); m.save(f'public/tex/{k}.webp', quality=80, method=6)
m = np.asarray(Image.open(P('rough_linen', 'Diffuse')).convert('L').resize((512, 512))) / 255.
f = np.asarray(Image.open(A('Fabric034', 'Color')).convert('L').resize((512, 512))) / 255.
norm = lambda a: np.clip(.5 + (a - a.mean()) / a.std() * .16, 0, 1)
Image.fromarray((np.stack([norm(m), norm(f), norm(m * .5 + f * .5)], -1) * 255).astype('uint8')).save('public/tex/mancha.webp', quality=88)
print({f: os.path.getsize('public/tex/' + f) // 1024 for f in sorted(os.listdir('public/tex'))})
