import type {
  FrequencyCandidateResult,
  GeoPoint,
  InterferenceNote,
  PointInspectionResult,
  RawStation,
  ResolvedStation,
  RouteData,
  RouteSamplePoint,
  StationType,
  StationTypeStyle,
} from '../types/fm';
import {
  MUNICIPIO_CENTROIDS,
  normalizeText,
  resolveStationCentroid,
} from './centroids';

export const FM_MIN_TENTHS = 875; // 87.5 MHz
export const FM_MAX_TENTHS = 1080; // 108.0 MHz

export const STATION_TYPE_STYLES: Record<StationType, StationTypeStyle> = {
  'Alta potencia / Regional': {
    type: 'Alta potencia / Regional',
    shortLabel: 'Alta potencia',
    color: '#DC2626',
    fillOpacity: 0.014,
    strokeOpacity: 0.24,
    exactPenalty: 1.0,
    adj01Penalty: 0.52,
    adj02Penalty: 0.2,
  },
  'Comarcal / Media potencia': {
    type: 'Comarcal / Media potencia',
    shortLabel: 'Comarcal',
    color: '#D97706',
    fillOpacity: 0.018,
    strokeOpacity: 0.28,
    exactPenalty: 0.86,
    adj01Penalty: 0.34,
    adj02Penalty: 0.11,
  },
  'Local / Municipal': {
    type: 'Local / Municipal',
    shortLabel: 'Local',
    color: '#0284C7',
    fillOpacity: 0.025,
    strokeOpacity: 0.34,
    exactPenalty: 0.7,
    adj01Penalty: 0.2,
    adj02Penalty: 0.05,
  },
};

export const ALL_STATION_TYPES: StationType[] = [
  'Alta potencia / Regional',
  'Comarcal / Media potencia',
  'Local / Municipal',
];

export function formatFreq(freq: number): string {
  return freq.toFixed(1);
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Encuentra el municipio de la provincia de Sevilla más cercano a un punto.
 */
export function findNearestMunicipality(
  lat: number,
  lon: number
): { label: string; distanceKm: number } {
  let bestLabel = 'Provincia de Sevilla';
  let bestDist = Infinity;

  for (const entry of Object.values(MUNICIPIO_CENTROIDS)) {
    const d = haversineKm(lat, lon, entry.lat, entry.lon);
    if (d < bestDist) {
      bestDist = d;
      bestLabel = entry.label;
    }
  }

  return { label: bestLabel, distanceKm: bestDist };
}

/**
 * Resuelve coordenadas nulas usando el diccionario interno y aplica un pequeño
 * desplazamiento en espiral determinista para emisoras que comparten coordenadas exactas,
 * preservando resolvedLat/resolvedLon reales para círculos de cobertura y cálculos RF.
 */
export function resolveStations(rawStations: RawStation[]): ResolvedStation[] {
  const preliminary = rawStations.map((station) => {
    const hasCoords =
      typeof station.lat === 'number' &&
      Number.isFinite(station.lat) &&
      typeof station.lon === 'number' &&
      Number.isFinite(station.lon);

    if (hasCoords) {
      return {
        ...station,
        resolvedLat: station.lat as number,
        resolvedLon: station.lon as number,
        displayLat: station.lat as number,
        displayLon: station.lon as number,
        isApproximate: false,
        approximateLabel: null,
        isColocated: false,
        colocatedCount: 1,
      };
    }

    const centroid = resolveStationCentroid(station);
    return {
      ...station,
      resolvedLat: centroid.lat,
      resolvedLon: centroid.lon,
      displayLat: centroid.lat,
      displayLon: centroid.lon,
      isApproximate: true,
      approximateLabel: centroid.label,
      isColocated: false,
      colocatedCount: 1,
    };
  });

  // Agrupación determinista por coordenadas exactas redondeadas a 5 decimales (~1 m)
  const groups = new Map<string, ResolvedStation[]>();
  for (const item of preliminary) {
    const key = `${item.resolvedLat.toFixed(5)},${item.resolvedLon.toFixed(5)}`;
    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      groups.set(key, [item]);
    }
  }

  for (const bucket of groups.values()) {
    if (bucket.length <= 1) continue;
    // Orden estable por frecuencia para que el abanico no cambie entre renders
    bucket.sort(
      (a, b) => a.frecuencia_mhz - b.frecuencia_mhz || a.id.localeCompare(b.id)
    );
    const cosLat = Math.max(
      0.2,
      Math.cos((bucket[0].resolvedLat * Math.PI) / 180)
    );
    for (let i = 0; i < bucket.length; i++) {
      const st = bucket[i];
      st.isColocated = true;
      st.colocatedCount = bucket.length;

      // Espiral de Arquímedes legible (~0.45–1.5 km según cantidad) para evitar solapes al pulsar
      const ring = Math.floor(i / 8);
      const indexInRing = i % 8;
      const countInRing = Math.min(8, bucket.length - ring * 8);
      const angle =
        (indexInRing / Math.max(1, countInRing)) * Math.PI * 2 + ring * 0.42;
      const radiusDeg = 0.0042 + ring * 0.0038;
      st.displayLat = st.resolvedLat + Math.sin(angle) * radiusDeg;
      st.displayLon = st.resolvedLon + (Math.cos(angle) * radiusDeg) / cosLat;
    }
  }

  return preliminary;
}

