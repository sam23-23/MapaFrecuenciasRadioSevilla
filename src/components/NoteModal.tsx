import { useEffect, useState, type FormEvent } from 'react';
import { MapPin, X } from 'lucide-react';
import type { InterferenceNote } from '../types/fm';
import { findNearestMunicipality } from '../utils/rfEngine';

interface NoteModalProps {
  isOpen: boolean;
  editingNote: InterferenceNote | null;
  initialFreq: number;
  initialLat: number | null;
  initialLon: number | null;
  initialZona: string | null;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    frecuencia_mhz: number;
    texto: string;
    lat: number | null;
    lon: number | null;
    zona: string | null;
  }) => void;
  onRequestPickOnMap: (draft: {
    id?: string;
    frecuencia_mhz: number;
    texto: string;
  }) => void;
}

export default function NoteModal({
  isOpen,
  editingNote,
  initialFreq,
  initialLat,
  initialLon,
  initialZona,
  onClose,
  onSave,
  onRequestPickOnMap,
}: NoteModalProps) {
  const [freqStr, setFreqStr] = useState('98.0');
  const [texto, setTexto] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);
  const [zona, setZona] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFreqStr((editingNote?.frecuencia_mhz ?? initialFreq).toFixed(1));
    setTexto(editingNote?.texto ?? '');
    const nextLat = editingNote ? editingNote.lat : initialLat;
    const nextLon = editingNote ? editingNote.lon : initialLon;
    setLat(nextLat);
    setLon(nextLon);
    setZona(
      editingNote
        ? editingNote.zona
        : initialZona ??
          (nextLat !== null && nextLon !== null
            ? findNearestMunicipality(nextLat, nextLon).label
            : null)
    );
    setError(null);
  }, [isOpen, editingNote, initialFreq, initialLat, initialLon, initialZona]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const freq = Number(freqStr.replace(',', '.'));
    if (!Number.isFinite(freq) || freq < 87.5 || freq > 108.0) {
      setError('Introduce una frecuencia válida entre 87.5 y 108.0 MHz.');
      return;
    }
    const cleanText = texto.trim();
    if (!cleanText) {
      setError('Escribe una breve descripción de la interferencia o nota.');
      return;
    }

    onSave({
      id: editingNote?.id,
      frecuencia_mhz: Number(freq.toFixed(1)),
      texto: cleanText,
      lat,
      lon,
      zona:
        lat !== null && lon !== null
          ? zona || findNearestMunicipality(lat, lon).label
          : null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 id="note-modal-title" className="text-sm font-bold text-slate-900">
            {editingNote
              ? 'Editar nota de interferencia'
              : 'Añadir nota de interferencia'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de nota"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div>
            <label
              htmlFor="note-freq-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Frecuencia (MHz)
            </label>
            <input
              id="note-freq-input"
              type="number"
              min="87.5"
              max="108.0"
              step="0.1"
              value={freqStr}
              onChange={(e) => setFreqStr(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              required
            />
          </div>

          <div>
            <label
              htmlFor="note-text-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Descripción
            </label>
            <textarea
              id="note-text-input"
              rows={3}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ej.: ruido fuerte en Castilleja al pasar por la A-49"
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              required
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                <span>Ubicación en mapa (opcional)</span>
              </div>
              {lat !== null && lon !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setLat(null);
                    setLon(null);
                    setZona(null);
                  }}
                  className="text-[11px] font-medium text-slate-500 underline hover:text-slate-800"
                >
                  Quitar ubicación
                </button>
              )}
            </div>

            {lat !== null && lon !== null ? (
              <div className="mt-1.5 font-mono text-[11px] text-slate-600 tabular-nums">
                {zona ? `${zona} · ` : ''}
                {lat.toFixed(4)}, {lon.toFixed(4)}
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-slate-500">
                Sin coordenadas concretas: se aplicará una penalización preventiva
                general en esa frecuencia.
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                const parsed = Number(freqStr.replace(',', '.'));
                onRequestPickOnMap({
                  id: editingNote?.id,
                  frecuencia_mhz:
                    Number.isFinite(parsed) && parsed >= 87.5 && parsed <= 108.0
                      ? Number(parsed.toFixed(1))
                      : 98.0,
                  texto,
                });
              }}
              className="mt-2.5 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              Seleccionar punto en el mapa
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              {editingNote ? 'Guardar cambios' : 'Guardar nota'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
