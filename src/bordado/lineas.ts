// Dibujos de un trazo, cosidos en cruces. Recorridos propios, en celdas. Los trazos se separan con «/».
import { curva } from './trazo';
import { hecho, type Linea, type Simbolo } from './simbolos';
/** «|» recto, «!» sin espejo, «b:» cambia de hilo. `eje`: se repite en espejo. */
function l(id: string, nombre: string, temas: string, trazos: string, eje?: number): Simbolo {
  const o: Linea[] = [];
  for (let s of trazos.trim().split('/')) {
    s = s.trim();
    let hilo = 0;
    const m = s.match(/^([a-d]):/);
    if (m) {
      hilo = m[1].charCodeAt(0) - 97;
      s = s.slice(2).trim();
    }
    const recto = s.startsWith('|');
    if (recto) s = s.slice(1).trim();
    const solo = s.startsWith('!');
    if (solo) s = s.slice(1).trim();
    const p = curva(s.split(/\s+/).map(Number), recto),
      peso = hilo ? 0.85 : 1.15;
    o.push({ p, hilo, peso });
    if (eje !== undefined && !solo) o.push({ p: p.map(([x, y]) => [2 * eje - x, y]), hilo, peso });
  }
  return hecho(id, nombre, temas, o);
}
export const LINEAS: Simbolo[] = [
  l(
    'l-corazones',
    'Dos corazones',
    'corazon regalo',
    `14 24 4 14 2 7 5 2 10 2 14 7 18 2 23 2 26 7 24 14 14 24 / b:29 27 23 21 22 17 24 14 27 14 29 17 31 14 34 14 36 17 35 21 29 27`,
  ),
  l(
    'l-lazo',
    'Lazo',
    'regalo ropa',
    `15 9 9 3 3 1 1 6 2 12 7 13 15 10 / 15 10 11 17 6 23 3 28 / 6 23 9 24 / 13 11 12 18 9 24 8 29 / b:12 8 7 6 / b:12 10 7 10 / ! 13 8 17 8 17 12 13 12 13 8`,
    15,
  ),
  l(
    'l-tulipanes',
    'Ramo suelto',
    'flor planta casa',
    `8 0 4 4 4 10 8 13 12 10 12 4 8 0 / 4 2 8 7 12 2 / 24 4 20 8 20 14 24 17 28 14 28 8 24 4 / 20 6 24 11 28 6 / b:8 13 10 24 15 36 / b:24 17 21 28 15 36 14 42 / b:10 24 4 21 1 15 / b:21 28 27 26 31 20 / c:10 34 15 37 21 34`,
  ),
  l(
    'l-ojo',
    'Ojo',
    'arte libro tecno foto',
    `0 12 7 5 16 2 25 5 32 12 25 18 16 21 7 18 0 12 / b:16 5 11 8 10 12 11 16 16 18 21 16 22 12 21 8 16 5 / b:14 11 16 9 18 11 18 13 16 15 14 13 14 11 / | 4 5 1 1 / | 10 1 8 -3 / | 16 -1 16 -5 / | 22 1 24 -3 / | 28 5 31 1`,
  ),
  l(
    'l-gato',
    'Gato de espaldas',
    'casa regalo',
    `11 11 8 14 5 21 5 29 9 34 17 35 25 33 28 27 26 19 22 13 21 11 / 11 11 9 7 9 0 13 3 19 3 23 0 23 7 21 11 / 28 29 34 30 38 25 36 19 39 14 43 16 42 19 / b:13 15 16 21 16 29 / b:9 34 4 35`,
  ),
  l(
    'l-perfil',
    'Cara de un trazo',
    'arte libro ropa musica',
    `30 9 25 3 17 1 9 4 6 11 8 15 4 21 7 22 6 25 9 26 7 29 10 32 16 31 19 34 18 41 / 9 16 12 14 16 15 / 10 19 13 20 16 18 / 7 27 11 27 / 26 20 29 17 31 21 28 26 25 24 / 28 26 28 34 32 41 / b:30 9 36 14 36 22 32 27 36 32 41 31 / b:17 1 24 -3 32 0 35 7`,
  ),
  l(
    'l-mano',
    'Mano con flor',
    'flor regalo arte',
    `0 38 8 34 13 28 13 20 16 17 17 22 16 26 20 22 23 17 26 18 23 24 / 23 24 28 20 30 22 25 27 / 25 27 30 25 31 27 25 31 18 35 11 39 4 44 / b:17 22 19 12 22 5 / c:22 4 19 1 22 -2 25 1 22 4 28 2 29 6 25 7 22 4 21 9 17 8 17 4 22 4`,
  ),
  l(
    'l-auriculares',
    'Auriculares con cable',
    'musica tecno',
    `4 15 4 7 10 1 18 1 24 7 24 15 / b:4 14 1 15 0 20 2 24 6 24 6 14 4 14 / b:24 14 27 15 28 20 26 24 22 24 22 14 24 14 / 3 24 5 31 12 33 18 29 24 30 26 36 21 40 15 37 18 33 28 35 36 42`,
  ),
  l(
    'l-taza',
    'Taza con humo',
    'cocina cafe casa',
    `2 18 3 27 8 33 17 33 22 27 23 18 / 2 18 12 21 23 18 12 15 2 18 / 23 20 29 19 30 25 21 29 / b:9 12 6 8 10 5 7 0 / b:15 12 12 7 17 4 14 -2 / c:-1 34 5 37 20 37 27 34`,
  ),
];