/**
 * Muestrea una polilínea cada ~stepKm kilómetros (incluyendo origen y destino).
 */
export function sampleRoutePoints(
  polyline: [number, number][],
  stepKm = 2
): { samples: RouteSamplePoint[]; totalDistanceKm: number } {
  if (polyline.length === 0) {
    return { samples: [], totalDistanceKm: 0 };
  }
  if (polyline.length === 1) {
    return {
      samples: [{ lat: polyline[0][0], lon: polyline[0][1], distanceFromStartKm: 0 }],
      totalDistanceKm: 0,
    };
  }

  const samples: RouteSamplePoint[] = [
    { lat: polyline[0][0], lon: polyline[0][1], distanceFromStartKm: 0 },
  ];

  let totalDistance = 0;
  let nextSampleDist = stepKm;

  for (let i = 1; i < polyline.length; i++) {
    const [lat1, lon1] = polyline[i - 1];
    const [lat2, lon2] = polyline[i];
    const segLen = haversineKm(lat1, lon1, lat2, lon2);
    if (segLen <= 0.0001) continue;

    while (totalDistance + segLen >= nextSampleDist) {
      const t = (nextSampleDist - totalDistance) / segLen;
      samples.push({
        lat: lat1 + (lat2 - lat1) * t,
        lon: lon1 + (lon2 - lon1) * t,
        distanceFromStartKm: Number(nextSampleDist.toFixed(2)),
      });
      nextSampleDist += stepKm;
    }

    totalDistance += segLen;
  }

  const last = polyline[polyline.length - 1];
  const lastSample = samples[samples.length - 1];
  if (haversineKm(lastSample.lat, lastSample.lon, last[0], last[1]) > 0.15) {
    samples.push({
      lat: last[0],
      lon: last[1],
      distanceFromStartKm: Number(totalDistance.toFixed(2)),
    });
  }

  return { samples, totalDistanceKm: Number(totalDistance.toFixed(2)) };
}

export function buildStraightLineRoute(
  origin: GeoPoint,
  destination: GeoPoint,
  warningMessage: string,
  stepKm = 2
): RouteData {
  const polyline: [number, number][] = [
    [origin.lat, origin.lon],
    [destination.lat, destination.lon],
  ];
  const { samples, totalDistanceKm } = sampleRoutePoints(polyline, stepKm);
  return {
    origin,
    destination,
    polyline,
    samples,
    totalDistanceKm,
    durationMin: null,
    isFallbackStraightLine: true,
    warningMessage,
  };
}

interface RiskEvaluation {
  risk: number;
  dominantType: 'exacta' | 'adyacente' | 'nota' | 'libre';
  dominantLabel: string;
  hitStations: Array<{
    station: ResolvedStation;
    diffTenths: number;
    risk: number;
  }>;
  hitNotes: Array<{
    note: InterferenceNote;
    risk: number;
  }>;
}

/**
 * Calcula el riesgo combinado de interferencia para una frecuencia (en décimas de MHz)
 * en una coordenada geográfica concreta.
 */
