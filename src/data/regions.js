// 33 regiones jugables (31 estados, CDMX y una zona especial insular/fronteriza).
// gx, gy: posición en el cartograma del mapa nacional.
// diff: 1 Baja · 2 Media-Baja · 3 Media · 4 Media-Alta · 5 Alta
// sup: red de proveedores · rhythm: ritmo de comensales · vol: volatilidad de mercancías
// dishes: 'Nombre|insumo:proceso>proceso,insumo:proceso'
import { INGREDIENTS, PROCESSES } from './ingredients.js';

export const DIFF_LABELS = ['', 'Baja', 'Media-Baja', 'Media', 'Media-Alta', 'Alta'];

export const SUPPLIERS = {
  central: { n: 'Central de abasto', factor: 0.96, desc: 'Mercado mayorista con buena variedad y precio estable.' },
  cooperativa: { n: 'Cooperativas locales', factor: 0.93, desc: 'Productores locales baratos pero sensibles a la temporada.' },
  intermediario: { n: 'Intermediarios', factor: 1.1, desc: 'Abasto dependiente de revendedores con sobreprecio logístico.' },
  mixta: { n: 'Proveeduría mixta', factor: 1.0, desc: 'Combinación de rutas marítimas, agrícolas y mayoristas.' },
};

export const RHYTHMS = {
  metro: { n: 'Picos metropolitanos', desc: 'Oleadas intensas en desayuno y comida.' },
  turistico: { n: 'Flujo turístico continuo', desc: 'Afluencia constante a lo largo del turno.' },
  mixto: { n: 'Flujo mixto', desc: 'Un pico a mediodía con flujo moderado el resto del turno.' },
};

const R = (id, n, gx, gy, diff, sup, rhythm, vol, rent, ops, dishes) =>
  ({ id, n, gx, gy, diff, sup, rhythm, vol, rent, ops, dishes });

