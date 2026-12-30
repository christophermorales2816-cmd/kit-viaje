/**
 * La página de cada tema de los imperdibles (spec, 19.6). El título y la línea
 * de cada tema son los de su tarjeta (./portada.ts), y por qué está cada lugar
 * es contenido (src/content/imperdibles.ts).
 */
const imperdibles = {
  tituloParaBuscadores: (tema: string, cantidad: number) =>
    `${tema}: ${cantidad} lugares del mundo`,
  descripcion: (cantidad: number, resumen: string) =>
    `${resumen} ${cantidad} lugares del mundo para no perderse, cada uno con su guía, su clima y su presupuesto.`,
  /** El nombre de las migas de pan para el lector de pantalla. */
  rutaDeNavegacion: "Ruta de navegación",
  imperdibles: "Imperdibles",
  seleccion: (elegidos: number, total: number) =>
    `Una selección nuestra: ${elegidos} de los ${total} lugares que tienen las guías.`,
  /** Antes del país, en el enlace de cada lugar. */
  verLaGuia: (pais: string) => `Ver la guía de ${pais}`,
  antesDeReservar:
    "Antes de reservar, revisa la recomendación de viaje de tu propio país para ese destino: puede cambiar de un día para otro.",
  otrosTemas: "Más imperdibles",
};

export default imperdibles;
