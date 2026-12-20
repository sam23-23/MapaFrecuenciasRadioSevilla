import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { InterferenceNote, RawStation } from '../types/fm';
import {
  analyzeRouteFrequencies,
  buildStraightLineRoute,
  filterStations,
  haversineKm,
  inspectMapPoint,
  parseNotesJson,
  parseStationsJson,
  resolveStations,
  sampleRoutePoints,
} from './rfEngine';

const rawJson = fs.readFileSync(
  path.resolve(process.cwd(), 'src/data/frecuencias.json'),
  'utf8'
);
const dataset: RawStation[] = JSON.parse(rawJson);

test('resolveStations resolves all 158 attached stations without null coordinates and preserves original fields', () => {
  const resolved = resolveStations(dataset);
  assert.equal(resolved.length, dataset.length);
  assert.equal(resolved.length, 158);

  const nullCount = dataset.filter((s) => s.lat === null || s.lon === null).length;
  const approxCount = resolved.filter((s) => s.isApproximate).length;
  assert.equal(approxCount, nullCount);
  assert.ok(approxCount > 0, 'Dataset should have approximate stations');

  for (const st of resolved) {
    assert.ok(Number.isFinite(st.resolvedLat), `Bad lat for ${st.id}`);
    assert.ok(Number.isFinite(st.resolvedLon), `Bad lon for ${st.id}`);
    assert.ok(
      st.resolvedLat >= 36.7 && st.resolvedLat <= 38.3,
      `Lat out of Seville area for ${st.id}: ${st.resolvedLat}`
    );
    assert.ok(
      st.resolvedLon >= -6.5 && st.resolvedLon <= -4.6,
      `Lon out of Seville area for ${st.id}: ${st.resolvedLon}`
    );
  }

  // Specific requirement: COPE Sevilla 99.6 keeps radio_estimado_km = 35 despite 0.5 kW nominal ERP
  const cope996 = resolved.find((s) => s.id === 'cope_sevilla_99_6_castilleja');
  assert.ok(cope996);
  assert.equal(cope996.radio_estimado_km, 35);
  assert.equal(cope996.potencia_erp_kw, 0.5);
  assert.equal(cope996.potencia_estimada, false);
});

test('resolveStations separates co-located stations deterministically so all icons remain clickable', () => {
  const resolved = resolveStations(dataset);
  const valencina = resolved.filter(
    (s) => s.lat === 37.41389 && s.lon === -6.06694
  );
  assert.ok(valencina.length >= 5);

  const displayKeys = new Set(
    valencina.map((s) => `${s.displayLat.toFixed(6)},${s.displayLon.toFixed(6)}`)
  );
  assert.equal(
    displayKeys.size,
    valencina.length,
    'Every co-located station must have a unique display coordinate'
  );
  // Real resolvedLat/Lon must remain untouched for coverage circles
  for (const st of valencina) {
    assert.equal(st.resolvedLat, 37.41389);
    assert.equal(st.resolvedLon, -6.06694);
    assert.equal(st.isColocated, true);
  }
});

test('haversineKm and sampleRoutePoints compute accurate distances and ~2 km spacing', () => {
  // Sevilla -> Dos Hermanas is ~12-13 km straight line
  const d = haversineKm(37.3891, -5.9845, 37.2829, -5.9209);
  assert.ok(d > 11 && d < 15, `Unexpected distance: ${d}`);

  const route = buildStraightLineRoute(
    { lat: 37.3891, lon: -5.9845, label: 'Sevilla' },
    { lat: 37.2829, lon: -5.9209, label: 'Dos Hermanas' },
    'Fallback',
    2
  );
  assert.equal(route.isFallbackStraightLine, true);
  assert.ok(route.samples.length >= 6);
  assert.equal(route.samples[0].distanceFromStartKm, 0);

  const empty = sampleRoutePoints([], 2);
  assert.equal(empty.samples.length, 0);
});