function evaluatePointFrequencyRisk(
  lat: number,
  lon: number,
  freqTenths: number,
  stations: ResolvedStation[],
  notes: InterferenceNote[]
): RiskEvaluation {
  let surviveProb = 1;
  let dominantRisk = 0;
  let dominantType: 'exacta' | 'adyacente' | 'nota' | 'libre' = 'libre';
  let dominantLabel = 'Sin emisoras cercanas';
  const hitStations: RiskEvaluation['hitStations'] = [];
  const hitNotes: RiskEvaluation['hitNotes'] = [];

  for (const st of stations) {
    const stTenths = Math.round(st.frecuencia_mhz * 10);
    const diff = Math.abs(freqTenths - stTenths);
    if (diff > 2) continue;

    const style =
      STATION_TYPE_STYLES[st.tipo] ?? STATION_TYPE_STYLES['Local / Municipal'];
    const radius = Math.max(1, st.radio_estimado_km);
    const dist = haversineKm(lat, lon, st.resolvedLat, st.resolvedLon);

    let localRisk = 0;
    let kind: 'exacta' | 'adyacente' = 'exacta';

    if (diff === 0) {
      if (dist <= radius) {
        const proximity = 1 - dist / radius;
        localRisk = style.exactPenalty * (0.72 + 0.28 * proximity);
        kind = 'exacta';
      }
    } else if (diff === 1) {
      const effectiveRadius = radius * 0.96;
      if (dist <= effectiveRadius) {
        const proximity = 1 - dist / effectiveRadius;
        localRisk = style.adj01Penalty * (0.58 + 0.42 * proximity);
        kind = 'adyacente';
      }
    } else if (diff === 2) {
      const effectiveRadius = radius * 0.85;
      if (dist <= effectiveRadius) {
        const proximity = 1 - dist / effectiveRadius;
        localRisk = style.adj02Penalty * (0.45 + 0.55 * proximity);
        kind = 'adyacente';
      }
    }

    if (localRisk > 0) {
      surviveProb *= 1 - Math.min(0.999, localRisk);
      hitStations.push({ station: st, diffTenths: diff, risk: localRisk });
      if (localRisk > dominantRisk) {
        dominantRisk = localRisk;
        dominantType = kind;
        const suffix =
          diff === 0
            ? 'coincidencia exacta'
            : `adyacente ±0.${diff} MHz`;
        dominantLabel = `${st.emisora} ${formatFreq(st.frecuencia_mhz)} (${suffix})`;
      }
    }
  }

  for (const note of notes) {
    const noteTenths = Math.round(note.frecuencia_mhz * 10);
    const diff = Math.abs(freqTenths - noteTenths);
    if (diff > 1) continue;

    let noteRisk = 0;
    if (note.lat !== null && note.lon !== null) {
      const dist = haversineKm(lat, lon, note.lat, note.lon);
      if (diff === 0 && dist <= 12) {
        noteRisk = 0.85 * (0.65 + 0.35 * (1 - dist / 12));
      } else if (diff === 1 && dist <= 8) {
        noteRisk = 0.35 * (0.55 + 0.45 * (1 - dist / 8));
      }
    } else {
      // Nota sin coordenadas concretas: penalización preventiva global en la ruta
      noteRisk = diff === 0 ? 0.45 : 0.16;
    }

    if (noteRisk > 0) {
      surviveProb *= 1 - Math.min(0.99, noteRisk);
      hitNotes.push({ note, risk: noteRisk });
      if (noteRisk > dominantRisk) {
        dominantRisk = noteRisk;
        dominantType = 'nota';
        const shortText =
          note.texto.length > 42 ? `${note.texto.slice(0, 42)}…` : note.texto;
        dominantLabel = `Nota personal: "${shortText}"`;
      }
    }
  }

  return {
    risk: Math.min(1, Math.max(0, 1 - surviveProb)),
    dominantType,
    dominantLabel,
    hitStations,
    hitNotes,
  };
}

export interface AnalyzeOptions {
  minFreq?: number;
  maxFreq?: number;
  topN?: number;
}

/**
 * Evalúa cada frecuencia candidata entre 87.5 y 108.0 MHz (paso 0.1) a lo largo de
 * los puntos muestreados de una ruta y devuelve las Top N más limpias.
 */