const RAW = [
  R('BC', 'Baja California', 0, 0, 3, 'mixta', 'turistico', 0.12, 10500, 'Proveeduría mixta (marítima y vinícola). Cadena en frío moderada.', [
    'Tacos de pescado estilo Ensenada|tortilla:asar,pescado:cortar>freir,col:cortar',
    'Ensalada César|lechuga:cortar,pan:asar,queso:cortar',
    'Langosta estilo Puerto Nuevo|langosta:freir,frijol:cocer,tortilla_harina:asar',
  ]),
  R('SON', 'Sonora', 1, 0, 2, 'central', 'mixto', 0.1, 9000, 'Cortes de res de alto costo y tiempos de asador estrictos.', [
    'Carne asada sonorense|res:asar,tortilla_harina:asar,cebolla:cortar',
    'Caldo de queso|papa:cortar>cocer,queso:cortar,chile_verde:asar',
    'Coyotas|harina:hornear,piloncillo:moler',
  ]),
  R('CHIH', 'Chihuahua', 2, 0, 2, 'central', 'mixto', 0.1, 8500, 'Menú de carnes y chiles secos con buena rotación.', [
    'Discada norteña|res:cortar>asar,chorizo:asar,cebolla:cortar',
    'Burritos de chile colorado|res:cocer,chile_seco:moler,tortilla_harina:asar',
    'Chile pasado con queso|chile_verde:asar,queso:cortar,jitomate:cortar',
  ]),
  R('COAH', 'Coahuila', 3, 0, 2, 'central', 'mixto', 0.1, 8000, 'Guisos lentos de cabrito y cerdo; abasto mayorista estable.', [
    'Cabrito en fritada|cabrito:cortar>cocer,chile_seco:moler',
    'Asado de puerco|cerdo:cocer,chile_seco:moler,arroz:cocer',
    'Tamales norteños|masa:moler>cocer,cerdo:cocer,chile_seco:moler',
  ]),
  R('NL', 'Nuevo León', 4, 0, 2, 'central', 'metro', 0.08, 12000, 'Menú centrado en proteínas y cortes. Alto costo unitario, tiempos de parrilla estrictos.', [
    'Cabrito asado|cabrito:asar,tortilla_harina:asar,jitomate:moler',
    'Machaca con huevo|carne_seca:cortar,huevo:asar,tortilla_harina:asar',
    'Cortadillo norteño|res:cortar>cocer,papa:cortar,jitomate:cortar',
  ]),
  R('BCS', 'Baja California Sur', 0, 1, 3, 'intermediario', 'turistico', 0.18, 11500, 'Mariscos frescos traídos por intermediarios con sobreprecio.', [
    'Almejas chocolatas tatemadas|almeja:asar,limon:cortar',
    'Tacos de camarón|camaron:freir,tortilla:asar,col:cortar',
    'Machaca de mantarraya|pescado:cortar>cocer,jitomate:cortar,tortilla_harina:asar',
  ]),
  R('SIN', 'Sinaloa', 1, 1, 3, 'cooperativa', 'mixto', 0.12, 8500, 'Cooperativas pesqueras con precios bajos y temporadas marcadas.', [
    'Aguachile verde|camaron:cortar,limon:cortar,pepino:cortar',
    'Chilorio|cerdo:cocer>cortar,chile_seco:moler,tortilla_harina:asar',
    'Tacos gobernador|camaron:asar,queso:cortar,tortilla:asar',
  ]),
  R('DGO', 'Durango', 2, 1, 3, 'cooperativa', 'mixto', 0.12, 7000, 'Carnes secas y guisos de chile con cooperativas de sierra.', [
    'Caldillo duranguense|carne_seca:cortar>cocer,chile_verde:asar,jitomate:cortar',
    'Gorditas de frijol con queso|masa:asar,frijol:cocer,queso:cortar',
    'Ate con queso|membrillo:cortar,queso:cortar',
  ]),
  R('ZAC', 'Zacatecas', 3, 1, 3, 'cooperativa', 'mixto', 0.12, 7000, 'Moles de boda y antojitos fritos con chile ancho.', [
    'Asado de boda|cerdo:cocer,chile_seco:moler,chocolate:moler',
    'Enchiladas zacatecanas|tortilla:freir,chile_seco:moler,queso:cortar',
    'Tacos envenenados|tortilla:freir,papa:cocer,frijol:cocer',
  ]),
  R('SLP', 'San Luis Potosí', 4, 1, 3, 'central', 'mixto', 0.1, 7500, 'Masas coloreadas con chile y horno huasteco de leña.', [
    'Enchiladas potosinas|masa:asar,chile_seco:moler,queso:cortar',
    'Zacahuil|masa:moler,cerdo:hornear',
    'Tacos rojos huastecos|tortilla:freir,papa:cortar,lechuga:cortar',
  ]),
  R('TAMPS', 'Tamaulipas', 5, 1, 2, 'central', 'mixto', 0.1, 8000, 'Costa y frontera: carne asada y jaiba con buena logística.', [
    'Carne a la tampiqueña|res:asar,frijol:cocer,queso:cortar',
    'Jaibas rellenas|jaiba:cocer,jitomate:cortar,pan:moler',
    'Bocoles|masa:asar,frijol:cocer,queso:cortar',
  ]),
  R('NAY', 'Nayarit', 1, 2, 3, 'cooperativa', 'turistico', 0.14, 7500, 'Pescados a la leña y mariscos de estero.', [
    'Pescado zarandeado|pescado:asar,limon:cortar,arroz:cocer',
    'Tamal de camarón|masa:moler>cocer,camaron:cocer',
    'Ostiones en su concha|ostion:cortar,limon:cortar,chile_seco:moler',
  ]),
  R('JAL', 'Jalisco', 2, 2, 3, 'central', 'metro', 0.1, 11000, 'Metrópoli con picos intensos; guisos de larga cocción.', [
    'Birria de res|res:cocer,chile_seco:moler,cebolla:cortar',
    'Torta ahogada|pan:cortar,cerdo:freir,jitomate:moler',
    'Pozole rojo|maiz_pozolero:cocer,cerdo:cocer,rabano:cortar',
  ]),
  R('AGS', 'Aguascalientes', 3, 2, 2, 'central', 'mixto', 0.08, 7500, 'Cocina de feria sencilla con proveeduría estable.', [
    'Pollo de feria|pollo:cocer>freir,papa:cortar>freir',
    'Enchiladas aguascalentenses|tortilla:freir,chile_seco:moler,queso:cortar',
    'Lechón al horno|cerdo:hornear,papa:cortar',
  ]),
  R('GTO', 'Guanajuato', 4, 2, 3, 'central', 'mixto', 0.1, 8000, 'Enchiladas de varios componentes y antojitos mineros.', [
    'Enchiladas mineras|tortilla:freir,chile_seco:moler,papa:cortar>cocer,queso:cortar',
    'Guacamayas|pan:cortar,chicharron:cortar,jitomate:cortar',
    'Tacos de mineral|tortilla:asar,papa:cocer,chorizo:asar',
  ]),
  R('QRO', 'Querétaro', 5, 2, 2, 'central', 'metro', 0.08, 10000, 'Zona industrial con picos de oficinistas.', [
    'Gorditas de migajas|masa:asar,chicharron:cortar',
    'Ensalada de nopales|nopal:asar,queso:cortar,jitomate:cortar',
    'Enchiladas queretanas|tortilla:freir,chile_seco:moler,queso:cortar',
  ]),
  R('HGO', 'Hidalgo', 6, 2, 4, 'cooperativa', 'mixto', 0.14, 7000, 'Hornos de tierra y pastes de horneado largo.', [
    'Barbacoa de borrego|borrego:hornear,tortilla:asar,cebolla:cortar',
    'Pastes|harina:hornear,papa:cortar>cocer,res:cortar',
    'Ximbó|pollo:hornear,nopal:cortar,chile_seco:moler',
  ]),
  R('COL', 'Colima', 2, 3, 2, 'cooperativa', 'turistico', 0.12, 7500, 'Costa pequeña con cooperativas y turismo estable.', [
    'Sopitos colimenses|masa:freir,res:cortar>cocer,col:cortar',
    'Tatemado de puerco|cerdo:hornear,chile_seco:moler',
    'Ceviche colimense|pescado:cortar,zanahoria:cortar,limon:cortar',
  ]),
  R('MICH', 'Michoacán', 3, 3, 4, 'cooperativa', 'mixto', 0.15, 7500, 'Cocina tradicional de cazo y molienda de maíz fresco.', [
    'Carnitas|cerdo:cocer>freir,tortilla:asar,cebolla:cortar',
    'Corundas|masa:moler>cocer,queso:cortar,jitomate:moler',
    'Uchepos|elote:moler>cocer,queso:cortar',
  ]),
  R('MEX', 'Estado de México', 4, 3, 3, 'central', 'metro', 0.1, 9500, 'Corredor metropolitano con oleadas de comensales.', [
    'Tacos de chorizo verde|chorizo:asar,tortilla:asar,papa:cortar',
    'Quesadillas de flor de calabaza|masa:asar,flor_calabaza:cortar,queso:cortar',
    'Tlacoyos|masa:asar,frijol:cocer,nopal:cortar',
  ]),
  R('CDMX', 'Ciudad de México', 5, 3, 3, 'central', 'metro', 0.08, 14000, 'La renta más cara del país y picos de comida muy intensos.', [
    'Tacos al pastor|cerdo:asar>cortar,tortilla:asar,pina:cortar',
    'Pambazos|pan:freir,papa:cocer,chorizo:asar',
    'Caldo tlalpeño|pollo:cocer,chile_seco:moler,zanahoria:cortar>cocer',
  ]),
  R('TLAX', 'Tlaxcala', 6, 3, 3, 'cooperativa', 'mixto', 0.12, 6500, 'Mixiotes y guisos de pulque con productores locales.', [
    'Mixiote tlaxcalteca|borrego:cocer,chile_seco:moler',
    'Tlatlapas|frijol:moler>cocer,nopal:cortar',
    'Pollo tocatlán|pollo:cocer,chile_seco:moler,zanahoria:cortar',
  ]),
  R('VER', 'Veracruz', 7, 3, 3, 'central', 'mixto', 0.14, 8000, 'Puerto con abasto marino y salsas de jitomate.', [
    'Huachinango a la veracruzana|pescado:cocer,jitomate:cortar,aceituna:cortar',
    'Picadas|masa:asar,chile_seco:moler,queso:cortar',
    'Arroz a la tumbada|arroz:cocer,camaron:cocer,jitomate:moler',
  ]),
  R('GRO', 'Guerrero', 4, 4, 3, 'intermediario', 'turistico', 0.18, 9000, 'Destino de playa con abasto por intermediarios.', [
    'Pozole verde|maiz_pozolero:cocer,pepita:moler,cerdo:cocer',
    'Pescado a la talla|pescado:asar,chile_seco:moler,limon:cortar',
    'Ceviche acapulqueño|pescado:cortar,limon:cortar,jitomate:cortar',
  ]),
  R('MOR', 'Morelos', 5, 4, 3, 'central', 'turistico', 0.1, 8500, 'Turismo de fin de semana con flujo constante.', [
    'Cecina de Yecapixtla|cecina:asar,queso:cortar,nopal:asar',
    'Tacos acorazados|tortilla:asar,arroz:cocer,huevo:freir',
    'Mole verde de pepita|pollo:cocer,pepita:moler,chile_verde:moler',
  ]),
  R('PUE', 'Puebla', 6, 4, 5, 'central', 'metro', 0.12, 9000, 'Recetas barrocas de muchos componentes y molienda intensiva.', [
    'Chiles en nogada|chile_poblano:asar,cerdo:cortar>cocer,nuez:moler,granada:cortar',
    'Mole poblano|pollo:cocer,chile_seco:asar>moler,ajonjoli:asar',
    'Chalupas poblanas|tortilla:freir,cerdo:cocer>cortar,tomate_verde:moler',
  ]),
  R('TAB', 'Tabasco', 8, 4, 3, 'intermediario', 'mixto', 0.16, 8000, 'Pesca de río y plátano; intermediarios encarecen la carne.', [
    'Pejelagarto asado|pejelagarto:asar,limon:cortar',
    'Puchero tabasqueño|res:cocer,platano:cortar,zanahoria:cortar>cocer',
    'Plátanos fritos con queso|platano:freir,queso:cortar',
  ]),
  R('CAMP', 'Campeche', 9, 4, 3, 'intermediario', 'turistico', 0.16, 7500, 'Mariscos del Golfo con rutas logísticas largas.', [
    'Pan de cazón|pescado:cocer>cortar,tortilla:asar,frijol:cocer',
    'Coctel de camarón|camaron:cocer,jitomate:moler,aguacate:cortar',
    'Pámpano en escabeche|pescado:freir,cebolla:cortar,chile_verde:asar',
  ]),
  R('YUC', 'Yucatán', 10, 4, 4, 'cooperativa', 'turistico', 0.15, 9000, 'Procesos largos de marinado y horneado. Especias regionales con baja rotación.', [
    'Cochinita pibil|cerdo:hornear,achiote:moler,cebolla_morada:cortar',
    'Panuchos de pavo|tortilla:freir,frijol:cocer,pavo:hornear>cortar',
    'Sopa de lima|pollo:cocer,lima:cortar,tortilla:freir',
  ]),
  R('ISL', 'Zona Especial Insular y Fronteriza', 0, 4, 4, 'intermediario', 'turistico', 0.25, 12000, 'Islas del Pacífico y franja fronteriza: todo llega por barco o aduana.', [
    'Caldo de pescado isleño|pescado:cocer,jitomate:cortar,cebolla:cortar',
    'Tostadas de mariscos|tortilla:freir,camaron:cortar,aguacate:cortar',
    'Tacos de langosta|langosta:asar,tortilla_harina:asar',
  ]),
  R('OAX', 'Oaxaca', 6, 5, 5, 'cooperativa', 'turistico', 0.22, 8000, 'Elaboración artesanal en comal y moliendas complejas. Insumos muy volátiles.', [
    'Mole negro tradicional|pollo:cocer,chile_seco:asar>moler,chocolate:moler',
    'Tlayuda con tasajo|masa:asar,tasajo:asar,frijol:cocer>moler,quesillo:cortar',
    'Chiles de agua rellenos|chile_agua:asar,quesillo:cortar,jitomate:asar>moler',
  ]),
  R('CHIS', 'Chiapas', 8, 5, 4, 'intermediario', 'mixto', 0.2, 7000, 'Selva y montaña: tamales de hoja y hornos tradicionales.', [
    'Tamales de chipilín|masa:moler>cocer,chipilin:cortar',
    'Cochito al horno|cerdo:hornear,chile_seco:moler',
    'Sopa de pan|pan:cortar,pollo:cocer,platano:freir',
  ]),
  R('QROO', 'Quintana Roo', 10, 5, 3, 'intermediario', 'turistico', 0.16, 13000, 'Corredor turístico de renta alta y demanda constante.', [
    'Tikin xic|pescado:asar,achiote:moler,limon:cortar',
    'Ceviche caribeño|camaron:cortar,limon:cortar,pepino:cortar',
    'Tacos de cochinita|cerdo:hornear,tortilla:asar,cebolla_morada:cortar',
  ]),
];

function parseDish(str, regionId, idx) {
  const [n, comps] = str.split('|');
  const c = comps.split(',').map((part) => {
    const [ing, steps] = part.split(':');
    if (!INGREDIENTS[ing]) throw new Error(`Insumo desconocido ${ing} en ${regionId}`);
    const s = steps.split('>');
    for (const p of s) if (!PROCESSES[p]) throw new Error(`Proceso desconocido ${p} en ${regionId}`);
    return { ing, steps: s };
  });
  return { id: `${regionId}-${idx}`, n, c };
}

export const REGIONS = RAW.map((r) => ({ ...r, dishes: r.dishes.map((d, i) => parseDish(d, r.id, i)) }));
export const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export function regionIngredients(region) {
  const set = [];
  for (const d of region.dishes) for (const c of d.c) if (!set.includes(c.ing)) set.push(c.ing);
  return set;
}

export const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const FESTIVE = ['Día de Reyes', 'La Candelaria', 'Vacaciones de primavera', 'Semana Santa', 'Día de las Madres', 'Día del Padre',
  'Vacaciones de verano', 'Fiesta patronal', 'Fiestas Patrias', 'Feria regional', 'Día de Muertos', 'Posadas navideñas'];
