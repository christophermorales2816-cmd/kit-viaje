import type { Tema } from "@/lib/avisos/tipos";

/**
 * Los avisos del panel de noticias (spec, 28.2). Las fuentes publican en
 * inglés, y el título no se traduce: se arma con los datos del aviso y estos
 * textos (src/lib/avisos/titulo.ts). Así sale exacto en cada idioma. Lo que sí
 * se traduce es el resumen de los del Reino Unido (28.9), que no está acá: lo
 * trae cada aviso.
 */
const avisos = {
  titulos: {
    /** Según qué hizo el Reino Unido (src/lib/avisos/cambios.ts). */
    fcdo: {
      // Para más o para menos: la línea del FCDO no siempre deja saber cuál.
      consejo: (pais: string) =>
        `Reino Unido cambió dónde desaconseja viajar en ${pais}`,
      nueva: (pais: string) =>
        `Reino Unido agregó información a su recomendación de viaje para ${pais}`,
      retira: (pais: string) =>
        `Reino Unido retiró información de su recomendación de viaje para ${pais}`,
      actualiza: (pais: string) =>
        `Reino Unido actualizó su recomendación de viaje para ${pais}`,
    },
    conTemas: (titulo: string, temas: string) => `${titulo}: ${temas}`,
    /** Los del Reino Unido con resumen: qué hizo lo dice el resumen. */
    conResumen: {
      consejo: (pais: string) => `${pais}: cambia dónde se desaconseja viajar`,
      sinTemas: (pais: string) =>
        `${pais}: cambios en la recomendación de viaje`,
    },
    eeuu: (pais: string, nivel: number, queDice: string) =>
      `Estados Unidos actualizó su recomendación de viaje para ${pais}: nivel ${nivel}, ${queDice}`,
    gdacs: (alerta: string, evento: string, pais: string) =>
      `Alerta ${alerta}: ${evento} en ${pais}`,
  },

  /**
   * Sobre qué es un cambio del Reino Unido. En general y en plural: el dato
   * dice que el cambio nombra terremotos, no que hubo uno.
   */
  temas: {
    terremoto: "terremotos",
    tsunami: "tsunamis",
    volcan: "volcanes",
    ciclon: "ciclones tropicales",
    inundaciones: "inundaciones",
    incendios: "incendios forestales",
    clima: "clima extremo",
    huelga: "huelgas",
    protestas: "protestas",
    elecciones: "elecciones",
    emergencia: "estado de emergencia",
    "toque-de-queda": "toque de queda",
    terrorismo: "terrorismo",
    explosion: "explosiones",
    conflicto: "conflicto armado",
    tensiones: "tensiones regionales",
    delitos: "delitos",
    enfermedades: "enfermedades",
    metanol: "intoxicación con metanol",
    drogas: "drogas",
    vapeadores: "vapeadores",
    medicamentos: "medicamentos",
    vuelos: "vuelos",
    fronteras: "fronteras",
    combustible: "combustible",
    electricidad: "electricidad",
    agua: "agua",

    // Las páginas de la recomendación.
    advertencias: "advertencias",
    // Esa página es para quien viaja con pasaporte británico, y lo dice.
    entrada: "entrada con pasaporte británico",
    seguridad: "seguridad",
    zonas: "riesgos por zona",
    salud: "salud",
    ayuda: "contactos de ayuda",
  } satisfies Record<Tema, string>,

  /** Lo que dice cada nivel de Estados Unidos, en sus palabras. */
  niveles: {
    1: "precauciones normales",
    2: "más precaución",
    3: "reconsiderar el viaje",
    4: "no viajar",
  },

  alertas: {
    naranja: "naranja",
    roja: "roja",
  },

  eventos: {
    EQ: "terremoto",
    TC: "ciclón tropical",
    FL: "inundación",
    VO: "erupción volcánica",
    WF: "incendio forestal",
    DR: "sequía",
    TS: "tsunami",
  },

  /** El nombre de cada fuente, al lado de la fecha. */
  fuentes: {
    fcdo: "Cancillería del Reino Unido (FCDO)",
    eeuu: "Departamento de Estado de EE. UU.",
    gdacs: "GDACS (ONU y Comisión Europea)",
  },
};

export default avisos;
