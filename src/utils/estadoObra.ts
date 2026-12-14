/** Colores de etiqueta de estado de obra (Gestión de Obras). */
export type EstadoObraColores = { bg: string; text: string };

const COLORES_ESTADO_OBRA: Record<string, EstadoObraColores> = {
  INAUGURADA: { bg: '#3D5A94', text: '#FFFFFF' },
  TERMINADA: { bg: '#5B7BB3', text: '#FFFFFF' },
  DETENIDA: { bg: '#EE2A24', text: '#FFFFFF' },
  'NO INICIADA': { bg: '#8A9BB8', text: '#FFFFFF' },
  ACTIVA: { bg: '#203C73', text: '#FFFFFF' },
  PRELIMINARES: { bg: '#7A93C4', text: '#FFFFFF' },
  'INTERVENIDA MANTENIMIENTO': { bg: '#1A335F', text: '#FFFFFF' },
  'NO ESPECIFICADO': { bg: '#94A3B8', text: '#FFFFFF' },
};

export function getEstadoObraColores(estado: string): EstadoObraColores {
  const key = (estado || '').trim().toUpperCase();
  return COLORES_ESTADO_OBRA[key] ?? { bg: '#757575', text: '#FFFFFF' };
}

export const CLASE_ETIQUETA_ESTADO_OBRA =
  'px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap flex-shrink-0';
