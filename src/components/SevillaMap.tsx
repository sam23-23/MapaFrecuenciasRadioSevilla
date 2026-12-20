import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {
  FrequencyCandidateResult,
  GeoPoint,
  InterferenceNote,
  MapClickMode,
  PointInspectionResult,
  ResolvedStation,
  RouteData,
} from '../types/fm';
import { formatFreq, STATION_TYPE_STYLES } from '../utils/rfEngine';

interface SevillaMapProps {
  stations: ResolvedStation[];
  showCircles: boolean;
  disabledStationIds: Set<string>;
  notes: InterferenceNote[];
  route: RouteData | null;
  origin: GeoPoint | null;
  destination: GeoPoint | null;
  selectedStationId: string | null;
  highlightedCandidate: FrequencyCandidateResult | null;
  inspectedPoint: PointInspectionResult | null;
  mapClickMode: MapClickMode;
  focusTarget: { lat: number; lon: number; zoom?: number; key: number } | null;
  onMapClick: (lat: number, lon: number) => void;
  onOpenStationNote: (freqMhz: number, lat: number, lon: number, zona: string) => void;
  onEditNote: (note: InterferenceNote) => void;
  onDeleteNote: (noteId: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildAntennaSvgIcon(
  color: string,
  isApproximate: boolean,
  isDisabled: boolean,
  isSelected: boolean
): L.DivIcon {
  const size = isSelected ? 28 : 22;
  const opacity = isDisabled ? 0.38 : 1;
  const ringStroke = isSelected
    ? '#1D4ED8'
    : isApproximate
      ? '#475569'
      : color;
  const dashAttr = isApproximate && !isSelected ? 'stroke-dasharray="2.5 2"' : '';

  const html = `
    <div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;opacity:${opacity};transition:transform 150ms ease;">
      <svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="#FFFFFF" fill-opacity="0.96" stroke="${ringStroke}" stroke-width="${isSelected ? 2.6 : 1.5}" ${dashAttr}/>
        <path d="M14 9.2L10.2 21H17.8L14 9.2Z" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" fill="${color}" fill-opacity="0.22"/>
        <line x1="11.6" y1="16.2" x2="16.4" y2="16.2" stroke="${color}" stroke-width="1.5"/>
        <line x1="12.5" y1="13.2" x2="15.5" y2="13.2" stroke="${color}" stroke-width="1.4"/>
        <circle cx="14" cy="8.2" r="2" fill="${color}"/>
        <path d="M10.1 6.3C8.8 7.4 8.8 9.4 10.1 10.5" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M17.9 6.3C19.2 7.4 19.2 9.4 17.9 10.5" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'fm-antenna-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 + 2],
  });
}

function buildNoteSvgIcon(): L.DivIcon {
  const html = `
    <div style="width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M14 3L25.5 23H2.5L14 3Z" fill="#7C3AED" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
        <line x1="14" y1="10.2" x2="14" y2="16.2" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="14" cy="19.6" r="1.3" fill="#FFFFFF"/>
      </svg>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'fm-note-icon',
    iconSize: [26, 26],
    iconAnchor: [13, 19],
    popupAnchor: [0, -16],
  });
}

