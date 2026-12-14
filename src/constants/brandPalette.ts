/** Paleta institucional SEPRI */
export const BRAND = {
  blue: '#203C73',
  blueHover: '#182F5C',
  blueMuted: '#3D5A94',
  blueLight: '#E8EDF5',
  blueSoft: '#C5D0E4',
  red: '#EE2A24',
  redHover: '#C8221E',
  white: '#FFFFFF',
} as const;

/** Colores de gráficos y mapas, derivados de la paleta institucional. */
export const COLORES_ESTADO_GRAFICO: Record<string, string> = {
  ACTIVA: '#E39B2B',
  INAUGURADA: '#203C73',
  TERMINADA: '#3D5A94',
  DETENIDA: '#EE2A24',
  PRELIMINARES: '#7A93C4',
  'INTERVENIDA MANTENIMIENTO': '#1A335F',
  'NO INICIADA': '#8A9BB8',
  'NO ESPECIFICADO': '#9AA3B2',
};

export function colorEstadoGrafico(estado: string): string {
  const key = (estado || '').trim().toUpperCase();
  return COLORES_ESTADO_GRAFICO[key] || '#757575';
}
