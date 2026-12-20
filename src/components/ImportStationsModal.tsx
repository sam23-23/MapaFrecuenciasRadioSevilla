import { useRef, useState, type ChangeEvent } from 'react';
import { RotateCcw, Upload, X } from 'lucide-react';
import type { RawStation } from '../types/fm';
import { parseStationsJson } from '../utils/rfEngine';

interface ImportStationsModalProps {
  isOpen: boolean;
  currentCount: number;
  isUsingCustomData: boolean;
  onClose: () => void;
  onApplyStations: (stations: RawStation[]) => void;
  onRestoreDefaults: () => void;
}

export default function ImportStationsModal({
  isOpen,
  currentCount,
  isUsingCustomData,
  onClose,
  onApplyStations,
  onRestoreDefaults,
}: ImportStationsModalProps) {
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonText(reader.result);
        setError(null);
      }
    };
    reader.onerror = () => {
      setError('No se pudo leer el archivo seleccionado.');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleValidateAndApply = () => {
    const result = parseStationsJson(jsonText);
    if (result.error || !result.stations) {
      setError(result.error || 'No se pudieron procesar las emisoras.');
      return;
    }
    setError(null);
    onApplyStations(result.stations);
    setJsonText('');
    setFileName(null);
    onClose();
  };

  const approxPreview = (() => {
    if (!jsonText.trim()) return null;
    const res = parseStationsJson(jsonText);
    if (!res.stations) return null;
    const missing = res.stations.filter(
      (s) => s.lat === null || s.lon === null
    ).length;
    return { total: res.stations.length, missing };
  })();

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-stations-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2
              id="import-stations-title"
              className="text-sm font-bold text-slate-900"
            >
              Actualizar frecuencias.json
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Cargando actualmente{' '}
              <span className="font-mono tabular-nums">{currentCount}</span>{' '}
              emisoras ({isUsingCustomData ? 'archivo personalizado' : 'base original'}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de importación"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">
                Subir archivo JSON local
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {fileName
                  ? `Archivo cargado: ${fileName}`
                  : 'Array de emisoras con campos emisora, frecuencia_mhz, municipio y radio_estimado_km.'}
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Elegir archivo
            </button>
          </div>

          <div>
            <label
              htmlFor="paste-stations-json"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              O pegar contenido JSON directamente
            </label>
            <textarea
              id="paste-stations-json"
              rows={7}
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setError(null);
              }}
              placeholder='[{"id":"mi_emisora","emisora":"Radio Ejemplo","frecuencia_mhz":94.2,"municipio":"Sevilla","centro_emisor":null,"lat":null,"lon":null,"tipo":"Local / Municipal","potencia_erp_kw":null,"potencia_estimada":true,"radio_estimado_km":10}]'
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[11.5px] text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {approxPreview && !error && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              JSON válido:{' '}
              <strong className="font-mono tabular-nums">
                {approxPreview.total}
              </strong>{' '}
              emisoras detectadas
              {approxPreview.missing > 0 && (
                <span>
                  {' '}
                  ({approxPreview.missing} sin coordenadas se resolverán como
                  aproximadas)
                </span>
              )}
              .
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {isUsingCustomData ? (
              <button
                type="button"
                onClick={() => {
                  onRestoreDefaults();
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restaurar original
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleValidateAndApply}
                disabled={!jsonText.trim()}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Aplicar datos
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
