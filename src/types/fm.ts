export type StationType =
  | 'Alta potencia / Regional'
  | 'Comarcal / Media potencia'
  | 'Local / Municipal';

export interface RawStation {
  id: string;
  emisora: string;
  frecuencia_mhz: number;
  municipio: string;
  centro_emisor: string | null;
  lat: number | null;
  lon: number | null;
  tipo: StationType;
  potencia_erp_kw: number | null;
  potencia_estimada: boolean;
  radio_estimado_km: number;
  fuente?: string;
}

export interface ResolvedStation extends RawStation {
  /** Latitud resuelta (original o centroide aproximado). */
  resolvedLat: number;
  /** Longitud resuelta (original o centroide aproximado). */
  resolvedLon: number;
  /** Latitud de dibujo en mapa (con pequeño desplazamiento si comparte coordenadas exactas). */
  displayLat: number;
  /** Longitud de dibujo en mapa (con pequeño desplazamiento si comparte coordenadas exactas). */
  displayLon: number;
  /** true cuando lat/lon originales eran null y se usó el diccionario de centroides. */
  isApproximate: boolean;
  /** Etiqueta de origen de la coordenada aproximada. */
  approximateLabel: string | null;
  /** true si varias emisoras comparten las mismas coordenadas exactas. */
  isColocated: boolean;
  /** Total de emisoras en el mismo punto exacto. */
  colocatedCount: number;
}

export interface InterferenceNote {
  id: string;
  frecuencia_mhz: number;
  texto: string;
  lat: number | null;
  lon: number | null;
  zona: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GeoPoint {
  lat: number;
  lon: number;
  label?: string;
}

export interface RouteSamplePoint {
  lat: number;
  lon: number;
  distanceFromStartKm: number;
}

export interface RouteData {
  origin: GeoPoint;
  destination: GeoPoint;
  polyline: [number, number][];
  samples: RouteSamplePoint[];
  totalDistanceKm: number;
  durationMin: number | null;
  isFallbackStraightLine: boolean;
  warningMessage: string | null;
}

export interface FrequencyCandidateResult {
  frecuencia_mhz: number;
  limpiezaPct: number;
  riesgoMaximo: number;
  riesgoMedio: number;
  puntosAfectados: number;
  totalPuntos: number;
  zonaRiesgo: string;
  causaRiesgo: string;
  tipoRiesgo: 'exacta' | 'adyacente' | 'nota' | 'libre';
  puntoRiesgo: { lat: number; lon: number } | null;
  impactoEstaciones: Array<{
    stationId: string;
    emisora: string;
    frecuencia_mhz: number;
    tipo: StationType;
    diferenciaMhz: number;
    municipio: string;
  }>;
  impactoNotas: Array<{
    noteId: string;
    texto: string;
    frecuencia_mhz: number;
  }>;
}

export interface PointOccupiedEntry {
  station: ResolvedStation;
  distanceKm: number;
  isExact: boolean;
}

export interface PointInspectionResult {
  lat: number;
  lon: number;
  zona: string;
  distanciaCentroKm: number;
  occupied: PointOccupiedEntry[];
  cleanestFrequencies: Array<{
    frecuencia_mhz: number;
    limpiezaPct: number;
    causa: string;
  }>;
  freeCount: number;
  occupiedFreqCount: number;
  nearbyNotes: Array<{
    note: InterferenceNote;
    distanceKm: number;
  }>;
}

export type MapClickMode = 'inspect' | 'set-origin' | 'set-destination' | 'pick-note';

export interface StationTypeStyle {
  type: StationType;
  shortLabel: string;
  color: string;
  fillOpacity: number;
  strokeOpacity: number;
  exactPenalty: number;
  adj01Penalty: number;
  adj02Penalty: number;
}
