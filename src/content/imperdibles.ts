import type { IdDeTema } from "./portada";

/**
 * Los imperdibles: doce lugares por tema, elegidos entre los de las guías
 * (spec, 19.6). Los muestra /imperdibles/{tema}, adonde llevan las tarjetas de
 * la portada.
 *
 * Es una selección, no un listado. Clasificar los 1.699 lugares de las guías
 * por palabras clave mezclaría ruinas con cualquier cosa que diga "antigua", y
 * una lista de doscientos no le sirve a quien no sabe adónde ir.
 *
 * CÓMO SE ELIGE
 *
 *   - El lugar tiene que estar en una guía: la tarjeta lleva ahí.
 *   - `porque` dice por qué está en ESTE tema, con lo que ya dice su guía. Un
 *     dato nuevo va primero a la guía, que es la que se revisa.
 *   - Repartidos por el mundo, y no más de una vez el mismo país por tema,
 *     salvo que los dos lo merezcan.
 *   - Ningún país cuya guía avise que varios gobiernos desaconsejan viajar
 *     ("Qué tener en cuenta"; spec, 15.8): el sitio no puede decir "revisa si
 *     te conviene ir" en una página y "no te lo pierdas" en otra. Lo cuida el
 *     test, así que si una guía suma ese aviso, el lugar sale de acá.
 */
export interface Imperdible {
  /** El slug de la guía. */
  guia: string;
  /** El id del lugar en `places` de esa guía. */
  lugar: string;
  porque: string;
}

