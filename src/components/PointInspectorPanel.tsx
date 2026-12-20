import { Flag, MapPin, Plus, X } from 'lucide-react';
import type { PointInspectionResult } from '../types/fm';
import { formatFreq, STATION_TYPE_STYLES } from '../utils/rfEngine';

interface PointInspectorPanelProps {
  inspection: PointInspectionResult;
  onClose: () => void;
  onSetOrigin: () => void;
  onSetDestination: () => void;
  onAddNoteAtPoint: (defaultFreq?: number) => void;
}

export default function PointInspectorPanel({
  inspection,
  onClose,
  onSetOrigin,
  onSetDestination,
  onAddNoteAtPoint,
}: PointInspectorPanelProps) {
  return (
    <aside
      aria-label="Inspección del punto seleccionado"
      className="absolute top-4 right-14 z-[1000] flex max-h-[calc(100vh-32px)] w-[336px] flex-col rounded-xl border border-slate-200 bg-white shadow-lg"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>Punto inspeccionado</span>
          </div>
          <h3 className="mt-0.5 truncate text-sm font-bold text-slate-900">
            {inspection.zona}
          </h3>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            {inspection.lat.toFixed(4)}, {inspection.lon.toFixed(4)}
            {inspection.distanciaCentroKm > 0.3 && (
              <span> · a {inspection.distanciaCentroKm} km del centro</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar inspección de punto"
          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Acciones rápidas en este punto */}
      <div className="grid grid-cols-3 gap-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <button
          type="button"
          onClick={onSetOrigin}
          className="flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 whitespace-nowrap"
        >
          <Flag className="h-3 w-3" aria-hidden="true" />
          Origen A
        </button>
        <button
          type="button"
          onClick={onSetDestination}
          className="flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap"
        >
          <Flag className="h-3 w-3" aria-hidden="true" />
          Destino B
        </button>
        <button
          type="button"
          onClick={() =>
            onAddNoteAtPoint(inspection.cleanestFrequencies[0]?.frecuencia_mhz)
          }
          className="flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-violet-700 transition-colors hover:bg-violet-50 whitespace-nowrap"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          Nota aquí
        </button>
      </div>

      <div className="sidebar-scroll flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* Resumen numérico */}
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Ocupadas:{' '}
            <strong className="font-mono text-slate-900 tabular-nums">
              {inspection.occupiedFreqCount}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span>
            Libres (sin solape):{' '}
            <strong className="font-mono text-emerald-700 tabular-nums">
              {inspection.freeCount}
            </strong>
          </span>
        </div>

        {/* Mejores frecuencias libres en este punto */}
        <div>
          <h4 className="mb-1.5 text-xs font-semibold text-slate-900">
            Frecuencias más limpias aquí
          </h4>
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {inspection.cleanestFrequencies.slice(0, 5).map((item) => (
              <div
                key={item.frecuencia_mhz}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs"
              >
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatFreq(item.frecuencia_mhz)} MHz
                </span>
                <span className="font-mono text-[11px] font-medium text-emerald-700 tabular-nums">
                  {item.limpiezaPct.toFixed(1)}% limpia
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Notas cercanas */}
        {inspection.nearbyNotes.length > 0 && (
          <div>
            <h4 className="mb-1.5 text-xs font-semibold text-violet-800">
              Notas de interferencia cercanas
            </h4>
            <div className="space-y-1.5">
              {inspection.nearbyNotes.map(({ note, distanceKm }) => (
                <div
                  key={note.id}
                  className="rounded-lg border border-violet-200 bg-violet-50/70 px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-violet-900 tabular-nums">
                      {formatFreq(note.frecuencia_mhz)} MHz
                    </span>
                    <span className="font-mono text-[10px] text-violet-700 tabular-nums">
                      {distanceKm} km
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-700">{note.texto}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Emisoras que llegan a este punto */}
        <div>
          <h4 className="mb-1.5 text-xs font-semibold text-slate-900">
            Emisoras en cobertura ({inspection.occupied.length})
          </h4>
          {inspection.occupied.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-500">
              No hay emisoras activas cuyo radio estimado alcance este punto.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {inspection.occupied.map(({ station, distanceKm }) => {
                const stStyle = STATION_TYPE_STYLES[station.tipo];
                return (
                  <div
                    key={station.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-mono font-semibold tabular-nums"
                          style={{ color: stStyle.color }}
                        >
                          {formatFreq(station.frecuencia_mhz)}
                        </span>
                        <span className="truncate font-medium text-slate-900">
                          {station.emisora}
                        </span>
                      </div>
                      <div className="truncate text-[10.5px] text-slate-500">
                        {station.municipio} · {stStyle.shortLabel}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[10.5px] text-slate-500 tabular-nums">
                      {distanceKm} km
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
