import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  FileJson,
  MapPin,
  Navigation,
  Pencil,
  Radio,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  FrequencyCandidateResult,
  GeoPoint,
  InterferenceNote,
  MapClickMode,
  ResolvedStation,
  RouteData,
  StationType,
} from '../types/fm';
import type { GeocodeCandidate } from '../utils/geoServices';
import {
  ALL_STATION_TYPES,
  formatFreq,
  STATION_TYPE_STYLES,
} from '../utils/rfEngine';

export type SidebarTab = 'emisoras' | 'ruta' | 'notas';

interface SidebarProps {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  totalStationsCount: number;
  filteredStations: ResolvedStation[];
  minFreq: number;
  maxFreq: number;
  onMinFreqChange: (value: number) => void;
  onMaxFreqChange: (value: number) => void;
  enabledTypes: Record<StationType, boolean>;
  onToggleType: (type: StationType) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  showCircles: boolean;
  onToggleCircles: () => void;
  disabledStationIds: Set<string>;
  onToggleStationActive: (id: string) => void;
  selectedStationId: string | null;
  onFocusStation: (station: ResolvedStation) => void;
  onOpenImportModal: () => void;
  isUsingCustomData: boolean;

  // Ruta
  originQuery: string;
  destinationQuery: string;
  onOriginQueryChange: (q: string) => void;
  onDestinationQueryChange: (q: string) => void;
  origin: GeoPoint | null;
  destination: GeoPoint | null;
  originCandidates: GeocodeCandidate[];
  destCandidates: GeocodeCandidate[];
  isGeocodingOrigin: boolean;
  isGeocodingDest: boolean;
  geocodeError: string | null;
  onSearchOrigin: () => void;
  onSearchDestination: () => void;
  onSelectOriginCandidate: (c: GeocodeCandidate) => void;
  onSelectDestCandidate: (c: GeocodeCandidate) => void;
  onSwapEndpoints: () => void;
  mapClickMode: MapClickMode;
  onSetMapClickMode: (mode: MapClickMode) => void;
  onAnalyzeRoute: () => void;
  isAnalyzingRoute: boolean;
  route: RouteData | null;
  routeResults: FrequencyCandidateResult[];
  highlightedCandidate: FrequencyCandidateResult | null;
  onSelectCandidate: (candidate: FrequencyCandidateResult | null) => void;

  // Notas
  notes: InterferenceNote[];
  onAddNote: () => void;
  onEditNote: (note: InterferenceNote) => void;
  onDeleteNote: (noteId: string) => void;
  onFocusNote: (note: InterferenceNote) => void;
  onExportNotes: () => void;
  onImportNotesFile: (text: string) => void;
  notesImportMessage: { kind: 'ok' | 'error'; text: string } | null;
}

