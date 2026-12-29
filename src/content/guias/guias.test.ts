import { describe, expect, it } from "vitest";

import { allGuides } from "@/content/guias";
import { fotoDeLaGuia } from "@/content/guias/fotos";
import { GUIDE_FACTS_MAX_AGE_DAYS } from "@/content/guias/types";
import { parseIsoDate, toUtcMillis } from "@/lib/packing/dates";

/**
 * Criterio de aceptación 12 (spec, sección 8.9), para TODAS las guías.
 *
 * El contenido vive en el repo y no en la base (8.2). Estas aserciones son la
 * contraparte de esa decisión: lo que en Postgres serían check constraints acá
 * son tests, y lo que ninguna base haría —fallar cuando el texto envejece—
 * también.
 *
 * Corre sobre `allGuides()` y no sobre una guía puntual. Eso es deliberado:
 * cuando se sumó Brasil no hubo que copiar este archivo, y el tercer país va a
 * heredar las mismas garantías sin que nadie se acuerde de pedirlas.
 */

const MS_PER_DAY = 86_400_000;

/**
 * Caja geográfica de cada país, con margen. Vive acá y no en el contenido
 * porque es una herramienta del test, no un dato del producto.
 *
 * Brasil cruza el ecuador: su límite norte es positivo. Una caja "hemisferio
 * sur" heredada de Argentina habría marcado media docena de destinos válidos
 * como errores.
 *
 * Van por continente, en el mismo orden que el índice de guías. Un comentario
 * arriba de una caja explica por qué es más grande de lo que parece.
 *
 * Una caja que cruza el antimeridiano —Fiyi, Kiribati— va de oeste a este
 * pasando por 180: su límite oeste es mayor que el este, y un destino está
 * adentro si queda al este del primero o al oeste del segundo.
 */