export function analyzeRouteFrequencies(
  samples: RouteSamplePoint[],
  stations: ResolvedStation[],
  notes: InterferenceNote[],
  options: AnalyzeOptions = {}
): FrequencyCandidateResult[] {
  if (samples.length === 0) return [];

  const minTenths = Math.max(
    FM_MIN_TENTHS,
    Math.round((options.minFreq ?? 87.5) * 10)
  );
  const maxTenths = Math.min(
    FM_MAX_TENTHS,
    Math.round((options.maxFreq ?? 108.0) * 10)
  );
  const topN = options.topN ?? 5;

  // Caché rápida de municipio más cercano por índice de muestra
  const sampleZones = samples.map((pt) => findNearestMunicipality(pt.lat, pt.lon).label);

  const candidates: FrequencyCandidateResult[] = [];

  for (let fTenths = minTenths; fTenths <= maxTenths; fTenths++) {
    let sumRisk = 0;
    let maxRisk = -1;
    let affectedCount = 0;
    let worstSampleIdx = 0;
    let worstEval: RiskEvaluation | null = null;

    const impactedStationsMap = new Map<
      string,
      FrequencyCandidateResult['impactoEstaciones'][number]
    >();
    const impactedNotesMap = new Map<
      string,
      FrequencyCandidateResult['impactoNotas'][number]
    >();

    for (let i = 0; i < samples.length; i++) {
      const pt = samples[i];
      const ev = evaluatePointFrequencyRisk(
        pt.lat,
        pt.lon,
        fTenths,
        stations,
        notes
      );

      sumRisk += ev.risk;
      if (ev.risk > 0.08) {
        affectedCount++;
      }
      if (ev.risk > maxRisk) {
        maxRisk = ev.risk;
        worstSampleIdx = i;
        worstEval = ev;
      }

      for (const h of ev.hitStations) {
        if (!impactedStationsMap.has(h.station.id)) {
          impactedStationsMap.set(h.station.id, {
            stationId: h.station.id,
            emisora: h.station.emisora,
            frecuencia_mhz: h.station.frecuencia_mhz,
            tipo: h.station.tipo,
            diferenciaMhz: Number((h.diffTenths / 10).toFixed(1)),
            municipio: h.station.municipio,
          });
        }
      }

      for (const hn of ev.hitNotes) {
        if (!impactedNotesMap.has(hn.note.id)) {
          impactedNotesMap.set(hn.note.id, {
            noteId: hn.note.id,
            texto: hn.note.texto,
            frecuencia_mhz: hn.note.frecuencia_mhz,
          });
        }
      }
    }

    const avgRisk = sumRisk / samples.length;
    const effectiveMaxRisk = Math.max(0, maxRisk);
    const combinedRisk = 0.62 * avgRisk + 0.38 * effectiveMaxRisk;
    const limpiezaPct = Math.max(
      0,
      Math.min(100, Math.round((1 - combinedRisk) * 1000) / 10)
    );

    const worstPt = samples[worstSampleIdx];
    const hasRisk = effectiveMaxRisk > 0.03;

    candidates.push({
      frecuencia_mhz: Number((fTenths / 10).toFixed(1)),
      limpiezaPct,
      riesgoMaximo: Number(effectiveMaxRisk.toFixed(3)),
      riesgoMedio: Number(avgRisk.toFixed(3)),
      puntosAfectados: affectedCount,
      totalPuntos: samples.length,
      zonaRiesgo: hasRisk ? sampleZones[worstSampleIdx] : 'Toda la ruta despejada',
      causaRiesgo:
        hasRisk && worstEval ? worstEval.dominantLabel : 'Sin interferencias detectadas',
      tipoRiesgo: hasRisk && worstEval ? worstEval.dominantType : 'libre',
      puntoRiesgo: hasRisk ? { lat: worstPt.lat, lon: worstPt.lon } : null,
      impactoEstaciones: [...impactedStationsMap.values()],
      impactoNotas: [...impactedNotesMap.values()],
    });
  }

  candidates.sort((a, b) => {
    if (b.limpiezaPct !== a.limpiezaPct) return b.limpiezaPct - a.limpiezaPct;
    if (a.riesgoMaximo !== b.riesgoMaximo) return a.riesgoMaximo - b.riesgoMaximo;
    if (a.puntosAfectados !== b.puntosAfectados) {
      return a.puntosAfectados - b.puntosAfectados;
    }
    return a.frecuencia_mhz - b.frecuencia_mhz;
  });

  return candidates.slice(0, topN);
}

