// Colecciones de DELTELL.
//
// Cómo añadir o editar una colección cuando la clienta pase el material:
//  1. Copia las fotos a /public/img/colecciones/<slug>/
//  2. Rellena `fabric` (foto detalle de tela, es el "lomo") y `blocks` (el relato).
//  3. Nada más: la lista y la página de cada colección se generan solas.
//
// Mientras no haya fotos, se muestran placeholders con el color `tone`.

export type Offset = 'none' | 'sm' | 'md' | 'lg';

export type Block =
  | {
      type: 'text';
      /** Columnas de la rejilla de 12 (escritorio), p. ej. "2 / 7". En móvil ocupa todo. */
      col: string;
      heading?: string;
      paragraphs: string[];
      /** Empuja el bloque hacia abajo para romper la línea (editorial). */
      offset?: Offset;
    }
  | {
      type: 'image';
      col: string;
      src?: string;
      alt?: string;
      /** Proporción: '3/4' vertical, '4/5', '1/1', '3/2' o '16/9' apaisada. */
      ratio?: '3/4' | '4/5' | '1/1' | '3/2' | '16/9';
      caption?: string;
      offset?: Offset;
    }
  | {
      type: 'quote';
      col: string;
      text: string;
      offset?: Offset;
    };

/** Portada de la colección: siempre ocupa toda la pantalla. Dos formatos: */
export type Hero =
  | {
      /** Vídeo en bucle a pantalla completa. */
      type: 'video';
      src: string;
      /** Versión vertical para móvil (opcional; si no, se usa `src`). */
      srcMobile?: string;
      poster?: string;
    }
  | {
      /** Transición con scroll: al bajar, cada foto "sube" y cubre a la anterior. */
      type: 'scroll';
      /** Fotos en orden. Sin `src` se pinta un placeholder con el color `tone`. */
      slides: { src?: string; alt?: string; tone?: string }[];
    };

export interface Collection {
  slug: string;
  name: string;
  season: string;
  hero: Hero;
  /** Foto detalle de las telas (lomo en el listado). Sin foto → textura placeholder. */
  fabric?: string;
  /** Color del placeholder del lomo. */
  tone: string;
  /** Frase corta bajo el título de la colección. */
  lead: string;
  blocks: Block[];
}

// Relato de ejemplo con la maquetación típica de revista: textos y fotos alternados
// libremente. La clienta lo sustituirá por el suyo.
const sampleBlocks = (): Block[] => [
  { type: 'image', col: '1 / 8', ratio: '3/2', caption: 'Pie de foto' },
  {
    type: 'text',
    col: '9 / 13',
    offset: 'lg',
    heading: 'El punto de partida',
    paragraphs: [
      'Aquí irá el texto con el que se presenta la colección: de dónde nace, qué la inspira y qué quiere contar.',
    ],
  },
  { type: 'image', col: '2 / 6', ratio: '3/4', offset: 'md' },
  { type: 'image', col: '7 / 12', ratio: '4/5', offset: 'lg' },
  {
    type: 'text',
    col: '3 / 8',
    heading: 'Los materiales',
    paragraphs: [
      'Un párrafo sobre las telas y los procesos. Las fotos de detalle de esta colección acompañarán este texto.',
      'Los textos y las fotos se pueden colocar y alternar libremente por la página.',
    ],
  },
  { type: 'quote', col: '2 / 12', text: 'Una frase que resuma la colección.' },
  { type: 'image', col: '1 / 13', ratio: '16/9' },
  { type: 'image', col: '8 / 13', ratio: '3/4', offset: 'sm' },
  {
    type: 'text',
    col: '2 / 7',
    offset: 'md',
    paragraphs: ['Cierre del relato: créditos, equipo, localización o lo que la clienta quiera añadir.'],
  },
];

// Hero de ejemplo con transición de scroll (3 fotos placeholder).
const sampleScrollHero = (tone: string): Hero => ({
  type: 'scroll',
  slides: [{ tone }, { tone: '#1c1c1c' }, { tone: '#b8456f' }],
});

const SEASON = 'Instinto — Spring/Summer 2027';

