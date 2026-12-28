// Formato de los datos. Es lo que se guarda en el repo privado: ver FORMATO.md.
export type Estado = 'quiero' | 'comprado' | 'descosido';
export type Forma = 'nada' | 'cruz' | 'letras' | 'linea' | 'hebra' | 'relleno' | 'bloque';
export type Ancla = 'ai' | 'ad' | 'bi' | 'bd';
export type Tratamiento = 'bn' | 'bn-color' | 'color' | 'recorte';
export type Foto = { id: string; w: number; h: number };
export type Labor = {
  forma: Forma;
  variante: string;
  ancla: Ancla;
  semilla: number;
  motivo?: string;
  cenefa?: string;
  /** Palabras bordadas en cursiva: solo si la persona las elige. */
  texto?: string;
  simbolo?: string;
  /** Punto importante de la foto, de 0 a 1. */
  foco?: [number, number];
  /** Cruces con el color de la foto: esquina en celdas respecto al centro, paleta y una letra por celda. */
  bloque?: { x: number; y: number; colores: string[]; filas: string[] };
};
export type Material =
  | { tipo: 'retal'; tela: string; corte: 'deshilachado' | 'zigzag' | 'tijera'; tinte?: string }
  | { tipo: 'papel'; papel: 'milimetrado' | 'patron' | 'vegetal' | 'kraft' | 'recorte' | 'sobre' }
  | { tipo: 'etiqueta'; tono: 'kraft' | 'blanca' | 'roja' }
  | { tipo: 'ticket' }
  | { tipo: 'nota' }
  | { tipo: 'boton' | 'alfiler' | 'imperdible' | 'cinta'; cual: string };
export type Cosa = {
  id: string;
  nombre: string;
  foto?: Foto;
  recorte?: Foto;
  precio?: number;
  moneda: string;
  tienda: string;
  link: string;
  categoria: string;
  etiquetas: string[];
  nota: string;
  estado: Estado;
  creada: string;
  comprada?: string;
  descosida?: string;
  /** Centro en celdas enteras, ancho de la foto en celdas, giro en radianes, orden de capa. */
  lugar: { x: number; y: number; ancho: number; giro: number; z: number };
  hilos: string[];
  tratamiento: Tratamiento;
  labor: Labor;
  materiales: Material[];
  /** Campos que rellenó la IA y aún no se han revisado. */
  revisar?: string[];
  mod: string;
  borrada?: boolean;
  /** La otra versión cuando dos dispositivos tocaron lo mismo a la vez. */
  otra?: Omit<Cosa, 'otra'>;
  /** Viene de la tela de otro año. */
  de?: { anio: number; id: string };
};
/** Bordado grande que cruza y une varias cosas del tablero. */
export type Bordado = {
  id: string;
  forma: 'linea' | 'letras';
  simbolo?: string;
  texto?: string;
  x: number;
  y: number;
  escala: number;
  volteaX?: boolean;
  volteaY?: boolean;
  hilos: string[];
  une: string[];
  z: number;
  mod: string;
  borrado?: boolean;
  /** `mio`: lo puso la persona, no la app. `quitado`: lo descosió ella, así que no se repone. */
  mio?: boolean;
  quitado?: boolean;
};
export type MotivoPropio = { id: string; nombre: string; filas: string[]; temas: string[]; mod: string; borrado?: boolean };
export type Tela = { formato: 1; anio: number; cosas: Cosa[]; bordados: Bordado[] };
export type Muestrario = { formato: 1; motivos: MotivoPropio[] };

export const CATEGORIAS: {
  id: string;
  nombre: string;
  temas: string[];
  tela: string[];
  corte: 'deshilachado' | 'zigzag' | 'tijera';
  tinte?: string;
}[] = [
  { id: 'ropa', nombre: 'Ropa', temas: ['ropa'], tela: ['vaquero', 'tweed', 'rayas'], corte: 'deshilachado' },
  {
    id: 'casa',
    nombre: 'Casa',
    temas: ['casa', 'mueble', 'luz'],
    tela: ['lino', 'cuadricula', 'arpillera'],
    corte: 'deshilachado',
  },
  { id: 'cocina', nombre: 'Cocina', temas: ['cocina', 'fruta', 'cafe'], tela: ['mantel', 'vichy', 'ventana'], corte: 'zigzag' },
  { id: 'musica', nombre: 'Música', temas: ['musica'], tela: ['fieltro'], corte: 'tijera', tinte: '#7a2030' },
  {
    id: 'tecnologia',
    nombre: 'Tecnología',
    temas: ['tecno', 'foto', 'juego'],
    tela: ['fieltro', 'rayas'],
    corte: 'zigzag',
    tinte: '#3d5a80',
  },
  { id: 'libros', nombre: 'Libros y arte', temas: ['libro', 'arte'], tela: ['tweed', 'ventana'], corte: 'deshilachado' },
  { id: 'deporte', nombre: 'Deporte', temas: ['deporte'], tela: ['fieltro', 'escoces'], corte: 'zigzag', tinte: '#d9971c' },
  { id: 'viaje', nombre: 'Viajes', temas: ['viaje'], tela: ['rayas', 'escoces'], corte: 'deshilachado' },
  { id: 'plantas', nombre: 'Plantas', temas: ['planta', 'flor'], tela: ['arpillera', 'vichy'], corte: 'deshilachado' },
  {
    id: 'regalos',
    nombre: 'Regalos',
    temas: ['regalo', 'corazon'],
    tela: ['escoces', 'fieltro'],
    corte: 'zigzag',
    tinte: '#b3322c',
  },
  { id: 'otros', nombre: 'Otras cosas', temas: ['estrella', 'pajaro', 'flor'], tela: ['lino', 'punto'], corte: 'deshilachado' },
];
export const MONEDAS = ['EUR', 'USD', 'GBP', 'JPY'];
export const dinero = (n: number | undefined, m = 'EUR') =>
  n === undefined
    ? ''
    : new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: m,
        minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
        maximumFractionDigits: 2,
      })
        .format(n)
        .replace(/\u00a0/g, ' ');
export const fecha = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const nuevoId = () =>
  Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(4)), b => (b % 36).toString(36)).join('');
/** Alto de la foto en celdas para un ancho dado. */
export function altoDe(c: Pick<Cosa, 'foto' | 'recorte' | 'tratamiento'>, ancho: number) {
  const f = c.tratamiento === 'recorte' && c.recorte ? c.recorte : c.foto;
  return f ? Math.max(8, Math.round((ancho * f.h) / f.w)) : Math.round(ancho * 0.66);
}
