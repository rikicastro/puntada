"""Pone muchas imágenes en una hoja con su nombre, para mirarlas de una vez. Uso: hoja.py salida.png lado columnas img..."""
import sys, os
from PIL import Image, ImageDraw
sal, lado, col = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
fil = (len(fs) + col - 1) // col; h = Image.new('RGB', (col * lado, fil * (lado + 16)), (40, 40, 40)); d = ImageDraw.Draw(h)
for i, f in enumerate(fs):
    try: m = Image.open(f).convert('RGBA')
    except Exception: continue
    m.thumbnail((lado, lado)); f0 = Image.new('RGBA', m.size, (200, 195, 185, 255)); f0.alpha_composite(m)
    x, y = (i % col) * lado, (i // col) * (lado + 16); h.paste(f0.convert('RGB'), (x, y + 14)); d.text((x + 3, y + 1), os.path.basename(f)[:34], fill=(255, 255, 255))
h.save(sal)