// Colección 01 · DERMIS (fotos en /public/img/dermis)
const dermis: Collection = {
  slug: 'coleccion-01',
  name: 'Colección 01',
  season: SEASON,
  hero: {
    type: 'scroll',
    slides: [
      { src: '/img/dermis/FOTO-40.jpg', alt: 'Detalle de top de tejido crudo con textura' },
      { src: '/img/dermis/FOTO-23.jpg', alt: 'Tres modelos con prendas verde militar y acolchadas' },
      { src: '/img/dermis/FOTO-30.jpg', alt: 'Modelo con top blanco recortado y falda de flecos verde' },
    ],
  },
  fabric: '/img/dermis/FOTO-40.jpg',
  tone: '#5a1a2c',
  lead: 'DERMIS · La textura como segunda piel.',
  blocks: [
    { type: 'image', col: '2 / 8', ratio: '4/5', src: '/img/dermis/FOTO-23.jpg', alt: 'Tres modelos en el Retiro al atardecer' },
    {
      type: 'text',
      col: '9 / 13',
      offset: 'lg',
      heading: 'DERMIS',
      paragraphs: [
        'DERMIS explora la textura como una forma de expresión, tomando inspiración de la naturaleza, la piel, las formaciones minerales y las superficies que nos rodean. La colección juega con lo orgánico y lo artificial, lo crudo y lo refinado, a través de relieves, volúmenes y contrastes que convierten cada prenda en una experiencia visual y sensorial.',
      ],
    },
    { type: 'image', col: '3 / 6', ratio: '3/4', src: '/img/dermis/FOTO-26.jpg', alt: 'Modelo con vestido de efecto charol junto a una columna', offset: 'md' },
    { type: 'image', col: '7 / 12', ratio: '4/5', src: '/img/dermis/FOTO-10.jpg', alt: 'Dos modelos con vestidos cortos de charol y cuero', offset: 'lg' },
    {
      type: 'text',
      col: '3 / 8',
      heading: 'Los materiales',
      paragraphs: [
        'DERMIS combina tejidos de texturas contrastadas, como acolchados, arpillera, tul y materiales elásticos, junto a detalles ornamentales de plumas, pedrería y fornituras.',
      ],
    },
    { type: 'quote', col: '2 / 12', text: 'La textura como segunda piel.' },
    { type: 'image', col: '3 / 11', ratio: '4/5', src: '/img/dermis/FOTO-39.jpg', alt: 'Modelo con conjunto de tejido desgastado y botas altas' },
    { type: 'image', col: '2 / 6', ratio: '3/4', src: '/img/dermis/FOTO-33.jpg', alt: 'Modelo con falda larga de cuero marrón en una balaustrada', offset: 'md' },
    { type: 'image', col: '7 / 13', ratio: '4/5', src: '/img/dermis/FOTO-36.jpg', alt: 'Dos modelos con prendas de cuero marrón', offset: 'lg' },
    { type: 'image', col: '8 / 13', ratio: '3/4', src: '/img/dermis/FOTO-17.jpg', alt: 'Dos modelos junto a una puerta de forja', offset: 'sm' },
  ],
};

// Colección 02 · VIXEN (fotos en /public/img/vixen)
const vixen: Collection = {
  slug: 'coleccion-02',
  name: 'Colección 02',
  season: SEASON,
  hero: { type: 'video', src: '/video/colecciones/coleccion-02.mp4', poster: '/video/colecciones/coleccion-02.jpg' },
  fabric: '/img/vixen/124.jpg',
  tone: '#1c1c1c',
  lead: 'VIXEN · El glamour más salvaje.',
  blocks: [
    { type: 'image', col: '1 / 8', ratio: '3/4', src: '/img/vixen/184.jpg', alt: 'Modelo con abrigo de cuero negro y botas', },
    {
      type: 'text',
      col: '9 / 13',
      offset: 'lg',
      heading: 'VIXEN',
      paragraphs: ['“Instinto” — Clec Fashion Festival 2026.'],
    },
    { type: 'image', col: '2 / 6', ratio: '3/4', src: '/img/vixen/202.jpg', alt: 'Modelo de pie en un ascensor con abrigo de cuero', offset: 'md' },
    { type: 'image', col: '7 / 12', ratio: '3/4', src: '/img/vixen/124.jpg', alt: 'Modelo apoyada en la puerta de un ascensor', offset: 'lg' },
    {
      type: 'text',
      col: '3 / 8',
      heading: 'Los materiales',
      paragraphs: [
        'VIXEN combina tejidos negros y granates de diferentes texturas, desde acabados de efecto cocodrilo y relieves escamados hasta superficies suaves y pelo sintético de inspiración zorro.',
      ],
    },
    { type: 'quote', col: '2 / 12', text: 'El glamour más salvaje.' },
    { type: 'image', col: '1 / 13', ratio: '3/2', src: '/img/vixen/233.jpg', alt: 'Dos modelos junto a un coche blanco' },
    { type: 'image', col: '2 / 6', ratio: '3/2', src: '/img/vixen/149.jpg', alt: 'Detalle de botas de tacón y falda de cuero', offset: 'sm' },
    { type: 'image', col: '7 / 11', ratio: '3/4', src: '/img/vixen/ilustracion1.jpg', alt: 'Ilustración del diseño: chaleco granate y falda negra', offset: 'md' },
  ],
};

export const collections: Collection[] = [
  dermis,
  vixen,
  // Prototipo: pendientes de recibir material (fotos, vídeo y textos)
  { slug: 'coleccion-03', name: 'Colección 03', season: 'Temporada', hero: sampleScrollHero('#7d8388'), tone: '#7d8388', lead: 'Frase corta de la colección.', blocks: sampleBlocks() },
  { slug: 'coleccion-04', name: 'Colección 04', season: 'Temporada', hero: { type: 'video', src: '/video/colecciones/coleccion-04.mp4' }, tone: '#b8456f', lead: 'Frase corta de la colección.', blocks: sampleBlocks() },
  { slug: 'coleccion-05', name: 'Colección 05', season: 'Temporada', hero: sampleScrollHero('#b9a791'), tone: '#b9a791', lead: 'Frase corta de la colección.', blocks: sampleBlocks() },
];