/**
 * Inspecciona un punto libre del mapa devolviendo municipio aproximado,
 * emisoras ocupadas (dentro de su radio_estimado_km), notas cercanas y mejores frecuencias libres.
 */
export function inspectMapPoint(
  lat: number,
  lon: number,
  stations: ResolvedStation[],
  notes: InterferenceNote[]
): PointInspectionResult {
  const nearest = findNearestMunicipality(lat, lon);

  const occupied: PointInspectionResult['occupied'] = [];
  const occupiedFreqSet = new Set<number>();

  for (const st of stations) {
    const dist = haversineKm(lat, lon, st.resolvedLat, st.resolvedLon);
    if (dist <= st.radio_estimado_km) {
      occupied.push({
        station: st,
        distanceKm: Number(dist.toFixed(1)),
        isExact: true,
      });
      occupiedFreqSet.add(Math.round(st.frecuencia_mhz * 10));
    }
  }

  occupied.sort(
    (a, b) =>
      a.station.frecuencia_mhz - b.station.frecuencia_mhz ||
      a.distanceKm - b.distanceKm
  );

  const scored: Array<{
    frecuencia_mhz: number;
    limpiezaPct: number;
    causa: string;
  }> = [];

  for (let fTenths = FM_MIN_TENTHS; fTenths <= FM_MAX_TENTHS; fTenths++) {
    const ev = evaluatePointFrequencyRisk(lat, lon, fTenths, stations, notes);
    scored.push({
      frecuencia_mhz: Number((fTenths / 10).toFixed(1)),
      limpiezaPct: Math.round((1 - ev.risk) * 1000) / 10,
      causa: ev.dominantLabel,
    });
  }

  scored.sort(
    (a, b) =>
      b.limpiezaPct - a.limpiezaPct || a.frecuencia_mhz - b.frecuencia_mhz
  );

  const totalCandidates = FM_MAX_TENTHS - FM_MIN_TENTHS + 1;
  const freeCount = totalCandidates - occupiedFreqSet.size;

  const nearbyNotes = notes
    .filter((n) => n.lat !== null && n.lon !== null)
    .map((note) => ({
      note,
      distanceKm: Number(
        haversineKm(lat, lon, note.lat as number, note.lon as number).toFixed(1)
      ),
    }))
    .filter((item) => item.distanceKm <= 15)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return {
    lat,
    lon,
    zona: nearest.label,
    distanciaCentroKm: Number(nearest.distanceKm.toFixed(1)),
    occupied,
    cleanestFrequencies: scored.slice(0, 8),
    freeCount,
    occupiedFreqCount: occupiedFreqSet.size,
    nearbyNotes,
  };
}