export default function Sidebar({
  activeTab,
  onTabChange,
  totalStationsCount,
  filteredStations,
  minFreq,
  maxFreq,
  onMinFreqChange,
  onMaxFreqChange,
  enabledTypes,
  onToggleType,
  searchQuery,
  onSearchQueryChange,
  showCircles,
  onToggleCircles,
  disabledStationIds,
  onToggleStationActive,
  selectedStationId,
  onFocusStation,
  onOpenImportModal,
  isUsingCustomData,
  originQuery,
  destinationQuery,
  onOriginQueryChange,
  onDestinationQueryChange,
  origin,
  destination,
  originCandidates,
  destCandidates,
  isGeocodingOrigin,
  isGeocodingDest,
  geocodeError,
  onSearchOrigin,
  onSearchDestination,
  onSelectOriginCandidate,
  onSelectDestCandidate,
  onSwapEndpoints,
  mapClickMode,
  onSetMapClickMode,
  onAnalyzeRoute,
  isAnalyzingRoute,
  route,
  routeResults,
  highlightedCandidate,
  onSelectCandidate,
  notes,
  onAddNote,
  onEditNote,
  onDeleteNote,
  onFocusNote,
  onExportNotes,
  onImportNotesFile,
  notesImportMessage,
}: SidebarProps) {
  const notesFileInputRef = useRef<HTMLInputElement | null>(null);
  const [minDraft, setMinDraft] = useState<string | null>(null);
  const [maxDraft, setMaxDraft] = useState<string | null>(null);

  const handleNotesFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportNotesFile(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <aside
      aria-label="Panel de control FM Sevilla"
      className="flex h-full w-[360px] shrink-0 flex-col border-r border-slate-200 bg-white"
    >
      {/* Cabecera compacta */}
      <header className="border-b border-slate-200 px-4 pt-3.5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4.5 w-4.5 text-blue-700" aria-hidden="true" />
            <h1 className="text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Dial Sevilla FM
            </h1>
          </div>
          <button
            type="button"
            onClick={onOpenImportModal}
            className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            title="Cargar o actualizar frecuencias.json"
          >
            <FileJson className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            JSON
          </button>
        </div>
        <p className="mt-1 text-[11.5px] text-slate-500">
          Provincia de Sevilla ·{' '}
          <span className="font-mono tabular-nums">{totalStationsCount}</span>{' '}
          emisoras{isUsingCustomData ? ' · datos cargados' : ''}
        </p>

        {/* Navegación por pestañas */}
        <nav
          aria-label="Secciones del panel"
          className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
        >
          {(
            [
              { id: 'emisoras', label: 'Emisoras' },
              { id: 'ruta', label: 'Ruta FM' },
              { id: 'notas', label: `Notas (${notes.length})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* PESTAÑA: EMISORAS Y FILTROS */}
      {activeTab === 'emisoras' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-3 border-b border-slate-200 px-4 py-3">
            {/* Buscador */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Buscar emisora o municipio"
                placeholder="Buscar emisora, municipio o MHz…"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {/* Rango de frecuencias */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                <span className="font-semibold text-slate-700">
                  Rango de frecuencias
                </span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {formatFreq(minFreq)} – {formatFreq(maxFreq)} MHz
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-0.5 block text-[10.5px] text-slate-500">
                    Mínimo (MHz)
                  </span>
                  <input
                    type="number"
                    min="87.5"
                    max="108.0"
                    step="0.1"
                    value={minDraft ?? formatFreq(minFreq)}
                    onChange={(e) => {
                      setMinDraft(e.target.value);
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v >= 87.5 && v <= maxFreq) {
                        onMinFreqChange(Number(v.toFixed(1)));
                      }
                    }}
                    onBlur={() => setMinDraft(null)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[10.5px] text-slate-500">
                    Máximo (MHz)
                  </span>
                  <input
                    type="number"
                    min="87.5"
                    max="108.0"
                    step="0.1"
                    value={maxDraft ?? formatFreq(maxFreq)}
                    onChange={(e) => {
                      setMaxDraft(e.target.value);
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v <= 108.0 && v >= minFreq) {
                        onMaxFreqChange(Number(v.toFixed(1)));
                      }
                    }}
                    onBlur={() => setMaxDraft(null)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {/* Tipos / Potencia */}
            <div>
              <div className="mb-1.5 text-[11.5px] font-semibold text-slate-700">
                Tipo / Potencia
              </div>
              <div className="space-y-1">
                {ALL_STATION_TYPES.map((type) => {
                  const style = STATION_TYPE_STYLES[type];
                  return (
                    <label
                      key={type}
                      className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={enabledTypes[type]}
                          onChange={() => onToggleType(type)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                        />
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: style.color }}
                          aria-hidden="true"
                        />
                        <span>{type}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Interruptor círculos de cobertura */}
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800">
              <span>Mostrar círculos de cobertura</span>
              <input
                type="checkbox"
                checked={showCircles}
                onChange={onToggleCircles}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
          </div>

          {/* Contador */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-1.5 text-[11px] text-slate-500">
            <span>
              Mostrando{' '}
              <strong className="font-mono text-slate-800 tabular-nums">
                {filteredStations.length}
              </strong>{' '}
              de {totalStationsCount}
            </span>
            {disabledStationIds.size > 0 && (
              <span className="text-amber-700">
                {disabledStationIds.size} desactivadas
              </span>
            )}
          </div>

          {/* Lista de emisoras con toggle individual */}
          <div className="sidebar-scroll flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredStations.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No hay emisoras que coincidan con los filtros actuales.
              </div>
            ) : (
              filteredStations.map((st) => {
                const isDisabled = disabledStationIds.has(st.id);
                const isSelected = selectedStationId === st.id;
                const style = STATION_TYPE_STYLES[st.tipo];
                return (
                  <div
                    key={st.id}
                    className={`flex items-start gap-2.5 px-4 py-2.5 transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    } ${isDisabled ? 'opacity-55' : ''}`}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Activar ${st.emisora} ${formatFreq(st.frecuencia_mhz)} MHz`}
                      checked={!isDisabled}
                      onChange={() => onToggleStationActive(st.id)}
                      className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => onFocusStation(st)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-900">
                          {st.emisora}
                        </span>
                        <span
                          className="shrink-0 font-mono text-xs font-semibold tabular-nums"
                          style={{ color: style.color }}
                        >
                          {formatFreq(st.frecuencia_mhz)}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500">
                        {st.municipio} · {st.radio_estimado_km} km
                        {st.potencia_erp_kw !== null && (
                          <span>
                            {' '}
                            · {st.potencia_erp_kw} kW
                            {st.potencia_estimada ? ' est.' : ''}
                          </span>
                        )}
                        {st.isApproximate && (
                          <span className="text-amber-700"> · aprox.</span>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA: RUTA FM */}
      {activeTab === 'ruta' && (
        <div className="sidebar-scroll flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
          <div className="space-y-3">
            {/* Origen */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="route-origin-input"
                  className="text-xs font-semibold text-slate-700"
                >
                  Origen (A)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onSetMapClickMode(
                      mapClickMode === 'set-origin' ? 'inspect' : 'set-origin'
                    )
                  }
                  className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                    mapClickMode === 'set-origin'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  {mapClickMode === 'set-origin'
                    ? 'Pulsa en el mapa…'
                    : 'Fijar en mapa'}
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  id="route-origin-input"
                  type="text"
                  placeholder="Ej.: Sevilla centro, Dos Hermanas…"
                  value={originQuery}
                  onChange={(e) => onOriginQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onSearchOrigin();
                    }
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={onSearchOrigin}
                  disabled={isGeocodingOrigin || !originQuery.trim()}
                  className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap"
                >
                  {isGeocodingOrigin ? '…' : 'Buscar'}
                </button>
              </div>
              {origin && (
                <div className="mt-1 truncate text-[11px] text-emerald-700">
                  Fijado: {origin.label || `${origin.lat.toFixed(4)}, ${origin.lon.toFixed(4)}`}
                </div>
              )}
              {originCandidates.length > 0 && (
                <ul className="mt-1.5 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm">
                  {originCandidates.map((c, idx) => (
                    <li key={`${c.lat}-${c.lon}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => onSelectOriginCandidate(c)}
                        className="w-full px-2.5 py-1.5 text-left text-[11.5px] text-slate-700 hover:bg-slate-50"
                      >
                        <div className="font-semibold text-slate-900">
                          {c.shortLabel}
                        </div>
                        <div className="truncate text-[10.5px] text-slate-500">
                          {c.displayName}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Botón invertir */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={onSwapEndpoints}
                aria-label="Intercambiar origen y destino"
                className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                Invertir trayecto
              </button>
            </div>

            {/* Destino */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="route-dest-input"
                  className="text-xs font-semibold text-slate-700"
                >
                  Destino (B)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onSetMapClickMode(
                      mapClickMode === 'set-destination'
                        ? 'inspect'
                        : 'set-destination'
                    )
                  }
                  className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                    mapClickMode === 'set-destination'
                      ? 'bg-red-100 text-red-800'
                      : 'text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  {mapClickMode === 'set-destination'
                    ? 'Pulsa en el mapa…'
                    : 'Fijar en mapa'}
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  id="route-dest-input"
                  type="text"
                  placeholder="Ej.: Écija, Carmona, Alcalá…"
                  value={destinationQuery}
                  onChange={(e) => onDestinationQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onSearchDestination();
                    }
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={onSearchDestination}
                  disabled={isGeocodingDest || !destinationQuery.trim()}
                  className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap"
                >
                  {isGeocodingDest ? '…' : 'Buscar'}
                </button>
              </div>
              {destination && (
                <div className="mt-1 truncate text-[11px] text-red-700">
                  Fijado:{' '}
                  {destination.label ||
                    `${destination.lat.toFixed(4)}, ${destination.lon.toFixed(4)}`}
                </div>
              )}
              {destCandidates.length > 0 && (
                <ul className="mt-1.5 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm">
                  {destCandidates.map((c, idx) => (
                    <li key={`${c.lat}-${c.lon}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => onSelectDestCandidate(c)}
                        className="w-full px-2.5 py-1.5 text-left text-[11.5px] text-slate-700 hover:bg-slate-50"
                      >
                        <div className="font-semibold text-slate-900">
                          {c.shortLabel}
                        </div>
                        <div className="truncate text-[10.5px] text-slate-500">
                          {c.displayName}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {geocodeError && (
              <div
                role="alert"
                className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800"
              >
                {geocodeError}
              </div>
            )}

            <button
              type="button"
              onClick={onAnalyzeRoute}
              disabled={!origin || !destination || isAnalyzingRoute}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              {isAnalyzingRoute ? 'Analizando ruta…' : 'Analizar ruta'}
            </button>
          </div>

          {/* Aviso fallback línea recta */}
          {route?.warningMessage && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900"
            >
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>{route.warningMessage}</span>
            </div>
          )}

          {/* Resumen de ruta */}
          {route && (
            <div className="flex items-center justify-between border-y border-slate-200 py-2 text-[11.5px] text-slate-600">
              <span>
                Distancia:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {route.totalDistanceKm.toFixed(1)} km
                </strong>
              </span>
              {route.durationMin !== null && (
                <span>
                  ~<strong className="font-mono text-slate-900 tabular-nums">{route.durationMin}</strong> min
                </span>
              )}
              <span>
                <strong className="font-mono text-slate-900 tabular-nums">
                  {route.samples.length}
                </strong>{' '}
                puntos
              </span>
            </div>
          )}

          {/* Top 5 frecuencias */}
          {routeResults.length > 0 ? (
            <div>
              <h2 className="mb-2 text-xs font-bold text-slate-900">
                Top 5 frecuencias más limpias
              </h2>
              <div className="space-y-2">
                {routeResults.map((cand, index) => {
                  const isHighlighted =
                    highlightedCandidate?.frecuencia_mhz ===
                    cand.frecuencia_mhz;
                  const pctColor =
                    cand.limpiezaPct >= 88
                      ? 'text-emerald-700'
                      : cand.limpiezaPct >= 70
                        ? 'text-amber-700'
                        : 'text-red-700';
                  const barColor =
                    cand.limpiezaPct >= 88
                      ? 'bg-emerald-600'
                      : cand.limpiezaPct >= 70
                        ? 'bg-amber-500'
                        : 'bg-red-600';

                  return (
                    <button
                      key={cand.frecuencia_mhz}
                      type="button"
                      onClick={() =>
                        onSelectCandidate(isHighlighted ? null : cand)
                      }
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        isHighlighted
                          ? 'border-blue-600 bg-blue-50/50'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-[11px] font-medium text-slate-400 tabular-nums">
                            #{index + 1}
                          </span>
                          <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                            {formatFreq(cand.frecuencia_mhz)} MHz
                          </span>
                        </div>
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${pctColor}`}
                        >
                          {cand.limpiezaPct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${cand.limpiezaPct}%` }}
                        />
                      </div>

                      <div className="mt-2 text-[11px] text-slate-600">
                        <div>
                          <span className="text-slate-400">Mayor riesgo:</span>{' '}
                          <strong className="font-semibold text-slate-800">
                            {cand.zonaRiesgo}
                          </strong>
                        </div>
                        <div className="mt-0.5 truncate text-slate-500">
                          {cand.causaRiesgo}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Pulsa en una frecuencia para resaltar su punto de mayor riesgo en
                el mapa.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 px-3 py-5 text-center text-xs text-slate-500">
              Fija un Origen y un Destino (por búsqueda en Nominatim o pulsando
              en el mapa) y pulsa <strong>Analizar ruta</strong> para calcular
              las 5 frecuencias FM más limpias.
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA: NOTAS DE INTERFERENCIA */}
      {activeTab === 'notas' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-2.5 border-b border-slate-200 px-4 py-3">
            <button
              type="button"
              onClick={onAddNote}
              className="flex w-full items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              + Añadir nota de interferencia
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportNotes}
                disabled={notes.length === 0}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Exportar JSON
              </button>
              <input
                ref={notesFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleNotesFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => notesFileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Importar JSON
              </button>
            </div>

            {notesImportMessage && (
              <div
                role="status"
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                  notesImportMessage.kind === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {notesImportMessage.text}
              </div>
            )}
          </div>

          <div className="sidebar-scroll flex-1 overflow-y-auto divide-y divide-slate-100">
            {notes.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No tienes notas de interferencia guardadas todavía. Se almacenan
                en tu navegador y penalizan automáticamente el análisis de ruta.
              </div>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="px-4 py-3 transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFocusNote(note)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold text-violet-700 tabular-nums">
                          {formatFreq(note.frecuencia_mhz)} MHz
                        </span>
                        <span className="truncate text-[11px] text-slate-500">
                          {note.zona ||
                            (note.lat !== null && note.lon !== null
                              ? `${note.lat.toFixed(3)}, ${note.lon.toFixed(3)}`
                              : 'Toda la provincia')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-slate-800">
                        {note.texto}
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditNote(note)}
                        aria-label={`Editar nota de ${formatFreq(note.frecuencia_mhz)} MHz`}
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(note.id)}
                        aria-label={`Borrar nota de ${formatFreq(note.frecuencia_mhz)} MHz`}
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
