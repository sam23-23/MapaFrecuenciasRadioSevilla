import type { RawStation } from '../types/fm';

export interface CentroidEntry {
  lat: number;
  lon: number;
  label: string;
}

/**
 * Diccionario interno de centroides aproximados para centros emisores y municipios
 * de la provincia de Sevilla cuando el registro original carece de lat/lon.
 */
export const CENTRO_EMISOR_CENTROIDS: Record<string, CentroidEntry> = {
  'estepa|becerrero': {
    lat: 37.2747,
    lon: -4.8744,
    label: 'Sierra de Becerrero (Estepa)',
  },
  'sevilla|pino montano': {
    lat: 37.4231,
    lon: -5.9838,
    label: 'Pino Montano (Sevilla)',
  },
  'sevilla|av. garcia morato': {
    lat: 37.3726,
    lon: -6.0041,
    label: 'Av. García Morato (Sevilla)',
  },
  'sevilla|estadio benito villamarin': {
    lat: 37.3565,
    lon: -5.9817,
    label: 'Estadio Benito Villamarín (Sevilla)',
  },
  'sevilla|ceip adriano del valle': {
    lat: 37.3746,
    lon: -5.9522,
    label: 'CEIP Adriano del Valle (Sevilla)',
  },
  'sevilla|ceip andalucia': {
    lat: 37.3679,
    lon: -5.9631,
    label: 'CEIP Andalucía (Sevilla)',
  },
  'sevilla|ies triana': {
    lat: 37.3806,
    lon: -6.0079,
    label: 'IES Triana (Sevilla)',
  },
  'dos hermanas|montequinto': {
    lat: 37.3364,
    lon: -5.9369,
    label: 'Montequinto (Dos Hermanas)',
  },
};

