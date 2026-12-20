import { useCallback, useEffect, useMemo, useState } from 'react';
import defaultStationsRaw from './data/frecuencias.json';
import ImportStationsModal from './components/ImportStationsModal';
import NoteModal from './components/NoteModal';
import PointInspectorPanel from './components/PointInspectorPanel';
import SevillaMap from './components/SevillaMap';
import Sidebar, { type SidebarTab } from './components/Sidebar';
import type {
  FrequencyCandidateResult,
  GeoPoint,
  InterferenceNote,
  MapClickMode,
  RawStation,
  ResolvedStation,
  RouteData,
  StationType,
} from './types/fm';
import {
  fetchRoadRoute,
  geocodeSevilla,
  type GeocodeCandidate,
} from './utils/geoServices';
import {
  analyzeRouteFrequencies,
  filterStations,
  findNearestMunicipality,
  inspectMapPoint,
  parseNotesJson,
  resolveStations,
} from './utils/rfEngine';

const NOTES_STORAGE_KEY = 'dial-sevilla-fm:notes:v1';
const CUSTOM_STATIONS_KEY = 'dial-sevilla-fm:custom-stations:v1';

function loadSavedNotes(): InterferenceNote[] {
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = parseNotesJson(raw);
    return parsed.notes ?? [];
  } catch {
    return [];
  }
}

