/**
 * Los avisos del panel de noticias (spec, 28.2). Las fuentes publican en
 * inglés, y el título no se traduce: se arma con los datos del aviso y estos
 * textos (src/lib/avisos/titulo.ts). Así sale exacto en cada idioma, sin
 * traductor.
 */
const avisos = {
  titulos: {
    fcdo: (pais: string) =>
      `Reino Unido actualizó su recomendación de viaje para ${pais}`,
    eeuu: (pais: string, nivel: number, queDice: string) =>
      `Estados Unidos actualizó su recomendación de viaje para ${pais}: nivel ${nivel}, ${queDice}`,
    gdacs: (alerta: string, evento: string, pais: string) =>
      `Alerta ${alerta}: ${evento} en ${pais}`,
  },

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