export const MUNICIPIO_CENTROIDS: Record<string, CentroidEntry> = {
  aguadulce: { lat: 37.2528, lon: -4.9912, label: 'Aguadulce' },
  alanis: { lat: 38.0375, lon: -5.7147, label: 'Alanís' },
  'alcala de guadaira': { lat: 37.3381, lon: -5.8406, label: 'Alcalá de Guadaíra' },
  'alcala del rio': { lat: 37.5186, lon: -5.9781, label: 'Alcalá del Río' },
  'almaden de la plata': { lat: 37.8736, lon: -6.0772, label: 'Almadén de la Plata' },
  arahal: { lat: 37.2625, lon: -5.5453, label: 'Arahal' },
  aznalcollar: { lat: 37.5181, lon: -6.2692, label: 'Aznalcóllar' },
  bollullos: { lat: 37.3397, lon: -6.1369, label: 'Bollullos de la Mitación' },
  bormujos: { lat: 37.3725, lon: -6.0736, label: 'Bormujos' },
  brenes: { lat: 37.5503, lon: -5.8731, label: 'Brenes' },
  camas: { lat: 37.4022, lon: -6.0336, label: 'Camas' },
  'canada rosal': { lat: 37.0986, lon: -5.2108, label: 'Cañada Rosal' },
  cantillana: { lat: 37.6086, lon: -5.8261, label: 'Cantillana' },
  carmona: { lat: 37.4711, lon: -5.6419, label: 'Carmona' },
  casariche: { lat: 37.2939, lon: -4.7592, label: 'Casariche' },
  'castilblanco de los arroyos': {
    lat: 37.6747,
    lon: -5.99,
    label: 'Castilblanco de los Arroyos',
  },
  'castilleja de la cuesta': {
    lat: 37.3865,
    lon: -6.0531,
    label: 'Castilleja de la Cuesta',
  },
  'cazalla de la sierra': {
    lat: 37.9317,
    lon: -5.7597,
    label: 'Cazalla de la Sierra',
  },
  constantina: { lat: 37.8714, lon: -5.6172, label: 'Constantina' },
  'coria del rio': { lat: 37.2875, lon: -6.0533, label: 'Coria del Río' },
  'dos hermanas': { lat: 37.2829, lon: -5.9209, label: 'Dos Hermanas' },
  ecija: { lat: 37.5416, lon: -5.0825, label: 'Écija' },
  'el coronil': { lat: 37.0814, lon: -5.6344, label: 'El Coronil' },
  'el cuervo de sevilla': {
    lat: 36.8519,
    lon: -6.0428,
    label: 'El Cuervo de Sevilla',
  },
  'el ronquillo': { lat: 37.725, lon: -6.1786, label: 'El Ronquillo' },
  'el saucejo': { lat: 37.0711, lon: -5.0958, label: 'El Saucejo' },
  'el viso del alcor': { lat: 37.3879, lon: -5.7192, label: 'El Viso del Alcor' },
  espartinas: { lat: 37.3808, lon: -6.1264, label: 'Espartinas' },
  estepa: { lat: 37.2918, lon: -4.8777, label: 'Estepa' },
  'fuentes de andalucia': {
    lat: 37.4625,
    lon: -5.3478,
    label: 'Fuentes de Andalucía',
  },
  gelves: { lat: 37.3372, lon: -6.0297, label: 'Gelves' },
  gerena: { lat: 37.5247, lon: -6.1619, label: 'Gerena' },
  gines: { lat: 37.3872, lon: -6.0781, label: 'Gines' },
  guadalcanal: { lat: 38.0919, lon: -5.8199, label: 'Guadalcanal' },
  guillena: { lat: 37.5392, lon: -6.0525, label: 'Guillena' },
  herrera: { lat: 37.3667, lon: -4.835, label: 'Herrera' },
  'isla mayor': { lat: 37.1242, lon: -6.1681, label: 'Isla Mayor' },
  'la algaba': { lat: 37.4608, lon: -6.0133, label: 'La Algaba' },
  'la puebla de cazalla': {
    lat: 37.2233,
    lon: -5.3117,
    label: 'La Puebla de Cazalla',
  },
  'la puebla de los infantes': {
    lat: 37.7825,
    lon: -5.3864,
    label: 'La Puebla de los Infantes',
  },
  'la puebla del rio': { lat: 37.2689, lon: -6.0611, label: 'La Puebla del Río' },
  'la rinconada': { lat: 37.4875, lon: -5.9789, label: 'La Rinconada' },
  'la roda de andalucia': {
    lat: 37.2022,
    lon: -4.7822,
    label: 'La Roda de Andalucía',
  },
  'las cabezas de san juan': {
    lat: 36.9803,
    lon: -5.9364,
    label: 'Las Cabezas de San Juan',
  },
  'las navas de la concepcion': {
    lat: 37.9333,
    lon: -5.465,
    label: 'Las Navas de la Concepción',
  },
  lebrija: { lat: 36.9208, lon: -6.0778, label: 'Lebrija' },
  'lora del rio': { lat: 37.6569, lon: -5.5292, label: 'Lora del Río' },
  'los palacios y villafranca': {
    lat: 37.1608,
    lon: -5.925,
    label: 'Los Palacios y Villafranca',
  },
  'mairena del alcor': { lat: 37.3717, lon: -5.7614, label: 'Mairena del Alcor' },
  'mairena del aljarafe': {
    lat: 37.3431,
    lon: -6.0653,
    label: 'Mairena del Aljarafe',
  },
  marchena: { lat: 37.3292, lon: -5.4178, label: 'Marchena' },
  montellano: { lat: 36.9953, lon: -5.5708, label: 'Montellano' },
  'moron de la frontera': {
    lat: 37.1206,
    lon: -5.4536,
    label: 'Morón de la Frontera',
  },
  olivares: { lat: 37.4194, lon: -6.1556, label: 'Olivares' },
  osuna: { lat: 37.2367, lon: -5.1031, label: 'Osuna' },
  palomares: { lat: 37.3228, lon: -6.0581, label: 'Palomares del Río' },
  paradas: { lat: 37.2897, lon: -5.4961, label: 'Paradas' },
  pilas: { lat: 37.3025, lon: -6.3017, label: 'Pilas' },
  salteras: { lat: 37.4186, lon: -6.1117, label: 'Salteras' },
  'san juan de aznalfarache': {
    lat: 37.3647,
    lon: -6.0264,
    label: 'San Juan de Aznalfarache',
  },
  'sanlucar la mayor': { lat: 37.3861, lon: -6.1978, label: 'Sanlúcar la Mayor' },
  santiponce: { lat: 37.4383, lon: -6.0389, label: 'Santiponce' },
  sevilla: { lat: 37.3891, lon: -5.9845, label: 'Sevilla' },
  tocina: { lat: 37.6108, lon: -5.7336, label: 'Tocina' },
  tomares: { lat: 37.3739, lon: -6.0525, label: 'Tomares' },
  utrera: { lat: 37.1856, lon: -5.7811, label: 'Utrera' },
  'valencina de la concepcion': {
    lat: 37.4161,
    lon: -6.0731,
    label: 'Valencina de la Concepción',
  },
  'villanueva del rio y minas': {
    lat: 37.6536,
    lon: -5.7072,
    label: 'Villanueva del Río y Minas',
  },
};

export const SEVILLA_FALLBACK_CENTER: CentroidEntry = {
  lat: 37.3891,
  lon: -5.9845,
  label: 'Sevilla (centro provincia)',
};

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function resolveStationCentroid(
  station: Pick<RawStation, 'municipio' | 'centro_emisor'>
): CentroidEntry {
  const munKey = normalizeText(station.municipio || '');
  const centroKey = normalizeText(station.centro_emisor || '');

  if (centroKey) {
    const exactKey = `${munKey}|${centroKey}`;
    if (CENTRO_EMISOR_CENTROIDS[exactKey]) {
      return CENTRO_EMISOR_CENTROIDS[exactKey];
    }
    for (const [key, entry] of Object.entries(CENTRO_EMISOR_CENTROIDS)) {
      const [, cName] = key.split('|');
      if (centroKey.includes(cName)) {
        return entry;
      }
    }
  }

  if (MUNICIPIO_CENTROIDS[munKey]) {
    return MUNICIPIO_CENTROIDS[munKey];
  }

  for (const [key, entry] of Object.entries(MUNICIPIO_CENTROIDS)) {
    if (munKey.includes(key) || key.includes(munKey)) {
      return entry;
    }
  }

  return {
    ...SEVILLA_FALLBACK_CENTER,
    label: `${station.municipio || 'Sevilla'} (aproximado)`,
  };
}