export const IMPERDIBLES: Record<IdDeTema, Imperdible[]> = {
  "edificios-historicos": [
    {
      guia: "uruguay",
      lugar: "colonia-del-sacramento",
      porque:
        "Un barrio histórico de calles empedradas frente a Buenos Aires, que se recorre en un día.",
    },
    {
      guia: "cuba",
      lugar: "trinidad",
      porque:
        "Calles empedradas y casas coloniales de colores, con playa y montaña cerca.",
    },
    {
      guia: "republica-dominicana",
      lugar: "santo-domingo",
      porque: "La Zona Colonial más antigua de América, junto al malecón.",
    },
    {
      guia: "belgica",
      lugar: "brujas",
      porque:
        "Canales, casas de ladrillo y plazas medievales casi intactas. Temprano es otra ciudad.",
    },
    {
      guia: "polonia",
      lugar: "cracovia",
      porque:
        "Una de las plazas medievales más grandes de Europa y el castillo de Wawel.",
    },
    {
      guia: "estonia",
      lugar: "tallin",
      porque: "Un casco viejo de murallas, torres y calles de piedra.",
    },
    {
      guia: "portugal",
      lugar: "sintra",
      porque:
        "Palacios de cuento entre bosques y niebla, a menos de una hora de Lisboa.",
    },
    {
      guia: "marruecos",
      lugar: "fez",
      porque:
        "La medina de Fez el-Bali: madrasas, curtiembres y miles de callejones.",
    },
    {
      guia: "cabo-verde",
      lugar: "cidade-velha",
      porque: "La primera ciudad colonial europea en los trópicos.",
    },
    {
      guia: "uzbekistan",
      lugar: "bujara",
      porque:
        "Madrazas, bazares con cúpulas y el minarete Kalon alrededor de un estanque.",
    },
    {
      guia: "nepal",
      lugar: "bhaktapur",
      porque:
        "Plazas de ladrillo y pagodas de madera tallada, con alfareros en la calle.",
    },
    {
      guia: "filipinas",
      lugar: "vigan",
      porque:
        "Casas españolas de piedra y madera, calles empedradas y carruajes a caballo.",
    },
  ],

  "sitios-arqueologicos": [
    {
      guia: "peru",
      lugar: "machu-picchu",
      porque:
        "La ciudadela inca entre montañas. Las entradas tienen cupo y se reservan con tiempo.",
    },
    {
      guia: "guatemala",
      lugar: "tikal",
      porque:
        "Una de las grandes ciudades mayas, con templos que sobresalen de la selva.",
    },
    {
      guia: "mexico",
      lugar: "tulum",
      porque:
        "Una ciudad maya amurallada sobre un acantilado, frente al Caribe.",
    },
    {
      guia: "honduras",
      lugar: "copan",
      porque:
        "Una ciudad maya famosa por sus estelas y su escalinata jeroglífica.",
    },
    {
      guia: "chile",
      lugar: "isla-de-pascua",
      porque:
        "Los moáis de Rapa Nui, a cinco horas de vuelo del continente, y una cultura polinesia viva.",
    },
    {
      guia: "grecia",
      lugar: "atenas",
      porque: "La Acrópolis sobre la ciudad, y museos de primer nivel.",
    },
    {
      guia: "italia",
      lugar: "roma",
      porque: "El Coliseo, el Foro y el Panteón, en una ciudad que se camina.",
    },
    {
      guia: "turquia",
      lugar: "efeso",
      porque:
        "La biblioteca de Celso, el gran teatro y las casas de las terrazas.",
    },
    {
      guia: "jordania",
      lugar: "petra",
      porque:
        "El Tesoro, el Monasterio y cientos de tumbas talladas en la roca rosa.",
    },
    {
      guia: "egipto",
      lugar: "guiza",
      porque:
        "Las pirámides de Keops, Kefrén y Micerinos, la Esfinge y el Gran Museo Egipcio.",
    },
    {
      guia: "camboya",
      lugar: "siem-reap",
      porque: "Angkor Wat, el Bayón, Ta Prohm y decenas de templos más.",
    },
    {
      guia: "zimbabue",
      lugar: "gran-zimbabue",
      porque:
        "La capital de un reino de hace más de seis siglos, con murallas de piedra sin argamasa.",
    },
  ],

  "espacios-sagrados": [
    {
      guia: "bolivia",
      lugar: "concepcion",
      porque:
        "Las iglesias de madera de las misiones jesuíticas, restauradas, en plena Chiquitania.",
    },
    {
      guia: "espana",
      lugar: "santiago-de-compostela",
      porque: "La catedral adonde llega el Camino de Santiago.",
    },
    {
      guia: "alemania",
      lugar: "colonia",
      porque: "Una catedral gótica gigante a orillas del Rin.",
    },
    {
      guia: "grecia",
      lugar: "meteora",
      porque: "Monasterios ortodoxos encaramados en columnas de roca.",
    },
    {
      guia: "rumania",
      lugar: "bucovina",
      porque:
        "Monasterios pintados por fuera con escenas bíblicas, entre colinas verdes.",
    },
    {
      guia: "bulgaria",
      lugar: "rila",
      porque: "El monasterio más importante del país, entre montañas.",
    },
    {
      guia: "turquia",
      lugar: "estambul",
      porque:
        "Santa Sofía y la Mezquita Azul, en una ciudad con una orilla en Europa y otra en Asia.",
    },
    {
      guia: "marruecos",
      lugar: "casablanca",
      porque: "La mezquita Hassan II, con el minarete sobre el Atlántico.",
    },
    {
      guia: "emiratos-arabes-unidos",
      lugar: "abu-dabi",
      porque: "La Gran Mezquita Sheikh Zayed.",
    },
    {
      guia: "butan",
      lugar: "paro",
      porque: "El monasterio de Taktsang, colgado de un acantilado.",
    },
    {
      guia: "laos",
      lugar: "luang-prabang",
      porque: "Templos dorados y la limosna de los monjes al amanecer.",
    },
    {
      guia: "japon",
      lugar: "kioto",
      porque: "Los portales rojos de Fushimi Inari y el Pabellón Dorado.",
    },
  ],

  castillos: [
    {
      guia: "colombia",
      lugar: "cartagena",
      porque:
        "Una ciudad colonial entera detrás de sus murallas, frente al Caribe.",
    },
    {
      guia: "san-cristobal-y-nieves",
      lugar: "brimstone-hill",
      porque:
        "Una fortaleza británica sobre un cerro volcánico, con vista a las islas vecinas.",
    },
    {
      guia: "canada",
      lugar: "quebec",
      porque: "La única ciudad amurallada al norte de México.",
    },
    {
      guia: "reino-unido",
      lugar: "edimburgo",
      porque: "Un castillo sobre un volcán apagado, en medio de la ciudad.",
    },
    {
      guia: "dinamarca",
      lugar: "helsingor",
      porque: "Kronborg, el castillo de Hamlet, sobre el estrecho.",
    },
    {
      guia: "alemania",
      lugar: "neuschwanstein",
      porque:
        "El castillo que inspiró a Disney, al pie de los Alpes. Las entradas se agotan.",
    },
    {
      guia: "eslovaquia",
      lugar: "spis",
      porque:
        "Las ruinas de uno de los castillos más grandes de Europa central.",
    },
    {
      guia: "lituania",
      lugar: "trakai",
      porque: "Un castillo de ladrillo rojo en una isla del lago.",
    },
    {
      guia: "croacia",
      lugar: "dubrovnik",
      porque: "Una ciudad vieja rodeada de murallas sobre el Adriático.",
    },
    {
      guia: "uzbekistan",
      lugar: "jiva",
      porque:
        "Itchan Kala: una ciudad de adobe, minaretes y palacios dentro de sus murallas.",
    },
    {
      guia: "sri-lanka",
      lugar: "galle",
      porque:
        "Un fuerte holandés sobre el mar, con casas coloniales y un faro.",
    },
    {
      guia: "corea-del-sur",
      lugar: "suwon",
      porque:
        "La fortaleza de Hwaseong, con murallas que se recorren a pie. En el día desde Seúl.",
    },
  ],

  museos: [
    {
      guia: "mexico",
      lugar: "ciudad-de-mexico",
      porque:
        "Museos de primer nivel en una de las ciudades más grandes del mundo.",
    },
    {
      guia: "colombia",
      lugar: "bogota",
      porque: "Museos de primer nivel y el barrio de La Candelaria.",
    },
    {
      guia: "estados-unidos",
      lugar: "washington",
      porque: "Los museos del Smithsonian, que no cobran entrada.",
    },
    {
      guia: "reino-unido",
      lugar: "londres",
      porque: "Museos gratuitos de primer nivel, y teatro a la noche.",
    },
    {
      guia: "francia",
      lugar: "paris",
      porque: "El Louvre, y el Sena para descansar después.",
    },
    {
      guia: "espana",
      lugar: "madrid",
      porque: "El Prado, el Reina Sofía y el Thyssen, a pocas cuadras.",
    },
    {
      guia: "paises-bajos",
      lugar: "amsterdam",
      porque: "El Rijksmuseum, el Van Gogh y la casa de Ana Frank.",
    },
    {
      guia: "egipto",
      lugar: "el-cairo",
      porque: "El Museo Egipcio, además de la ciudadela y el Cairo islámico.",
    },
    {
      guia: "sudafrica",
      lugar: "johannesburgo",
      porque: "El museo del Apartheid, Soweto y la casa de Mandela.",
    },
    {
      guia: "uzbekistan",
      lugar: "nukus",
      porque:
        "El Savitsky: vanguardia rusa que se salvó de la censura soviética lejos de Moscú.",
    },
    {
      guia: "taiwan",
      lugar: "taipei",
      porque:
        "El Museo del Palacio Nacional, y mercados nocturnos en cada barrio.",
    },
    {
      guia: "nueva-zelanda",
      lugar: "wellington",
      porque: "El museo Te Papa, entre colinas y una bahía.",
    },
  ],

  "arte-y-espectaculos": [
    {
      guia: "argentina",
      lugar: "buenos-aires",
      porque: "Teatro independiente y librerías abiertas hasta tarde.",
    },
    {
      guia: "bolivia",
      lugar: "oruro",
      porque:
        "El Carnaval que la UNESCO declaró patrimonio, bailado cada febrero a 3.735 metros.",
    },
    {
      guia: "brasil",
      lugar: "recife",
      porque: "El carnaval de Olinda, que se hace en la calle y sin entrada.",
    },
    {
      guia: "trinidad-y-tobago",
      lugar: "puerto-espana",
      porque: "El carnaval y las bandas de acero.",
    },
    {
      guia: "estados-unidos",
      lugar: "nueva-orleans",
      porque: "Jazz en vivo cada noche y el Mardi Gras.",
    },
    {
      guia: "irlanda",
      lugar: "galway",
      porque: "Música en la calle y en los pubs, frente al Atlántico.",
    },
    {
      guia: "austria",
      lugar: "salzburgo",
      porque:
        "La ciudad de Mozart, con un festival de música famoso en verano.",
    },
    {
      guia: "suiza",
      lugar: "montreux",
      porque: "Un festival de jazz famoso en julio, a orillas del lago Lemán.",
    },
    {
      guia: "estonia",
      lugar: "viljandi",
      porque:
        "Un festival de música folk en verano, en un pueblo con ruinas de castillo.",
    },
    {
      guia: "cabo-verde",
      lugar: "mindelo",
      porque:
        "La ciudad de Cesária Évora, con morna en vivo y el carnaval más grande del país.",
    },
    {
      guia: "china",
      lugar: "harbin",
      porque:
        "Palacios esculpidos en hielo e iluminados de noche, en enero y febrero.",
    },
    {
      guia: "australia",
      lugar: "sidney",
      porque: "La Ópera, junto al puente de la bahía.",
    },
  ],

  paisajes: [
    {
      guia: "argentina",
      lugar: "el-calafate",
      porque:
        "El glaciar Perito Moreno, que se mira desde pasarelas, sin equipo técnico.",
    },
    {
      guia: "argentina",
      lugar: "puerto-iguazu",
      porque: "Doscientas setenta y cinco caídas de agua en plena selva.",
    },
    {
      guia: "bolivia",
      lugar: "uyuni",
      porque:
        "Doce mil kilómetros cuadrados de sal que, con las lluvias, se vuelven un espejo.",
    },
    {
      guia: "chile",
      lugar: "san-pedro-de-atacama",
      porque:
        "Salares, géiseres y lagunas de altura en el desierto más seco del mundo.",
    },
    {
      guia: "groenlandia",
      lugar: "ilulissat",
      porque: "Un fiordo de hielo con icebergs gigantes a un paseo del pueblo.",
    },
    {
      guia: "islandia",
      lugar: "circulo-dorado",
      porque:
        "Dos placas tectónicas que se separan, un géiser y una cascada, en un día.",
    },
    {
      guia: "noruega",
      lugar: "geiranger",
      porque: "Un fiordo con cascadas que caen de paredes de roca.",
    },
    {
      guia: "namibia",
      lugar: "sossusvlei",
      porque:
        "Dunas de arena roja de más de trescientos metros. Se entra al amanecer.",
    },
    {
      guia: "zambia",
      lugar: "livingstone",
      porque: "Las cataratas Victoria, del lado de la Piscina del Diablo.",
    },
    {
      guia: "jordania",
      lugar: "wadi-rum",
      porque: "Montañas de arenisca, arcos de piedra y noches de campamento.",
    },
    {
      guia: "vietnam",
      lugar: "ha-long",
      porque: "Miles de islotes de piedra caliza sobre el agua verde.",
    },
    {
      guia: "nueva-zelanda",
      lugar: "milford-sound",
      porque:
        "Un fiordo de paredes de roca donde, si llueve, las cascadas se multiplican.",
    },
  ],

  "que-hacer": [
    {
      guia: "argentina",
      lugar: "el-chalten",
      porque:
        "Caminar al Fitz Roy: los senderos salen del pueblo, sin guía obligatoria.",
    },
    {
      guia: "nicaragua",
      lugar: "san-juan-del-sur",
      porque: "Surf en las playas del Pacífico, desde un pueblo de pescadores.",
    },
    {
      guia: "honduras",
      lugar: "roatan",
      porque: "Buceo de primer nivel sobre el arrecife mesoamericano.",
    },
    {
      guia: "canada",
      lugar: "whistler",
      porque:
        "Esquí en invierno y ciclismo de montaña en verano, a dos horas de Vancouver.",
    },
    {
      guia: "islandia",
      lugar: "husavik",
      porque: "Salir en barco a ver ballenas, de mayo a septiembre.",
    },
    {
      guia: "montenegro",
      lugar: "durmitor",
      porque: "Bajar en rafting el cañón del Tara, entre lagos glaciares.",
    },
    {
      guia: "sudafrica",
      lugar: "kruger",
      porque: "Un safari en auto propio para buscar a los Big Five.",
    },
    {
      guia: "namibia",
      lugar: "etosha",
      porque:
        "Ver elefantes y rinocerontes de noche, en un pozo de agua iluminado.",
    },
    {
      guia: "egipto",
      lugar: "hurghada",
      porque: "Arrecifes de coral y excursiones en barco por el mar Rojo.",
    },
    {
      guia: "nepal",
      lugar: "pokhara",
      porque: "Parapente frente a los Annapurna y el inicio de los trekkings.",
    },
    {
      guia: "filipinas",
      lugar: "siargao",
      porque: "Surf de nivel mundial en Cloud 9, entre palmeras y lagunas.",
    },
    {
      guia: "palaos",
      lugar: "blue-corner",
      porque:
        "Uno de los buceos más famosos del mundo: una pared de coral con tiburones.",
    },
  ],

  vacaciones: [
    {
      guia: "republica-dominicana",
      lugar: "punta-cana",
      porque:
        "Kilómetros de arena blanca con palmeras y resorts de todo incluido.",
    },
    {
      guia: "mexico",
      lugar: "cancun",
      porque:
        "Hoteles sobre la playa, mar turquesa y aeropuerto internacional.",
    },
    {
      guia: "aruba",
      lugar: "eagle-beach",
      porque: "Una de las playas más anchas del Caribe.",
    },
    {
      guia: "turcas-y-caicos",
      lugar: "grace-bay",
      porque: "Agua turquesa y arrecifes a nado desde la orilla.",
    },
    {
      guia: "brasil",
      lugar: "florianopolis",
      porque:
        "Una isla con decenas de playas muy distintas, de las de familia a las de surf.",
    },
    {
      guia: "portugal",
      lugar: "algarve",
      porque: "Acantilados dorados, grutas y la costa más soleada del país.",
    },
    {
      guia: "albania",
      lugar: "ksamil",
      porque:
        "Islotes y playas de agua turquesa, junto a las ruinas de Butrinto.",
    },
    {
      guia: "tanzania",
      lugar: "nungwi",
      porque:
        "Playas donde se nada con cualquier marea, y atardeceres sobre el mar.",
    },
    {
      guia: "maldivas",
      lugar: "maafushi",
      porque:
        "Las Maldivas en casas de huéspedes, con snorkel y bancos de arena.",
    },
    {
      guia: "filipinas",
      lugar: "boracay",
      porque:
        "White Beach: arena blanca y fina, y barcos de vela al atardecer.",
    },
    {
      guia: "polinesia-francesa",
      lugar: "bora-bora",
      porque: "La laguna más famosa del Pacífico, con hoteles sobre el agua.",
    },
    {
      guia: "australia",
      lugar: "whitsunday",
      porque:
        "Setenta y cuatro islas sobre el arrecife y la arena de Whitehaven.",
    },
  ],
};
