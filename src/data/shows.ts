// Datos provisionales de desfiles. Cuando haya CMS (Sanity u otro), esto se sustituye
// por una consulta y el componente de la home no cambia.
export interface Show {
  slug: string;
  title: string;
  season: string;
  image?: string; // ruta en /public o URL; sin imagen se muestra el placeholder
}

export const shows: Show[] = [
  { slug: 'instinto-01', title: 'Instinto', season: 'Clec Fashion Festival 2026', image: '/img/desfiles/1d4f310c-0d1a-43d3-9841-a7cbe10c84a0.jpg' },
  { slug: 'instinto-02', title: 'Instinto', season: 'Clec Fashion Festival 2026', image: '/img/desfiles/24e21cff-a348-4248-97bf-2c1b35374906.jpg' },
  { slug: 'instinto-03', title: 'Instinto', season: 'Clec Fashion Festival 2026', image: '/img/desfiles/IMG_0455.jpg' },
  { slug: 'desfile-04', title: 'Título del desfile', season: 'Temporada' },
  { slug: 'desfile-05', title: 'Título del desfile', season: 'Temporada' },
];
