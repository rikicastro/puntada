// La caja de hilos. Colores con carácter que aguantan sobre tela cruda y sobre foto en blanco y negro.
export type Madeja = { id: string; nombre: string; hex: string };
const f = (l: string) =>
  l
    .trim()
    .split('\n')
    .map(x => {
      const [id, hex, ...n] = x.trim().split(' ');
      return { id, hex, nombre: n.join(' ') };
    });
export const HILOS: Madeja[] = f(`
rojo #c5121f Rojo costura
granate #7c0f22 Granate
coral #f2553d Coral
teja #b5451b Teja
naranja #f0780a Naranja butano
ocre #c98a12 Ocre
amarillo #f5c400 Amarillo taxi
limon #dfe02b Limón
hierba #5da32a Verde hierba
botella #0e5a3c Verde botella
menta #63c7a4 Menta
turquesa #0b9aa5 Turquesa
celeste #63b5e0 Celeste
azulon #0a5fc2 Azulón
marino #17294f Marino
violeta #5b2a9d Violeta
lila #a77bd6 Lila
fucsia #e0107a Fucsia
chicle #f57fae Chicle
vino #4d1230 Vino
cacao #5a3420 Cacao
arena #d8bd8f Arena
negro #1d1b1e Negro
crudo #f4ecdc Crudo`);
export const HILO = new Map(HILOS.map(h => [h.id, h]));
export const hex = (id: string) => HILO.get(id)?.hex ?? (id.startsWith('#') ? id : '#c5121f');

/** Mezclas ya hechas: principal y hasta tres más. */
export const MEZCLAS: { nombre: string; hilos: string[] }[] = [
  { nombre: 'Solo rojo', hilos: ['rojo'] },
  { nombre: 'Verbena', hilos: ['fucsia', 'amarillo', 'turquesa', 'violeta'] },
  { nombre: 'Rebozo', hilos: ['rojo', 'amarillo', 'botella', 'marino'] },
  { nombre: 'Mercado', hilos: ['naranja', 'fucsia', 'hierba', 'azulon'] },
  { nombre: 'Neón de bar', hilos: ['azulon', 'coral', 'limon', 'negro'] },
  { nombre: 'Papagayo', hilos: ['turquesa', 'naranja', 'violeta', 'limon'] },
  { nombre: 'Siesta', hilos: ['ocre', 'teja', 'celeste', 'cacao'] },
  { nombre: 'Buganvilla', hilos: ['violeta', 'chicle', 'hierba', 'amarillo'] },
  { nombre: 'Toldo', hilos: ['azulon', 'crudo', 'rojo', 'marino'] },
];