const CAJAS: Record<string, { lat: [number, number]; lon: [number, number] }> =
  {
    // AMÉRICA
    argentina: { lat: [-56, -21], lon: [-74, -53] },
    // El límite este llega a -28 y no a -34 por Fernando de Noronha, que está
    // mar adentro, bastante más al este que el continente. La primera versión de
    // esta caja lo dejaba afuera y el test lo cazó.
    brasil: { lat: [-34, 6], lon: [-74, -28] },
    bolivia: { lat: [-23, -9], lon: [-70, -57] },
    // El límite oeste llega a -110 por Isla de Pascua, a 3.700 km del
    // continente. Es el mismo caso que Noronha en Brasil, del otro lado.
    chile: { lat: [-57, -17], lon: [-110, -66] },
    uruguay: { lat: [-35.5, -30], lon: [-58.6, -53] },
    paraguay: { lat: [-28, -19], lon: [-62.7, -54] },
    peru: { lat: [-18.5, -0], lon: [-81.5, -68.5] },
    // Galápagos está a mil kilómetros del continente: el límite oeste es -93.
    ecuador: { lat: [-5.1, 1.5], lon: [-93, -75] },
    // San Andrés está frente a Nicaragua, mucho más al oeste que el continente.
    colombia: { lat: [-4.3, 13.5], lon: [-82, -66.8] },
    venezuela: { lat: [0.6, 12.3], lon: [-73.4, -59.8] },
    mexico: { lat: [14.5, 32.8], lon: [-117.2, -86.7] },
    guatemala: { lat: [13.7, 17.9], lon: [-92.3, -88.2] },
    honduras: { lat: [12.9, 17.5], lon: [-89.4, -83.1] },
    "el-salvador": { lat: [13.1, 14.5], lon: [-90.2, -87.6] },
    nicaragua: { lat: [10.7, 15.1], lon: [-87.7, -82.7] },
    "costa-rica": { lat: [8, 11.3], lon: [-86, -82.5] },
    panama: { lat: [7.1, 9.7], lon: [-83.1, -77.1] },
    cuba: { lat: [19.8, 23.3], lon: [-85, -74.1] },
    "republica-dominicana": { lat: [17.5, 20], lon: [-72.1, -68.3] },
    // Con los cayos del arrecife, al este de la costa.
    belice: { lat: [15.8, 18.6], lon: [-89.3, -87.3] },
    jamaica: { lat: [17.6, 18.6], lon: [-78.5, -76.1] },
    // De Gran Bahama y Ábaco, al norte, a Exuma; Inagua quedaría al sur.
    bahamas: { lat: [20.8, 27.4], lon: [-79.6, -72.6] },
    barbados: { lat: [13, 13.4], lon: [-59.7, -59.4] },
    // Con Alaska y Hawái: Honolulu es lo más al sur, y Anchorage, lo más al
    // norte del planificador. Sin las Aleutianas, que cruzan el antimeridiano.
    "estados-unidos": { lat: [18.5, 71.5], lon: [-170, -66.8] },
    // Yellowknife, a orillas del Gran Lago del Esclavo, es lo más al norte.
    canada: { lat: [41.6, 83.2], lon: [-141.1, -52.5] },
    // Con Tobago, al noreste de Trinidad.
    "trinidad-y-tobago": { lat: [10, 11.4], lon: [-61.95, -60.45] },
    "santa-lucia": { lat: [13.65, 14.15], lon: [-61.1, -60.85] },
    // Con Barbuda, a unos cuarenta kilómetros al norte de Antigua.
    "antigua-y-barbuda": { lat: [16.9, 17.8], lon: [-62, -61.6] },
    // Con Carriacou y Petite Martinique, al norte de la isla grande.
    granada: { lat: [11.95, 12.6], lon: [-61.85, -61.35] },
    // De La Soufrière, al norte de San Vicente, a Union Island, al sur.
    "san-vicente-y-las-granadinas": {
      lat: [12.5, 13.45],
      lon: [-61.5, -61.1],
    },
    dominica: { lat: [15.15, 15.7], lon: [-61.5, -61.2] },
    "san-cristobal-y-nieves": { lat: [17.05, 17.45], lon: [-62.9, -62.5] },
    // De la costa a la sabana de Lethem, en la frontera con Brasil.
    guyana: { lat: [1.1, 8.6], lon: [-61.5, -56.4] },
    surinam: { lat: [1.8, 6.1], lon: [-58.1, -53.9] },
    // Con Vieques y Culebra, al este.
    "puerto-rico": { lat: [17.85, 18.55], lon: [-67.3, -65.2] },
    aruba: { lat: [12.4, 12.65], lon: [-70.1, -69.85] },
    curazao: { lat: [12.0, 12.4], lon: [-69.2, -68.7] },
    // Con Caimán Brac y Pequeño Caimán, a más de cien kilómetros al noreste de
    // Gran Caimán.
    "islas-caiman": { lat: [19.2, 19.8], lon: [-81.5, -79.7] },
    // De Providenciales a Grand Turk y Salt Cay.
    "turcas-y-caicos": { lat: [21.2, 22.0], lon: [-72.5, -71.05] },
    bermudas: { lat: [32.2, 32.45], lon: [-64.9, -64.6] },
    // De Qaqortoq, en el sur, a Qaanaaq, más allá del paralelo 77.
    groenlandia: { lat: [59.7, 83.7], lon: [-73.3, -11.3] },

    // EUROPA
    // Canarias está frente a África, mil kilómetros al sur de la península.
    espana: { lat: [27.5, 44], lon: [-18.2, 4.5] },
    // Las Azores y Madeira están en pleno Atlántico: el límite oeste es -31,5.
    portugal: { lat: [32.5, 42.2], lon: [-31.5, -6.1] },
    italia: { lat: [36.5, 47.2], lon: [6.5, 18.6] },
    francia: { lat: [42, 51.2], lon: [-5.2, 8.3] },
    alemania: { lat: [47.2, 55.1], lon: [5.8, 15.1] },
    "reino-unido": { lat: [49.8, 59], lon: [-8.2, 1.8] },
    "paises-bajos": { lat: [50.6, 53.6], lon: [3.2, 7.3] },
    grecia: { lat: [34.7, 41.8], lon: [19.3, 29.7] },
    suiza: { lat: [45.8, 47.9], lon: [5.9, 10.6] },
    austria: { lat: [46.3, 49.1], lon: [9.5, 17.2] },
    irlanda: { lat: [51.3, 55.5], lon: [-10.7, -5.9] },
    belgica: { lat: [49.4, 51.6], lon: [2.5, 6.5] },
    croacia: { lat: [42.3, 46.6], lon: [13.4, 19.5] },
    chequia: { lat: [48.5, 51.1], lon: [12, 18.9] },
    polonia: { lat: [49, 54.9], lon: [14.1, 24.2] },
    hungria: { lat: [45.7, 48.6], lon: [16.1, 22.9] },
    // Tromsø y Lofoten están por encima del círculo polar: el límite norte es 71.
    noruega: { lat: [57.8, 71.3], lon: [4.4, 31.2] },
    suecia: { lat: [55.2, 69.2], lon: [10.9, 24.3] },
    dinamarca: { lat: [54.5, 57.8], lon: [8, 15.2] },
    finlandia: { lat: [59.7, 70.1], lon: [19, 31.6] },
    // Húsavík y los fiordos del oeste quedan a un paso del círculo polar.
    islandia: { lat: [63.2, 66.7], lon: [-24.6, -13.4] },
    eslovenia: { lat: [45.3, 46.9], lon: [13.3, 16.7] },
    rumania: { lat: [43.6, 48.3], lon: [20.2, 29.8] },
    bulgaria: { lat: [41.2, 44.3], lon: [22.3, 28.7] },
    estonia: { lat: [57.4, 59.8], lon: [21.6, 28.3] },
    letonia: { lat: [55.6, 58.1], lon: [20.9, 28.3] },
    lituania: { lat: [53.8, 56.5], lon: [20.9, 26.9] },
    eslovaquia: { lat: [47.7, 49.7], lon: [16.8, 22.6] },
    malta: { lat: [35.7, 36.1], lon: [14.1, 14.6] },
    luxemburgo: { lat: [49.4, 50.2], lon: [5.7, 6.6] },
    montenegro: { lat: [41.8, 43.6], lon: [18.4, 20.4] },
    albania: { lat: [39.6, 42.7], lon: [19.2, 21.1] },
    serbia: { lat: [42.2, 46.2], lon: [18.8, 23.1] },
    "bosnia-y-herzegovina": { lat: [42.5, 45.3], lon: [15.7, 19.7] },
    "macedonia-del-norte": { lat: [40.8, 42.4], lon: [20.4, 23.1] },
    andorra: { lat: [42.4, 42.7], lon: [1.4, 1.8] },
    // Solo el oeste del Dniéster: ninguna ciudad del planificador está en Transnistria.
    moldavia: { lat: [45.4, 48.5], lon: [26.6, 30.2] },
    chipre: { lat: [34.5, 35.8], lon: [32.2, 34.6] },
    turquia: { lat: [35.8, 42.2], lon: [25.6, 44.9] },

    // ASIA
    japon: { lat: [24, 46], lon: [122, 146] },
    "corea-del-sur": { lat: [33, 38.7], lon: [124.5, 131] },
    china: { lat: [18, 54], lon: [73, 135] },
    tailandia: { lat: [5.5, 20.5], lon: [97.3, 105.7] },
    vietnam: { lat: [8.2, 23.5], lon: [102.1, 109.6] },
    india: { lat: [8, 35.6], lon: [68, 97.5] },
    indonesia: { lat: [-11, 6], lon: [95, 141.1] },
    // Península y Borneo: Kota Kinabalu y Kuching quedan en el este.
    malasia: { lat: [0.8, 7.5], lon: [99.5, 119.5] },
    singapur: { lat: [1.15, 1.48], lon: [103.6, 104.1] },
    filipinas: { lat: [4.5, 21.2], lon: [116.9, 126.7] },
    camboya: { lat: [10.3, 14.7], lon: [102.3, 107.7] },
    laos: { lat: [13.9, 22.5], lon: [100, 107.7] },
    "emiratos-arabes-unidos": { lat: [22.6, 26.1], lon: [51.5, 56.4] },
    catar: { lat: [24.4, 26.2], lon: [50.7, 51.7] },
    // Con Musandam, el exclave del norte, y Salalah, en el extremo sur.
    oman: { lat: [16.6, 26.5], lon: [51.9, 59.9] },
    jordania: { lat: [29.1, 33.4], lon: [34.9, 39.3] },
    nepal: { lat: [26.3, 30.5], lon: [80, 88.2] },
    "sri-lanka": { lat: [5.9, 9.9], lon: [79.5, 82] },
    georgia: { lat: [41, 43.6], lon: [40, 46.8] },
    armenia: { lat: [38.8, 41.3], lon: [43.4, 46.7] },
    // Con Najicheván, el exclave del oeste, del otro lado de Armenia.
    azerbaiyan: { lat: [38.3, 42], lon: [44.7, 50.7] },
    uzbekistan: { lat: [37.1, 45.6], lon: [55.9, 73.2] },
    kazajistan: { lat: [40.5, 55.5], lon: [46.4, 87.4] },
    kirguistan: { lat: [39.1, 43.3], lon: [69.2, 80.3] },
    "arabia-saudita": { lat: [16, 32.3], lon: [34.4, 55.7] },
    kuwait: { lat: [28.4, 30.2], lon: [46.5, 48.6] },
    // Con las islas Hawar, frente a Catar, al sur de la isla principal.
    barein: { lat: [25.5, 26.4], lon: [50.3, 50.9] },
    tayikistan: { lat: [36.6, 41.1], lon: [67.3, 75.2] },
    turkmenistan: { lat: [35.1, 42.8], lon: [52.4, 66.7] },
    // Addu y Fuvahmulah están al sur del ecuador: el límite sur es negativo.
    maldivas: { lat: [-0.8, 7.2], lon: [72.6, 73.8] },
    butan: { lat: [26.7, 28.4], lon: [88.7, 92.2] },
    banglades: { lat: [20.5, 26.7], lon: [88, 92.7] },
    brunei: { lat: [4, 5.1], lon: [114, 115.4] },
    // Con Oecusse, el exclave del oeste, y la isla de Atauro.
    "timor-oriental": { lat: [-9.6, -8.1], lon: [124, 127.4] },
    mongolia: { lat: [41.5, 52.2], lon: [87.7, 120] },
    irak: { lat: [29, 37.4], lon: [38.7, 48.7] },
    iran: { lat: [25, 39.8], lon: [44, 63.4] },
    "israel-y-palestina": { lat: [29.4, 33.4], lon: [34.2, 35.9] },
    libano: { lat: [33, 34.7], lon: [35.1, 36.7] },
    myanmar: { lat: [9.7, 28.6], lon: [92.1, 101.2] },
    pakistan: { lat: [23.6, 37.1], lon: [60.8, 77.9] },
    "hong-kong": { lat: [22.1, 22.6], lon: [113.8, 114.5] },
    macao: { lat: [22.1, 22.22], lon: [113.52, 113.6] },
    taiwan: { lat: [21.8, 25.4], lon: [119.9, 122.1] },

    // ÁFRICA
    // Sin el Sahara Occidental: el límite sur es el de Marruecos propiamente
    // dicho, a la altura de Tarfaya (spec, 15.2).
    marruecos: { lat: [27.6, 36], lon: [-13.2, -1] },
    // Abu Simbel está a menos de cuarenta kilómetros de la frontera con Sudán.
    egipto: { lat: [22, 31.7], lon: [24.7, 35.8] },
    tunez: { lat: [30.2, 37.6], lon: [7.5, 11.7] },
    sudafrica: { lat: [-35, -22], lon: [16.4, 33] },
    // Nanyuki está sobre el ecuador, del lado norte: el límite norte es positivo.
    kenia: { lat: [-4.8, 5.1], lon: [33.8, 42] },
    // Con Zanzíbar, frente a la costa: Stone Town, Nungwi y Paje están en la isla.
    tanzania: { lat: [-11.8, -0.9], lon: [29.3, 40.5] },
    namibia: { lat: [-29.1, -16.8], lon: [11.6, 25.4] },
    // Kasane está en la punta norte, sobre el río Chobe.
    botsuana: { lat: [-27, -17.7], lon: [19.9, 29.4] },
    zimbabue: { lat: [-22.5, -15.5], lon: [25.2, 33.1] },
    zambia: { lat: [-18.2, -8.1], lon: [21.9, 33.8] },
    // Con Rodrigues, a casi seiscientos kilómetros al este de la isla principal.
    mauricio: { lat: [-20.6, -19.6], lon: [57.2, 63.6] },
    // Solo las islas interiores y las Amirantes: Desroches es lo más al sur, y
    // Aldabra, que no está en el planificador, quedaría afuera.
    seychelles: { lat: [-5.8, -3.6], lon: [53.5, 56] },
    "cabo-verde": { lat: [14.7, 17.3], lon: [-25.4, -22.6] },
    senegal: { lat: [12.2, 16.8], lon: [-17.6, -11.3] },
    madagascar: { lat: [-25.7, -11.8], lon: [43, 50.6] },
    malaui: { lat: [-17.2, -9.3], lon: [32.6, 36] },
    ghana: { lat: [4.6, 11.2], lon: [-3.3, 1.3] },
    "costa-de-marfil": { lat: [4.3, 10.8], lon: [-8.7, -2.4] },
    gambia: { lat: [13, 13.9], lon: [-16.9, -13.7] },
    lesoto: { lat: [-30.7, -28.5], lon: [27, 29.5] },
    esuatini: { lat: [-27.4, -25.7], lon: [30.7, 32.2] },
    // Con Príncipe, al noreste, y el Ilhéu das Rolas, sobre el ecuador mismo:
    // el límite sur es negativo.
    "santo-tome-y-principe": { lat: [-0.1, 1.8], lon: [6.4, 7.5] },
    nigeria: { lat: [4.2, 13.9], lon: [2.6, 14.7] },
    etiopia: { lat: [3.3, 15], lon: [32.9, 48] },
    // Cruza el ecuador: Bwindi y el lago Bunyonyi quedan al sur.
    uganda: { lat: [-1.5, 4.3], lon: [29.5, 35.1] },
    ruanda: { lat: [-2.9, -1], lon: [28.8, 31] },
    mozambique: { lat: [-26.9, -10.4], lon: [30.2, 40.9] },
    camerun: { lat: [1.6, 13.1], lon: [8.4, 16.2] },
    // Muanda, sobre el Atlántico, es el extremo oeste; Lubumbashi, el sur.
    "republica-democratica-del-congo": {
      lat: [-13.5, 5.4],
      lon: [12.2, 31.4],
    },
    chad: { lat: [7.4, 23.5], lon: [13.4, 24.1] },
    mauritania: { lat: [14.6, 27.4], lon: [-17.2, -4.7] },
    burundi: { lat: [-4.5, -2.3], lon: [28.9, 30.9] },
    // Con las Bijagós, al suroeste de Bisáu: Orango es lo más al oeste.
    "guinea-bisau": { lat: [10.8, 12.8], lon: [-16.8, -13.6] },
    argelia: { lat: [18.9, 37.2], lon: [-8.7, 12] },
    angola: { lat: [-18.1, -4.3], lon: [11.6, 24.1] },
    // Cruza el ecuador: Libreville está apenas al norte; Loango, al sur.
    gabon: { lat: [-4.1, 2.4], lon: [8.6, 14.6] },
    // Con Bioko, al norte, frente a Camerún, y Annobón, al sur del ecuador.
    "guinea-ecuatorial": { lat: [-1.6, 3.9], lon: [5.5, 11.4] },
    "republica-del-congo": { lat: [-5.2, 3.8], lon: [11, 18.8] },
    togo: { lat: [6, 11.2], lon: [-0.2, 1.9] },
    benin: { lat: [6.1, 12.5], lon: [0.7, 3.9] },
    // Harper, en el cabo Palmas, es el extremo sudeste.
    liberia: { lat: [4.3, 8.6], lon: [-11.6, -7.3] },
    "sierra-leona": { lat: [6.8, 10.1], lon: [-13.4, -10.2] },
    guinea: { lat: [7.1, 12.8], lon: [-15.2, -7.6] },
    // Solo las tres islas del país: Mayotte, al sudeste, quedaría afuera.
    comoras: { lat: [-12.5, -11.3], lon: [43.1, 44.6] },
    // El lago Abbé está sobre la frontera con Etiopía: es el extremo oeste.
    yibuti: { lat: [10.9, 12.8], lon: [41.7, 43.5] },
    // Con las islas Dahlak, frente a Massawa.
    eritrea: { lat: [12.3, 18.1], lon: [36.4, 43.2] },

    // OCEANÍA
    // De Perth, sobre el Índico, a Brisbane, y de Cairns a Hobart, en Tasmania.
    australia: { lat: [-44, -10], lon: [112, 154.5] },
    "nueva-zelanda": { lat: [-47.5, -34], lon: [166, 179] },
    // Cruza el antimeridiano: Taveuni queda al este del meridiano 180.
    fiyi: { lat: [-19, -16], lon: [176.8, -179.5] },
    // Con Kavieng, en Nueva Irlanda, al norte, y Alotau, en la punta sudeste.
    "papua-nueva-guinea": { lat: [-11, -2], lon: [140.8, 153] },
    "islas-salomon": { lat: [-10.5, -7.5], lon: [155.5, 162.5] },
    vanuatu: { lat: [-20.5, -13], lon: [166, 170.5] },
    // Con las islas de la Lealtad, al este de la isla grande.
    "nueva-caledonia": { lat: [-23, -19.5], lon: [163.5, 168.5] },
    // Con Nuku Hiva, en las Marquesas, a casi mil quinientos kilómetros de
    // Tahití.
    "polinesia-francesa": { lat: [-18.5, -8], lon: [-152.5, -139.5] },
    samoa: { lat: [-14.2, -13.3], lon: [-172.85, -171.3] },
    // De Tongatapu, al sur, a Vava'u, al norte.
    tonga: { lat: [-21.6, -18.4], lon: [-175.5, -173.7] },
    // Con Aitutaki, al norte de Rarotonga, y Mangaia y Mauke, al este.
    "islas-cook": { lat: [-22.5, -18.3], lon: [-160.3, -157] },
    // Nukulaelae, al sudeste, queda a un paso del meridiano 180.
    tuvalu: { lat: [-10, -5.2], lon: [175.8, 180] },
    // Cruza el antimeridiano: Kiritimati y Tabuaeran, en las islas de la
    // Línea, quedan a más de tres mil kilómetros al este de Tarawa.
    kiribati: { lat: [-1, 4.5], lon: [172.3, -157] },
    // La más chica de todas: la isla entera mide unos cinco kilómetros.
    nauru: { lat: [-0.6, -0.45], lon: [166.88, 166.98] },
    "islas-marshall": { lat: [5.4, 10.4], lon: [168.8, 172.4] },
    // De Yap, al oeste, a Kosrae, al este: más de dos mil quinientos
    // kilómetros.
    micronesia: { lat: [4.8, 10], lon: [137.6, 163.4] },
    palaos: { lat: [6.7, 8.4], lon: [134, 135] },
  };