export function filterStations(
  stations: ResolvedStation[],
  params: {
    minFreq: number;
    maxFreq: number;
    enabledTypes: Record<StationType, boolean>;
    searchQuery: string;
  }
): ResolvedStation[] {
  const q = normalizeText(params.searchQuery);
  const minT = Math.round(params.minFreq * 10);
  const maxT = Math.round(params.maxFreq * 10);

  return stations.filter((st) => {
    const fT = Math.round(st.frecuencia_mhz * 10);
    if (fT < minT || fT > maxT) return false;
    if (!params.enabledTypes[st.tipo]) return false;
    if (q) {
      const hay = normalizeText(
        `${st.emisora} ${st.municipio} ${st.centro_emisor ?? ''} ${st.frecuencia_mhz.toFixed(1)}`
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function normalizeStationType(raw: unknown): StationType {
  if (typeof raw !== 'string') return 'Local / Municipal';
  const low = normalizeText(raw);
  if (low.includes('alta') || low.includes('regional')) {
    return 'Alta potencia / Regional';
  }
  if (low.includes('comarcal') || low.includes('media')) {
    return 'Comarcal / Media potencia';
  }
  return 'Local / Municipal';
}

export function parseStationsJson(
  text: string
): { stations?: RawStation[]; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'El contenido no es un JSON válido. Revisa comas y comillas.' };
  }

  if (!Array.isArray(parsed)) {
    return {
      error: 'El archivo debe ser un array JSON de emisoras ([ { ... }, ... ]).',
    };
  }
  if (parsed.length === 0) {
    return { error: 'El array JSON está vacío.' };
  }

  const out: RawStation[] = [];
  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i];
    if (!item || typeof item !== 'object') {
      return { error: `El elemento #${i + 1} no es un objeto válido.` };
    }
    const obj = item as Record<string, unknown>;
    const freq = Number(obj.frecuencia_mhz);
    if (!Number.isFinite(freq) || freq < 87.0 || freq > 108.5) {
      return {
        error: `El registro #${i + 1} tiene una frecuencia_mhz inválida (${String(obj.frecuencia_mhz)}).`,
      };
    }
    if (typeof obj.emisora !== 'string' || !obj.emisora.trim()) {
      return { error: `El registro #${i + 1} no contiene el campo "emisora".` };
    }
    if (typeof obj.municipio !== 'string' || !obj.municipio.trim()) {
      return { error: `El registro #${i + 1} no contiene el campo "municipio".` };
    }
    const radio = Number(obj.radio_estimado_km);
    const lat =
      obj.lat === null || obj.lat === undefined || obj.lat === ''
        ? null
        : Number(obj.lat);
    const lon =
      obj.lon === null || obj.lon === undefined || obj.lon === ''
        ? null
        : Number(obj.lon);
    const erp =
      obj.potencia_erp_kw === null ||
      obj.potencia_erp_kw === undefined ||
      obj.potencia_erp_kw === ''
        ? null
        : Number(obj.potencia_erp_kw);

    out.push({
      id:
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim()
          : `custom_${i}_${Math.round(freq * 10)}`,
      emisora: obj.emisora.trim(),
      frecuencia_mhz: Number(freq.toFixed(1)),
      municipio: obj.municipio.trim(),
      centro_emisor:
        typeof obj.centro_emisor === 'string' && obj.centro_emisor.trim()
          ? obj.centro_emisor.trim()
          : null,
      lat: lat !== null && Number.isFinite(lat) ? lat : null,
      lon: lon !== null && Number.isFinite(lon) ? lon : null,
      tipo: normalizeStationType(obj.tipo),
      potencia_erp_kw: erp !== null && Number.isFinite(erp) ? erp : null,
      potencia_estimada: Boolean(obj.potencia_estimada ?? erp === null),
      radio_estimado_km:
        Number.isFinite(radio) && radio > 0 ? radio : 12,
      fuente: typeof obj.fuente === 'string' ? obj.fuente : undefined,
    });
  }

  return { stations: out };
}

export function parseNotesJson(
  text: string
): { notes?: InterferenceNote[]; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'El JSON de notas no es válido.' };
  }
  if (!Array.isArray(parsed)) {
    return { error: 'El respaldo debe ser un array JSON de notas.' };
  }

  const now = new Date().toISOString();
  const out: InterferenceNote[] = [];

  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i];
    if (!item || typeof item !== 'object') {
      return { error: `La nota #${i + 1} no es un objeto válido.` };
    }
    const obj = item as Record<string, unknown>;
    const freq = Number(obj.frecuencia_mhz);
    if (!Number.isFinite(freq) || freq < 87.5 || freq > 108.0) {
      return {
        error: `La nota #${i + 1} tiene una frecuencia fuera de rango (87.5–108.0 MHz).`,
      };
    }
    if (typeof obj.texto !== 'string' || !obj.texto.trim()) {
      return { error: `La nota #${i + 1} no tiene texto.` };
    }

    const lat =
      obj.lat === null || obj.lat === undefined || obj.lat === ''
        ? null
        : Number(obj.lat);
    const lon =
      obj.lon === null || obj.lon === undefined || obj.lon === ''
        ? null
        : Number(obj.lon);

    out.push({
      id:
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim()
          : `note_${Date.now()}_${i}`,
      frecuencia_mhz: Number(freq.toFixed(1)),
      texto: obj.texto.trim(),
      lat: lat !== null && Number.isFinite(lat) ? lat : null,
      lon: lon !== null && Number.isFinite(lon) ? lon : null,
      zona: typeof obj.zona === 'string' ? obj.zona : null,
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
    });
  }

  return { notes: out };
}