function buildEndpointIcon(label: string, color: string): L.DivIcon {
  const html = `
    <div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <div style="width:24px;height:24px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;color:#FFFFFF;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(15,23,42,0.28);">
        ${escapeHtml(label)}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'fm-route-pin',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function buildStationPopupHtml(
  station: ResolvedStation,
  matchingNotes: InterferenceNote[],
  isDisabled: boolean
): string {
  const style = STATION_TYPE_STYLES[station.tipo];
  const erpText =
    station.potencia_erp_kw !== null
      ? `${station.potencia_erp_kw} kW (${station.potencia_estimada ? 'estimada' : 'real'})`
      : `No especificada (${station.potencia_estimada ? 'estimada' : 'real'})`;

  const approxBanner = station.isApproximate
    ? `<div style="margin-top:8px;padding:6px 8px;border-radius:6px;background:#FEF3C7;border:1px solid #FDE68A;color:#92400E;font-size:11px;line-height:1.35;">
         <strong>Ubicación aproximada</strong>${station.approximateLabel ? ` · ${escapeHtml(station.approximateLabel)}` : ''}
       </div>`
    : '';

  const colocatedNotice = station.isColocated
    ? `<div style="margin-top:5px;font-size:11px;color:#64748B;">Comparte coordenadas con otras ${station.colocatedCount - 1} emisoras (icono ligeramente desplazado).</div>`
    : '';

  const notesHtml =
    matchingNotes.length > 0
      ? `<div style="margin-top:10px;padding-top:8px;border-top:1px solid #E2E8F0;">
           <div style="font-size:11px;font-weight:600;color:#6D28D9;margin-bottom:4px;">Notas en ${formatFreq(station.frecuencia_mhz)} MHz (${matchingNotes.length})</div>
           ${matchingNotes
             .map(
               (n) => `<div style="font-size:11px;color:#334155;padding:4px 6px;background:#F5F3FF;border-radius:5px;margin-bottom:4px;">
                 ${escapeHtml(n.texto)}
               </div>`
             )
             .join('')}
         </div>`
      : '';

  const disabledText = isDisabled
    ? `<div style="margin-top:6px;font-size:11px;color:#64748B;font-style:italic;">Desactivada para el cálculo de rutas.</div>`
    : '';

  return `
    <div style="padding:12px 14px 12px 12px;font-family:'Manrope',system-ui,sans-serif;max-width:290px;">
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding-right:14px;">
        <div style="font-family:'IBM Plex Mono',monospace;font-size:15px;font-weight:600;color:${style.color};font-variant-numeric:tabular-nums;">
          ${formatFreq(station.frecuencia_mhz)} MHz
        </div>
        <div style="font-size:11px;font-weight:600;color:${style.color};">${escapeHtml(style.shortLabel)}</div>
      </div>
      <div style="margin-top:3px;font-size:13.5px;font-weight:700;color:#0F172A;line-height:1.3;">
        ${escapeHtml(station.emisora)}
      </div>
      <div style="margin-top:8px;display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:11.5px;color:#334155;">
        <span style="color:#64748B;">Municipio</span>
        <span>${escapeHtml(station.municipio)}</span>
        <span style="color:#64748B;">Centro emisor</span>
        <span>${escapeHtml(station.centro_emisor || 'No especificado')}</span>
        <span style="color:#64748B;">Potencia ERP</span>
        <span style="font-family:'IBM Plex Mono',monospace;font-size:11px;">${escapeHtml(erpText)}</span>
        <span style="color:#64748B;">Radio est.</span>
        <span style="font-family:'IBM Plex Mono',monospace;font-size:11px;">${station.radio_estimado_km} km</span>
      </div>
      ${approxBanner}
      ${colocatedNotice}
      ${disabledText}
      ${notesHtml}
      <div style="margin-top:10px;padding-top:8px;border-top:1px solid #E2E8F0;display:flex;flex-direction:column;gap:5px;">
        <button
          type="button"
          data-action="add-note-station"
          style="width:100%;padding:5px 10px;border-radius:6px;border:1px solid #CBD5E1;background:#FFFFFF;color:#0F172A;font-size:11.5px;font-weight:600;cursor:pointer;"
        >
          + Añadir nota en ${formatFreq(station.frecuencia_mhz)} MHz
        </button>
        <button
          type="button"
          data-action="inspect-at-click"
          style="width:100%;padding:4px 10px;border-radius:6px;border:1px solid #E2E8F0;background:#F8FAFC;color:#334155;font-size:11px;font-weight:600;cursor:pointer;"
        >
          Inspeccionar frecuencias en este punto
        </button>
      </div>
    </div>
  `;
}

function buildNotePopupHtml(note: InterferenceNote): string {
  return `
    <div style="padding:12px 14px 12px 12px;font-family:'Manrope',system-ui,sans-serif;max-width:270px;">
      <div style="font-size:11px;font-weight:600;color:#6D28D9;padding-right:14px;">Nota de interferencia</div>
      <div style="margin-top:2px;font-family:'IBM Plex Mono',monospace;font-size:15px;font-weight:600;color:#0F172A;">
        ${formatFreq(note.frecuencia_mhz)} MHz
      </div>
      <div style="margin-top:6px;font-size:12.5px;color:#1E293B;line-height:1.4;">
        ${escapeHtml(note.texto)}
      </div>
      ${
        note.zona
          ? `<div style="margin-top:5px;font-size:11px;color:#64748B;">Zona: ${escapeHtml(note.zona)}</div>`
          : ''
      }
      <div style="margin-top:10px;padding-top:8px;border-top:1px solid #E2E8F0;display:flex;gap:6px;">
        <button
          type="button"
          data-action="edit-note"
          data-note-id="${escapeHtml(note.id)}"
          style="flex:1;padding:5px 8px;border-radius:6px;border:1px solid #CBD5E1;background:#FFFFFF;color:#0F172A;font-size:11.5px;font-weight:600;cursor:pointer;"
        >
          Editar
        </button>
        <button
          type="button"
          data-action="delete-note"
          data-note-id="${escapeHtml(note.id)}"
          style="flex:1;padding:5px 8px;border-radius:6px;border:1px solid #FECACA;background:#FEF2F2;color:#B91C1C;font-size:11.5px;font-weight:600;cursor:pointer;"
        >
          Borrar
        </button>
      </div>
    </div>
  `;
}

export default function SevillaMap({
  stations,
  showCircles,
  disabledStationIds,
  notes,
  route,
  origin,
  destination,
  selectedStationId,
  highlightedCandidate,
  inspectedPoint,
  mapClickMode,
  focusTarget,
  onMapClick,
  onOpenStationNote,
  onEditNote,
  onDeleteNote,
}: SevillaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const circlesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const notesLayerRef = useRef<L.LayerGroup | null>(null);
  const highlightLayerRef = useRef<L.LayerGroup | null>(null);

  const onMapClickRef = useRef(onMapClick);
  const onOpenStationNoteRef = useRef(onOpenStationNote);
  const onEditNoteRef = useRef(onEditNote);
  const onDeleteNoteRef = useRef(onDeleteNote);
  const notesRef = useRef(notes);
  const mapClickModeRef = useRef(mapClickMode);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
    onOpenStationNoteRef.current = onOpenStationNote;
    onEditNoteRef.current = onEditNote;
    onDeleteNoteRef.current = onDeleteNote;
    notesRef.current = notes;
    mapClickModeRef.current = mapClickMode;
  });

  // Inicializar mapa una sola vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [37.389, -5.984],
      zoom: 10,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    circlesLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    notesLayerRef.current = L.layerGroup().addTo(map);
    highlightLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;

    // Asegurar tamaño correcto en layouts flex al montar
    const timer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Cursor visual según modo de clic en mapa
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.style.cursor = mapClickMode === 'inspect' ? '' : 'crosshair';
    if (mapClickMode !== 'inspect') {
      mapRef.current?.closePopup();
    }
  }, [mapClickMode]);

  // Renderizado de círculos y antenas
  useEffect(() => {
    const circlesLayer = circlesLayerRef.current;
    const markersLayer = markersLayerRef.current;
    if (!circlesLayer || !markersLayer) return;

    circlesLayer.clearLayers();
    markersLayer.clearLayers();

    const notesByFreq = new Map<number, InterferenceNote[]>();
    for (const note of notes) {
      const key = Math.round(note.frecuencia_mhz * 10);
      const list = notesByFreq.get(key);
      if (list) list.push(note);
      else notesByFreq.set(key, [note]);
    }

    const isSparseView = stations.length <= 15;
    const isPickMode = mapClickMode !== 'inspect';

    const bindStationPopup = (
      layer: L.Layer,
      station: ResolvedStation,
      isDisabled: boolean
    ) => {
      const matchingNotes =
        notesByFreq.get(Math.round(station.frecuencia_mhz * 10)) ?? [];
      layer.bindPopup(buildStationPopupHtml(station, matchingNotes, isDisabled), {
        maxWidth: 300,
      });
      layer.on('popupopen', (ev) => {
        const popupEl = ev.popup.getElement();
        const clickedLatLng = ev.popup.getLatLng();
        const addBtn = popupEl?.querySelector<HTMLButtonElement>(
          'button[data-action="add-note-station"]'
        );
        if (addBtn) {
          addBtn.onclick = (clickEv) => {
            clickEv.stopPropagation();
            mapRef.current?.closePopup();
            onOpenStationNoteRef.current(
              station.frecuencia_mhz,
              station.resolvedLat,
              station.resolvedLon,
              station.municipio
            );
          };
        }
        const inspectBtn = popupEl?.querySelector<HTMLButtonElement>(
          'button[data-action="inspect-at-click"]'
        );
        if (inspectBtn) {
          inspectBtn.onclick = (clickEv) => {
            clickEv.stopPropagation();
            mapRef.current?.closePopup();
            onMapClickRef.current(
              clickedLatLng?.lat ?? station.resolvedLat,
              clickedLatLng?.lng ?? station.resolvedLon
            );
          };
        }
      });
    };

    // Dibujar círculos de mayor a menor radio para facilitar clicar en círculos pequeños
    if (showCircles) {
      const sortedForCircles = [...stations].sort(
        (a, b) => b.radio_estimado_km - a.radio_estimado_km
      );
      for (const st of sortedForCircles) {
        const isDisabled = disabledStationIds.has(st.id);
        const isSelected = selectedStationId === st.id;
        const style = STATION_TYPE_STYLES[st.tipo];
        const baseFill = isSparseView
          ? Math.max(style.fillOpacity, 0.065)
          : style.fillOpacity;
        const baseStroke = isSparseView
          ? Math.max(style.strokeOpacity, 0.5)
          : style.strokeOpacity;

        const circle = L.circle([st.resolvedLat, st.resolvedLon], {
          radius: st.radio_estimado_km * 1000,
          color: style.color,
          weight: isSelected ? 2.5 : isSparseView ? 1.4 : 0.9,
          opacity: isDisabled ? 0.1 : isSelected ? 0.92 : baseStroke,
          fillColor: style.color,
          fillOpacity: isDisabled ? 0.01 : isSelected ? 0.14 : baseFill,
          dashArray: st.isApproximate ? '5 4' : undefined,
          interactive: !isPickMode,
        });
        if (!isPickMode) {
          bindStationPopup(circle, st, isDisabled);
        }
        circle.addTo(circlesLayer);
      }
    }

    for (const st of stations) {
      const isDisabled = disabledStationIds.has(st.id);
      const isSelected = selectedStationId === st.id;
      const style = STATION_TYPE_STYLES[st.tipo];

      const marker = L.marker([st.displayLat, st.displayLon], {
        icon: buildAntennaSvgIcon(
          style.color,
          st.isApproximate,
          isDisabled,
          isSelected
        ),
        title: `${formatFreq(st.frecuencia_mhz)} MHz — ${st.emisora}`,
        interactive: !isPickMode,
        zIndexOffset: isSelected
          ? 600
          : st.tipo === 'Alta potencia / Regional'
            ? 200
            : 100,
      });

      if (!isPickMode) {
        marker.bindTooltip(
          `<span style="font-family:'IBM Plex Mono',monospace;font-weight:600;">${formatFreq(st.frecuencia_mhz)}</span> · ${escapeHtml(st.emisora)}`,
          { direction: 'top', offset: [0, -10] }
        );
        bindStationPopup(marker, st, isDisabled);
      }
      marker.addTo(markersLayer);
    }
  }, [stations, showCircles, disabledStationIds, notes, selectedStationId, mapClickMode]);

  // Renderizado de notas personales en el mapa
  useEffect(() => {
    const notesLayer = notesLayerRef.current;
    if (!notesLayer) return;

    notesLayer.clearLayers();
    const isPickMode = mapClickMode !== 'inspect';

    for (const note of notes) {
      if (note.lat === null || note.lon === null) continue;
      const marker = L.marker([note.lat, note.lon], {
        icon: buildNoteSvgIcon(),
        title: `Nota ${formatFreq(note.frecuencia_mhz)} MHz: ${note.texto}`,
        interactive: !isPickMode,
        zIndexOffset: 500,
      });
      if (!isPickMode) {
        marker.bindPopup(buildNotePopupHtml(note), { maxWidth: 280 });
        marker.on('popupopen', (ev) => {
          const popupEl = ev.popup.getElement();
          if (!popupEl) return;
          const editBtn = popupEl.querySelector<HTMLButtonElement>(
            'button[data-action="edit-note"]'
          );
          const delBtn = popupEl.querySelector<HTMLButtonElement>(
            'button[data-action="delete-note"]'
          );
          if (editBtn) {
            editBtn.onclick = (e) => {
              e.stopPropagation();
              const found = notesRef.current.find((n) => n.id === note.id);
              if (found) {
                mapRef.current?.closePopup();
                onEditNoteRef.current(found);
              }
            };
          }
          if (delBtn) {
            delBtn.onclick = (e) => {
              e.stopPropagation();
              mapRef.current?.closePopup();
              onDeleteNoteRef.current(note.id);
            };
          }
        });
      }
      marker.addTo(notesLayer);
    }
  }, [notes, mapClickMode]);

  // Renderizado de ruta y pines Origen/Destino
  useEffect(() => {
    const routeLayer = routeLayerRef.current;
    const map = mapRef.current;
    if (!routeLayer || !map) return;

    routeLayer.clearLayers();

    if (route) {
      L.polyline(route.polyline, {
        color: '#FFFFFF',
        weight: 7,
        opacity: 0.9,
      }).addTo(routeLayer);

      L.polyline(route.polyline, {
        color: '#1D4ED8',
        weight: 4,
        opacity: 0.95,
        dashArray: route.isFallbackStraightLine ? '10 8' : undefined,
      }).addTo(routeLayer);

      // Puntos muestreados cada ~2 km
      for (const sample of route.samples) {
        L.circleMarker([sample.lat, sample.lon], {
          radius: 3.5,
          color: '#1D4ED8',
          weight: 1.5,
          fillColor: '#FFFFFF',
          fillOpacity: 1,
          interactive: true,
        })
          .bindTooltip(`Punto km ${sample.distanceFromStartKm.toFixed(1)}`, {
            direction: 'top',
          })
          .addTo(routeLayer);
      }
    }

    if (origin) {
      L.marker([origin.lat, origin.lon], {
        icon: buildEndpointIcon('A', '#15803D'),
        zIndexOffset: 700,
      })
        .bindTooltip(`Origen: ${escapeHtml(origin.label || 'Punto marcado')}`, {
          direction: 'top',
          offset: [0, -12],
        })
        .addTo(routeLayer);
    }

    if (destination) {
      L.marker([destination.lat, destination.lon], {
        icon: buildEndpointIcon('B', '#B91C1C'),
        zIndexOffset: 700,
      })
        .bindTooltip(`Destino: ${escapeHtml(destination.label || 'Punto marcado')}`, {
          direction: 'top',
          offset: [0, -12],
        })
        .addTo(routeLayer);
    }
  }, [route, origin, destination]);

  // Ajustar encuadre al calcular nueva ruta
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !route || route.polyline.length < 2) return;
    const bounds = L.latLngBounds(route.polyline);
    map.fitBounds(bounds, { padding: [64, 64], maxZoom: 13 });
  }, [route]);

  // Highlight de punto inspeccionado o zona de riesgo de frecuencia candidata
  useEffect(() => {
    const hl = highlightLayerRef.current;
    if (!hl) return;
    hl.clearLayers();

    if (highlightedCandidate?.puntoRiesgo) {
      const { lat, lon } = highlightedCandidate.puntoRiesgo;
      L.circle([lat, lon], {
        radius: 3500,
        color: '#D97706',
        weight: 2,
        fillColor: '#F59E0B',
        fillOpacity: 0.22,
        dashArray: '6 4',
        interactive: false,
      }).addTo(hl);

      L.circleMarker([lat, lon], {
        radius: 7,
        color: '#92400E',
        weight: 2,
        fillColor: '#FBBF24',
        fillOpacity: 1,
      })
        .bindTooltip(
          `Mayor riesgo para ${formatFreq(highlightedCandidate.frecuencia_mhz)} MHz · ${escapeHtml(highlightedCandidate.zonaRiesgo)}`,
          { direction: 'top' }
        )
        .addTo(hl);
    }

    if (inspectedPoint) {
      L.circleMarker([inspectedPoint.lat, inspectedPoint.lon], {
        radius: 7,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#0F172A',
        fillOpacity: 1,
        interactive: false,
      }).addTo(hl);
    }
  }, [highlightedCandidate, inspectedPoint]);

  // Centrar suavemente cuando el usuario selecciona un elemento desde el panel lateral
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.setView([focusTarget.lat, focusTarget.lon], focusTarget.zoom ?? Math.max(map.getZoom(), 11), {
      animate: true,
    });
  }, [focusTarget]);

  const modeHint =
    mapClickMode === 'set-origin'
      ? 'Haz clic en el mapa para fijar el Origen (A)'
      : mapClickMode === 'set-destination'
        ? 'Haz clic en el mapa para fijar el Destino (B)'
        : mapClickMode === 'pick-note'
          ? 'Haz clic en el mapa para ubicar la nota de interferencia'
          : null;

  return (
    <div className="relative h-full w-full" data-testid="sevilla-map-container">
      <div ref={containerRef} className="h-full w-full" />

      {modeHint && (
        <div
          role="status"
          className="pointer-events-none absolute top-4 left-1/2 z-[1000] -translate-x-1/2 rounded-lg border border-blue-200 bg-white/95 px-4 py-2 text-xs font-semibold text-blue-800 shadow-sm backdrop-blur-sm"
        >
          {modeHint}
        </div>
      )}

      {/* Leyenda cartográfica limpia */}
      <div className="absolute bottom-5 left-4 z-[900] rounded-lg border border-slate-200 bg-white/95 px-3 py-2.5 text-[11px] text-slate-700 shadow-sm backdrop-blur-sm">
        <div className="mb-1.5 font-semibold text-slate-900">Leyenda RF</div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
            <span>Alta potencia / Regional</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-600" aria-hidden="true" />
            <span>Comarcal / Media potencia</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-600" aria-hidden="true" />
            <span>Local / Municipal</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-0 w-0 border-x-[5px] border-b-[9px] border-x-transparent border-b-violet-600"
              aria-hidden="true"
            />
            <span>Nota de interferencia</span>
          </div>
          <div className="flex items-center gap-2 pt-0.5 text-slate-500">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-slate-600 bg-white"
              aria-hidden="true"
            />
            <span>Ubicación aproximada</span>
          </div>
        </div>
      </div>
    </div>
  );
}