describe.each(allGuides().map((guia) => [guia.country, guia] as const))(
  "guía de %s",
  (_nombre, argentina) => {
    it("tiene exactamente cuatro números en el hero", () => {
      expect(argentina.highlights).toHaveLength(4);
    });

    it("no deja vacío ningún texto visible del hero", () => {
      for (const highlight of argentina.highlights) {
        expect(highlight.value.trim()).not.toBe("");
        expect(highlight.label.trim()).not.toBe("");
        expect(highlight.note.trim()).not.toBe("");
      }
    });

    it("puntúa cada dimensión entre 0 y 10, con un decimal como máximo", () => {
      expect(argentina.scores.length).toBeGreaterThan(0);

      for (const score of argentina.scores) {
        expect(score.score).toBeGreaterThanOrEqual(0);
        expect(score.score).toBeLessThanOrEqual(10);
        // Un decimal: 9,5 sí; 9,55 no. Las barras no distinguen esa diferencia.
        expect(Math.round(score.score * 10)).toBe(score.score * 10);
        expect(score.rationale.trim()).not.toBe("");
      }
    });

    it("no repite dimensiones ni ids de entradas del tablero", () => {
      const dimensions = argentina.scores.map((score) => score.dimension);
      expect(new Set(dimensions).size).toBe(dimensions.length);

      const ids = argentina.facts.map((fact) => fact.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("no deja ninguna entrada del tablero sin cuerpo", () => {
      expect(argentina.facts.length).toBeGreaterThan(0);

      for (const fact of argentina.facts) {
        expect(fact.title.trim()).not.toBe("");
        expect(fact.body.length).toBeGreaterThan(0);

        for (const paragraph of fact.body) {
          expect(paragraph.trim()).not.toBe("");
        }
      }
    });

    it("dice dónde brilla y dónde cuesta", () => {
      expect(argentina.shines.length).toBeGreaterThan(0);
      expect(argentina.costs.length).toBeGreaterThan(0);
      expect(argentina.dataScopeNote.trim()).not.toBe("");
    });

    it("nombra solo fotos que pasaron por herramientas/comidas/fotos.py", () => {
      // El script es el que comprueba la licencia y trae el autor (8.6): una
      // foto que no está en fotos.json saldría sin crédito.
      if (argentina.image === null) return;

      const foto = fotoDeLaGuia(argentina.image);
      expect(foto, argentina.image.archivo).not.toBeNull();
      expect(foto?.autor.trim()).not.toBe("");
      expect(foto?.licencia.trim()).not.toBe("");
      expect(foto?.pagina).toMatch(/^https:\/\//);
      expect(argentina.image.alt.trim()).not.toBe("");
    });

    it("no repite destinos ni marca más de uno como destacado", () => {
      const ids = argentina.places.map((place) => place.id);
      expect(new Set(ids).size).toBe(ids.length);

      // Dos tarjetas grandes rompen el mosaico: la grilla reserva 2x2 para una.
      expect(argentina.places.filter((place) => place.featured)).toHaveLength(
        1,
      );
    });

    it("pone cada destino en coordenadas que existen y caen en el país", () => {
      expect(argentina.places.length).toBeGreaterThan(0);

      const caja = CAJAS[argentina.slug];
      expect(
        caja,
        `falta la caja geográfica de "${argentina.slug}"`,
      ).toBeDefined();

      for (const place of argentina.places) {
        const [lat, lon] = place.coords;

        // Rango del planeta, primero: un signo cambiado se ve acá.
        expect(lat).toBeGreaterThanOrEqual(-90);
        expect(lat).toBeLessThanOrEqual(90);
        expect(lon).toBeGreaterThanOrEqual(-180);
        expect(lon).toBeLessThanOrEqual(180);

        // Y después la caja del país, con margen. Sin esto, tipear -34 como 34
        // pasa el rango del planeta y planta el pin en China.
        expect(lat).toBeGreaterThan(caja.lat[0]);
        expect(lat).toBeLessThan(caja.lat[1]);
        if (caja.lon[0] < caja.lon[1]) {
          expect(lon).toBeGreaterThan(caja.lon[0]);
          expect(lon).toBeLessThan(caja.lon[1]);
        } else {
          expect(
            lon > caja.lon[0] || lon < caja.lon[1],
            `${place.id} queda fuera de la caja que cruza el antimeridiano`,
          ).toBe(true);
        }
      }
    });

    it("no deja ningún texto de destino vacío", () => {
      for (const place of argentina.places) {
        expect(place.name.trim()).not.toBe("");
        expect(place.region.trim()).not.toBe("");
        expect(place.tag.trim()).not.toBe("");
        expect(place.blurb.trim()).not.toBe("");
      }
    });

    /**
     * Contenido de la página de preparación (spec, sección 9.6).
     *
     * Las tres columnas de la tabla y las dos partes de un consejo son
     * obligatorias por la misma razón: decirle a alguien que deje algo sin
     * decirle con qué reemplazarlo, o titular un consejo sin explicarlo, es un
     * consejo a medias. El tipo no puede exigir que un string no esté vacío;
     * esto sí.
     */
    describe("página de preparación", () => {
      const prep = argentina.preparation;

      it("da consejos en las dos columnas, con título y cuerpo", () => {
        expect(prep.tips.dos.length).toBeGreaterThan(0);
        expect(prep.tips.donts.length).toBeGreaterThan(0);

        for (const tip of [...prep.tips.dos, ...prep.tips.donts]) {
          expect(tip.title.trim()).not.toBe("");
          expect(tip.body.trim()).not.toBe("");
        }
      });

      it("no repite el título de un consejo, que es la key de la lista", () => {
        const titulos = [...prep.tips.dos, ...prep.tips.donts].map(
          (t) => t.title,
        );
        expect(new Set(titulos).size).toBe(titulos.length);
      });

      it("da un consejo por cada bucket de clima del seed", () => {
        // Sin esto, un mes cuyo bucket principal no tenga entrada acá sale con la
        // tarjeta muda y nadie se entera hasta verla.
        for (const bucket of ["frio", "fresco", "templado", "calido"]) {
          expect(prep.adviceByBucket[bucket]?.trim()).not.toBe("");
        }
      });

      it("no deja ninguna sección de checklist vacía ni con id repetido", () => {
        expect(prep.checklists.length).toBeGreaterThan(0);

        const ids = prep.checklists.map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);

        for (const seccion of prep.checklists) {
          expect(seccion.title.trim()).not.toBe("");
          expect(seccion.summary.trim()).not.toBe("");
          expect(seccion.items.length).toBeGreaterThan(0);

          for (const item of seccion.items) {
            expect(item.trim()).not.toBe("");
          }
        }
      });

      it("no deja un aviso a medias cuando hay aviso", () => {
        for (const seccion of prep.checklists) {
          if (seccion.notice === null) continue;

          expect(seccion.notice.title.trim()).not.toBe("");
          expect(seccion.notice.body.trim()).not.toBe("");
        }
      });

      it("reserva el tono de advertencia para unas pocas secciones", () => {
        // Si todo grita, nada grita. No es una regla de estilo: es la única
        // manera de que el rojo signifique algo.
        const warns = prep.checklists.filter((s) => s.notice?.tone === "warn");
        expect(warns.length).toBeLessThanOrEqual(
          Math.ceil(prep.checklists.length / 2),
        );
      });

      it("nunca dice qué dejar sin decir con qué reemplazarlo", () => {
        expect(prep.avoid.length).toBeGreaterThan(0);

        for (const fila of prep.avoid) {
          expect(fila.leave.trim()).not.toBe("");
          expect(fila.why.trim()).not.toBe("");
          expect(fila.instead.trim()).not.toBe("");
        }
      });

      it("no repite filas de la tabla, que se indexan por lo que se deja", () => {
        const claves = prep.avoid.map((fila) => fila.leave);
        expect(new Set(claves).size).toBe(claves.length);
      });

      it("responde cada pregunta frecuente y no repite ninguna", () => {
        expect(prep.faq.length).toBeGreaterThan(0);

        for (const entrada of prep.faq) {
          expect(entrada.question.trim()).not.toBe("");
          expect(entrada.answer.trim()).not.toBe("");
          // Una pregunta que no termina en signo de cierre casi siempre es una
          // frase que se coló en el campo equivocado.
          expect(entrada.question.endsWith("?")).toBe(true);
        }

        const preguntas = prep.faq.map((e) => e.question);
        expect(new Set(preguntas).size).toBe(preguntas.length);
      });

      it("no deja vacíos los datos del enchufe, que salen en el resumen", () => {
        expect(prep.plug.types.trim()).not.toBe("");
        expect(prep.plug.voltage.trim()).not.toBe("");
        expect(prep.plug.note.trim()).not.toBe("");
      });

      it("abre con una respuesta corta y con puntos clave", () => {
        expect(prep.quickAnswer.trim()).not.toBe("");
        expect(prep.keyPoints.length).toBeGreaterThan(0);

        for (const punto of prep.keyPoints) {
          expect(punto.trim()).not.toBe("");
        }
      });
    });

    /**
     * Este test falla con el paso del tiempo, y eso es la feature: es el único
     * mecanismo que obliga a releer el tablero informativo. Si algún día molesta,
     * la respuesta es revisar el contenido y mover la fecha — no subir el umbral.
     */
    it("tiene el tablero informativo revisado hace menos de la ventana", () => {
      const revisadoMs = toUtcMillis(parseIsoDate(argentina.factsUpdatedAt));
      const ageDays = (Date.now() - revisadoMs) / MS_PER_DAY;

      expect(ageDays).toBeGreaterThan(-1);
      expect(ageDays).toBeLessThan(GUIDE_FACTS_MAX_AGE_DAYS);
    });
  },
);