test('analyzeRouteFrequencies penalizes exact, adjacent ±0.1/±0.2 (higher for Alta potencia), and user notes', () => {
  const miniStations = resolveStations([
    {
      id: 'alta_100',
      emisora: 'Emisora Alta',
      frecuencia_mhz: 100.0,
      municipio: 'Sevilla',
      centro_emisor: null,
      lat: 37.3891,
      lon: -5.9845,
      tipo: 'Alta potencia / Regional',
      potencia_erp_kw: 40,
      potencia_estimada: false,
      radio_estimado_km: 50,
    },
    {
      id: 'local_104',
      emisora: 'Emisora Local',
      frecuencia_mhz: 104.0,
      municipio: 'Sevilla',
      centro_emisor: null,
      lat: 37.3891,
      lon: -5.9845,
      tipo: 'Local / Municipal',
      potencia_erp_kw: 0.05,
      potencia_estimada: false,
      radio_estimado_km: 50,
    },
  ]);

  const notes: InterferenceNote[] = [
    {
      id: 'n1',
      frecuencia_mhz: 95.0,
      texto: 'Ruido fuerte en Castilleja',
      lat: 37.3865,
      lon: -6.0531,
      zona: 'Castilleja de la Cuesta',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const samples = [{ lat: 37.3891, lon: -5.9845, distanceFromStartKm: 0 }];
  const all = analyzeRouteFrequencies(samples, miniStations, notes, { topN: 250 });

  const byFreq = (f: number) => all.find((c) => c.frecuencia_mhz === f)!;
  // Exact hits must be worse than adjacent hits
  assert.ok(byFreq(100.0).limpiezaPct < byFreq(100.1).limpiezaPct);
  assert.ok(byFreq(100.1).limpiezaPct < byFreq(100.2).limpiezaPct);
  // High power adjacent penalty must be stronger than local adjacent penalty
  assert.ok(byFreq(100.1).limpiezaPct < byFreq(104.1).limpiezaPct);
  assert.ok(byFreq(100.2).limpiezaPct < byFreq(104.2).limpiezaPct);
  // User note must penalize 95.0 compared to clean 92.0
  assert.ok(byFreq(95.0).limpiezaPct < byFreq(92.0).limpiezaPct);
  assert.equal(byFreq(95.0).tipoRiesgo, 'nota');
  assert.equal(byFreq(92.0).limpiezaPct, 100);
});

test('inspectMapPoint identifies occupied vs free frequencies and nearest municipality', () => {
  const resolved = resolveStations(dataset);
  const res = inspectMapPoint(37.3891, -5.9845, resolved, []);
  assert.equal(res.zona, 'Sevilla');
  assert.ok(res.occupied.length > 10);
  assert.ok(res.freeCount > 0);
  assert.equal(res.cleanestFrequencies.length, 8);
});

test('filterStations filters by frequency range, station type, and free text', () => {
  const resolved = resolveStations(dataset);
  const filtered = filterStations(resolved, {
    minFreq: 99.0,
    maxFreq: 100.0,
    enabledTypes: {
      'Alta potencia / Regional': true,
      'Comarcal / Media potencia': false,
      'Local / Municipal': false,
    },
    searchQuery: 'cope',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'cope_sevilla_99_6_castilleja');
});

test('parseStationsJson and parseNotesJson validate inputs cleanly', () => {
  const bad = parseStationsJson('{broken');
  assert.ok(bad.error);
  const empty = parseStationsJson('[]');
  assert.ok(empty.error);
  const okStations = parseStationsJson(
    JSON.stringify([
      {
        id: 'test_1',
        emisora: 'Test FM',
        frecuencia_mhz: 91.5,
        municipio: 'Sevilla',
        centro_emisor: null,
        lat: null,
        lon: null,
        tipo: 'Local / Municipal',
        potencia_erp_kw: null,
        potencia_estimada: true,
        radio_estimado_km: 10,
      },
    ])
  );
  assert.equal(okStations.error, undefined);
  assert.equal(okStations.stations?.length, 1);

  const badNote = parseNotesJson(
    JSON.stringify([{ frecuencia_mhz: 112.0, texto: 'fuera de banda' }])
  );
  assert.ok(badNote.error);

  const okNote = parseNotesJson(
    JSON.stringify([{ frecuencia_mhz: 98.5, texto: 'Ruido leve', lat: null, lon: null }])
  );
  assert.equal(okNote.error, undefined);
  assert.equal(okNote.notes?.length, 1);
});