function loadSavedCustomStations(): RawStation[] | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_STATIONS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as RawStation[];
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [customStations, setCustomStations] = useState<RawStation[] | null>(
    loadSavedCustomStations
  );
  const [activeTab, setActiveTab] = useState<SidebarTab>('emisoras');

  // Filtros
  const [minFreq, setMinFreq] = useState(87.5);
  const [maxFreq, setMaxFreq] = useState(108.0);
  const [enabledTypes, setEnabledTypes] = useState<Record<StationType, boolean>>({
    'Alta potencia / Regional': true,
    'Comarcal / Media potencia': true,
    'Local / Municipal': true,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [showCircles, setShowCircles] = useState(true);
  const [disabledStationIds, setDisabledStationIds] = useState<Set<string>>(
    () => new Set()
  );
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lon: number;
    zoom?: number;
    key: number;
  } | null>(null);

  // Ruta
  const [originQuery, setOriginQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');
  const [origin, setOrigin] = useState<GeoPoint | null>(null);
  const [destination, setDestination] = useState<GeoPoint | null>(null);
  const [originCandidates, setOriginCandidates] = useState<GeocodeCandidate[]>([]);
  const [destCandidates, setDestCandidates] = useState<GeocodeCandidate[]>([]);
  const [isGeocodingOrigin, setIsGeocodingOrigin] = useState(false);
  const [isGeocodingDest, setIsGeocodingDest] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteData | null>(null);
  const [isAnalyzingRoute, setIsAnalyzingRoute] = useState(false);
  const [highlightedCandidate, setHighlightedCandidate] =
    useState<FrequencyCandidateResult | null>(null);

  // Notas personales (localStorage)
  const [notes, setNotes] = useState<InterferenceNote[]>(loadSavedNotes);
  const [notesImportMessage, setNotesImportMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Inspección de punto suelto
  const [inspectedCoords, setInspectedCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);

  // Modo de clic en el mapa y modales
  const [mapClickMode, setMapClickMode] = useState<MapClickMode>('inspect');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [noteModalState, setNoteModalState] = useState<{
    isOpen: boolean;
    editingNote: InterferenceNote | null;
    initialFreq: number;
    initialLat: number | null;
    initialLon: number | null;
    initialZona: string | null;
  }>({
    isOpen: false,
    editingNote: null,
    initialFreq: 98.0,
    initialLat: null,
    initialLon: null,
    initialZona: null,
  });
  const [pendingNoteDraft, setPendingNoteDraft] = useState<{
    id?: string;
    frecuencia_mhz: number;
    texto: string;
  } | null>(null);

  // Persistencia localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignorar si el almacenamiento está lleno o bloqueado
    }
  }, [notes]);

  useEffect(() => {
    try {
      if (customStations) {
        window.localStorage.setItem(
          CUSTOM_STATIONS_KEY,
          JSON.stringify(customStations)
        );
      } else {
        window.localStorage.removeItem(CUSTOM_STATIONS_KEY);
      }
    } catch {
      // Ignorar errores de cuota
    }
  }, [customStations]);

  // Atajo Escape para cerrar modales o cancelar modo de clic en mapa
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (noteModalState.isOpen) {
        setNoteModalState((prev) => ({ ...prev, isOpen: false }));
      } else if (isImportModalOpen) {
        setIsImportModalOpen(false);
      } else if (mapClickMode !== 'inspect') {
        setMapClickMode('inspect');
        setPendingNoteDraft(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [noteModalState.isOpen, isImportModalOpen, mapClickMode]);

  const rawStations = customStations ?? (defaultStationsRaw as RawStation[]);
  const resolvedStations = useMemo(
    () => resolveStations(rawStations),
    [rawStations]
  );

  const filteredStations = useMemo(
    () =>
      filterStations(resolvedStations, {
        minFreq,
        maxFreq,
        enabledTypes,
        searchQuery,
      }),
    [resolvedStations, minFreq, maxFreq, enabledTypes, searchQuery]
  );

  // Emisoras activas para el cálculo RF (excluye las desactivadas individualmente)
  const activeStationsForRf = useMemo(
    () => resolvedStations.filter((s) => !disabledStationIds.has(s.id)),
    [resolvedStations, disabledStationIds]
  );

  // Análisis Top 5 vivo sobre la ruta calculada
  const routeResults = useMemo(() => {
    if (!route) return [];
    return analyzeRouteFrequencies(route.samples, activeStationsForRf, notes, {
      minFreq: 87.5,
      maxFreq: 108.0,
      topN: 5,
    });
  }, [route, activeStationsForRf, notes]);

  // Mantener sincronizada la candidata resaltada tras cambios en notas o emisoras
  useEffect(() => {
    if (!highlightedCandidate) return;
    const updated = routeResults.find(
      (c) => c.frecuencia_mhz === highlightedCandidate.frecuencia_mhz
    );
    if (!updated) {
      setHighlightedCandidate(null);
    } else if (updated.limpiezaPct !== highlightedCandidate.limpiezaPct) {
      setHighlightedCandidate(updated);
    }
  }, [routeResults, highlightedCandidate]);

  const inspectedPoint = useMemo(() => {
    if (!inspectedCoords) return null;
    return inspectMapPoint(
      inspectedCoords.lat,
      inspectedCoords.lon,
      activeStationsForRf,
      notes
    );
  }, [inspectedCoords, activeStationsForRf, notes]);

  const triggerFocus = useCallback((lat: number, lon: number, zoom?: number) => {
    setFocusTarget({ lat, lon, zoom, key: Date.now() });
  }, []);

  const handleToggleType = useCallback((type: StationType) => {
    setEnabledTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  }, []);

  const handleToggleStationActive = useCallback((id: string) => {
    setDisabledStationIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleFocusStation = useCallback(
    (st: ResolvedStation) => {
      setSelectedStationId(st.id);
      triggerFocus(st.displayLat, st.displayLon, 12);
    },
    [triggerFocus]
  );

  // Geocodificación Nominatim (Origen y Destino)
  const handleSearchOrigin = useCallback(async () => {
    if (!originQuery.trim()) return;
    setGeocodeError(null);
    setIsGeocodingOrigin(true);
    try {
      const results = await geocodeSevilla(originQuery);
      setOriginCandidates(results);
      if (results.length === 0) {
        setGeocodeError(
          `No se encontraron resultados para "${originQuery}" dentro de la provincia de Sevilla. Puedes pulsar en "Fijar en mapa".`
        );
      }
    } catch {
      setOriginCandidates([]);
      setGeocodeError(
        'No se pudo conectar con Nominatim. Usa el botón "Fijar en mapa" para elegir el Origen manualmente.'
      );
    } finally {
      setIsGeocodingOrigin(false);
    }
  }, [originQuery]);

  const handleSearchDestination = useCallback(async () => {
    if (!destinationQuery.trim()) return;
    setGeocodeError(null);
    setIsGeocodingDest(true);
    try {
      const results = await geocodeSevilla(destinationQuery);
      setDestCandidates(results);
      if (results.length === 0) {
        setGeocodeError(
          `No se encontraron resultados para "${destinationQuery}" dentro de la provincia de Sevilla. Puedes pulsar en "Fijar en mapa".`
        );
      }
    } catch {
      setDestCandidates([]);
      setGeocodeError(
        'No se pudo conectar con Nominatim. Usa el botón "Fijar en mapa" para elegir el Destino manualmente.'
      );
    } finally {
      setIsGeocodingDest(false);
    }
  }, [destinationQuery]);

  const handleSelectOriginCandidate = useCallback(
    (c: GeocodeCandidate) => {
      setOrigin({ lat: c.lat, lon: c.lon, label: c.shortLabel });
      setOriginQuery(c.shortLabel);
      setOriginCandidates([]);
      setGeocodeError(null);
      setRoute(null);
      setHighlightedCandidate(null);
      triggerFocus(c.lat, c.lon, 11);
    },
    [triggerFocus]
  );

  const handleSelectDestCandidate = useCallback(
    (c: GeocodeCandidate) => {
      setDestination({ lat: c.lat, lon: c.lon, label: c.shortLabel });
      setDestinationQuery(c.shortLabel);
      setDestCandidates([]);
      setGeocodeError(null);
      setRoute(null);
      setHighlightedCandidate(null);
      triggerFocus(c.lat, c.lon, 11);
    },
    [triggerFocus]
  );

  const handleSwapEndpoints = useCallback(() => {
    setOrigin(destination);
    setDestination(origin);
    setOriginQuery(destinationQuery);
    setDestinationQuery(originQuery);
    setOriginCandidates([]);
    setDestCandidates([]);
    setRoute(null);
    setHighlightedCandidate(null);
  }, [origin, destination, originQuery, destinationQuery]);

  const handleAnalyzeRoute = useCallback(async () => {
    if (!origin || !destination) return;
    setIsAnalyzingRoute(true);
    setHighlightedCandidate(null);
    setGeocodeError(null);
    try {
      const data = await fetchRoadRoute(origin, destination, 2);
      setRoute(data);
    } finally {
      setIsAnalyzingRoute(false);
    }
  }, [origin, destination]);

  // Gestión de clics en el mapa
  const handleMapClick = useCallback(
    (lat: number, lon: number) => {
      const nearest = findNearestMunicipality(lat, lon);

      if (mapClickMode === 'set-origin') {
        setOrigin({ lat, lon, label: `${nearest.label} (mapa)` });
        setOriginQuery(nearest.label);
        setOriginCandidates([]);
        setRoute(null);
        setHighlightedCandidate(null);
        setMapClickMode('inspect');
        setActiveTab('ruta');
        return;
      }

      if (mapClickMode === 'set-destination') {
        setDestination({ lat, lon, label: `${nearest.label} (mapa)` });
        setDestinationQuery(nearest.label);
        setDestCandidates([]);
        setRoute(null);
        setHighlightedCandidate(null);
        setMapClickMode('inspect');
        setActiveTab('ruta');
        return;
      }

      if (mapClickMode === 'pick-note') {
        const draftEditing = pendingNoteDraft?.id
          ? notes.find((n) => n.id === pendingNoteDraft.id) ?? null
          : null;
        setNoteModalState({
          isOpen: true,
          editingNote: draftEditing
            ? {
                ...draftEditing,
                frecuencia_mhz: pendingNoteDraft?.frecuencia_mhz ?? draftEditing.frecuencia_mhz,
                texto: pendingNoteDraft?.texto ?? draftEditing.texto,
                lat,
                lon,
                zona: nearest.label,
              }
            : null,
          initialFreq: pendingNoteDraft?.frecuencia_mhz ?? 98.0,
          initialLat: lat,
          initialLon: lon,
          initialZona: nearest.label,
        });
        setPendingNoteDraft(null);
        setMapClickMode('inspect');
        return;
      }

      // Modo inspección de punto suelto
      setSelectedStationId(null);
      setInspectedCoords({ lat, lon });
    },
    [mapClickMode, pendingNoteDraft, notes]
  );

  // Notas CRUD
  const openNewNoteModal = useCallback(
    (opts?: { freq?: number; lat?: number | null; lon?: number | null; zona?: string | null }) => {
      setNoteModalState({
        isOpen: true,
        editingNote: null,
        initialFreq: opts?.freq ?? 98.0,
        initialLat: opts?.lat ?? null,
        initialLon: opts?.lon ?? null,
        initialZona: opts?.zona ?? null,
      });
    },
    []
  );

  const openEditNoteModal = useCallback((note: InterferenceNote) => {
    setNoteModalState({
      isOpen: true,
      editingNote: note,
      initialFreq: note.frecuencia_mhz,
      initialLat: note.lat,
      initialLon: note.lon,
      initialZona: note.zona,
    });
  }, []);

  const handleSaveNote = useCallback(
    (payload: {
      id?: string;
      frecuencia_mhz: number;
      texto: string;
      lat: number | null;
      lon: number | null;
      zona: string | null;
    }) => {
      const now = new Date().toISOString();
      if (payload.id) {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === payload.id
              ? {
                  ...n,
                  frecuencia_mhz: payload.frecuencia_mhz,
                  texto: payload.texto,
                  lat: payload.lat,
                  lon: payload.lon,
                  zona: payload.zona,
                  updatedAt: now,
                }
              : n
          )
        );
      } else {
        const newNote: InterferenceNote = {
          id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          frecuencia_mhz: payload.frecuencia_mhz,
          texto: payload.texto,
          lat: payload.lat,
          lon: payload.lon,
          zona: payload.zona,
          createdAt: now,
          updatedAt: now,
        };
        setNotes((prev) => [newNote, ...prev]);
      }
      setNoteModalState((prev) => ({ ...prev, isOpen: false }));
      setNotesImportMessage(null);
      setActiveTab('notas');
    },
    []
  );

  const handleDeleteNote = useCallback((noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    setNotesImportMessage(null);
  }, []);

  const handleFocusNote = useCallback(
    (note: InterferenceNote) => {
      if (note.lat !== null && note.lon !== null) {
        triggerFocus(note.lat, note.lon, 13);
      }
    },
    [triggerFocus]
  );

  const handleExportNotes = useCallback(() => {
    const blob = new Blob([JSON.stringify(notes, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'notas-interferencia-sevilla-fm.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotesImportMessage({
      kind: 'ok',
      text: `Exportadas ${notes.length} notas en JSON.`,
    });
  }, [notes]);

  const handleImportNotesFile = useCallback((text: string) => {
    const res = parseNotesJson(text);
    if (res.error || !res.notes) {
      setNotesImportMessage({
        kind: 'error',
        text: res.error || 'No se pudo importar el archivo.',
      });
      return;
    }
    setNotes(res.notes);
    setNotesImportMessage({
      kind: 'ok',
      text: `Importadas ${res.notes.length} notas correctamente.`,
    });
  }, []);

  const handleApplyCustomStations = useCallback((stations: RawStation[]) => {
    setCustomStations(stations);
    setDisabledStationIds(new Set());
    setSelectedStationId(null);
    setHighlightedCandidate(null);
  }, []);

  const handleRestoreDefaultStations = useCallback(() => {
    setCustomStations(null);
    setDisabledStationIds(new Set());
    setSelectedStationId(null);
    setHighlightedCandidate(null);
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        totalStationsCount={resolvedStations.length}
        filteredStations={filteredStations}
        minFreq={minFreq}
        maxFreq={maxFreq}
        onMinFreqChange={setMinFreq}
        onMaxFreqChange={setMaxFreq}
        enabledTypes={enabledTypes}
        onToggleType={handleToggleType}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        showCircles={showCircles}
        onToggleCircles={() => setShowCircles((v) => !v)}
        disabledStationIds={disabledStationIds}
        onToggleStationActive={handleToggleStationActive}
        selectedStationId={selectedStationId}
        onFocusStation={handleFocusStation}
        onOpenImportModal={() => setIsImportModalOpen(true)}
        isUsingCustomData={customStations !== null}
        originQuery={originQuery}
        destinationQuery={destinationQuery}
        onOriginQueryChange={setOriginQuery}
        onDestinationQueryChange={setDestinationQuery}
        origin={origin}
        destination={destination}
        originCandidates={originCandidates}
        destCandidates={destCandidates}
        isGeocodingOrigin={isGeocodingOrigin}
        isGeocodingDest={isGeocodingDest}
        geocodeError={geocodeError}
        onSearchOrigin={handleSearchOrigin}
        onSearchDestination={handleSearchDestination}
        onSelectOriginCandidate={handleSelectOriginCandidate}
        onSelectDestCandidate={handleSelectDestCandidate}
        onSwapEndpoints={handleSwapEndpoints}
        mapClickMode={mapClickMode}
        onSetMapClickMode={setMapClickMode}
        onAnalyzeRoute={handleAnalyzeRoute}
        isAnalyzingRoute={isAnalyzingRoute}
        route={route}
        routeResults={routeResults}
        highlightedCandidate={highlightedCandidate}
        onSelectCandidate={(cand) => {
          setHighlightedCandidate(cand);
          if (cand?.puntoRiesgo) {
            triggerFocus(cand.puntoRiesgo.lat, cand.puntoRiesgo.lon, 11);
          }
        }}
        notes={notes}
        onAddNote={() =>
          openNewNoteModal({
            lat: inspectedCoords?.lat ?? null,
            lon: inspectedCoords?.lon ?? null,
            zona: inspectedPoint?.zona ?? null,
          })
        }
        onEditNote={openEditNoteModal}
        onDeleteNote={handleDeleteNote}
        onFocusNote={handleFocusNote}
        onExportNotes={handleExportNotes}
        onImportNotesFile={handleImportNotesFile}
        notesImportMessage={notesImportMessage}
      />

      <main className="relative h-full min-w-0 flex-1">
        <SevillaMap
          stations={filteredStations}
          showCircles={showCircles}
          disabledStationIds={disabledStationIds}
          notes={notes}
          route={route}
          origin={origin}
          destination={destination}
          selectedStationId={selectedStationId}
          highlightedCandidate={highlightedCandidate}
          inspectedPoint={inspectedPoint}
          mapClickMode={mapClickMode}
          focusTarget={focusTarget}
          onMapClick={handleMapClick}
          onOpenStationNote={(freq, lat, lon, zona) =>
            openNewNoteModal({ freq, lat, lon, zona })
          }
          onEditNote={openEditNoteModal}
          onDeleteNote={handleDeleteNote}
        />

        {inspectedPoint && (
          <PointInspectorPanel
            inspection={inspectedPoint}
            onClose={() => setInspectedCoords(null)}
            onSetOrigin={() => {
              setOrigin({
                lat: inspectedPoint.lat,
                lon: inspectedPoint.lon,
                label: inspectedPoint.zona,
              });
              setOriginQuery(inspectedPoint.zona);
              setOriginCandidates([]);
              setRoute(null);
              setHighlightedCandidate(null);
              setActiveTab('ruta');
            }}
            onSetDestination={() => {
              setDestination({
                lat: inspectedPoint.lat,
                lon: inspectedPoint.lon,
                label: inspectedPoint.zona,
              });
              setDestinationQuery(inspectedPoint.zona);
              setDestCandidates([]);
              setRoute(null);
              setHighlightedCandidate(null);
              setActiveTab('ruta');
            }}
            onAddNoteAtPoint={(defaultFreq) =>
              openNewNoteModal({
                freq: defaultFreq ?? 98.0,
                lat: inspectedPoint.lat,
                lon: inspectedPoint.lon,
                zona: inspectedPoint.zona,
              })
            }
          />
        )}
      </main>

      <NoteModal
        isOpen={noteModalState.isOpen}
        editingNote={noteModalState.editingNote}
        initialFreq={noteModalState.initialFreq}
        initialLat={noteModalState.initialLat}
        initialLon={noteModalState.initialLon}
        initialZona={noteModalState.initialZona}
        onClose={() => setNoteModalState((prev) => ({ ...prev, isOpen: false }))}
        onSave={handleSaveNote}
        onRequestPickOnMap={(draft) => {
          setPendingNoteDraft(draft);
          setNoteModalState((prev) => ({ ...prev, isOpen: false }));
          setMapClickMode('pick-note');
        }}
      />

      <ImportStationsModal
        isOpen={isImportModalOpen}
        currentCount={resolvedStations.length}
        isUsingCustomData={customStations !== null}
        onClose={() => setIsImportModalOpen(false)}
        onApplyStations={handleApplyCustomStations}
        onRestoreDefaults={handleRestoreDefaultStations}
      />
    </div>
  );
}
