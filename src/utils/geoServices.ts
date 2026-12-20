import type { GeoPoint, RouteData } from '../types/fm';
import { buildStraightLineRoute, sampleRoutePoints } from './rfEngine';

/**
 * Límites aproximados de la provincia de Sevilla para acotar búsquedas en Nominatim.
 * Formato Nominatim viewbox: left(minLon), top(maxLat), right(maxLon), bottom(minLat)
 */
const SEVILLA_VIEWBOX = '-6.55,38.20,-4.62,36.82';

export interface GeocodeCandidate {
  lat: number;
  lon: number;
  displayName: string;
  shortLabel: string;
}

export async function geocodeSevilla(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeCandidate[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('q', `${trimmed}, Sevilla, España`);
  url.searchParams.set('viewbox', SEVILLA_VIEWBOX);
  url.searchParams.set('bounded', '1');
  url.searchParams.set('limit', '5');
  url.searchParams.set('accept-language', 'es');
  url.searchParams.set('countrycodes', 'es');

  const response = await fetch(url.toString(), {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Nominatim respondió con estado ${response.status}`);
  }

  const data = (await response.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
    name?: string;
  }>;

  return data.map((item) => {
    const parts = item.display_name.split(',').map((p) => p.trim());
    const shortLabel =
      item.name?.trim() ||
      parts.slice(0, 2).join(', ') ||
      item.display_name;
    return {
      lat: Number(item.lat),
      lon: Number(item.lon),
      displayName: item.display_name,
      shortLabel,
    };
  });
}

/**
 * Calcula la ruta por carretera mediante OSRM público.
 * Si falla, expira (timeout de 6 s) o devuelve error, traza una línea recta
 * muestreada cada ~2 km entre origen y destino con aviso explícito.
 */
export async function fetchRoadRoute(
  origin: GeoPoint,
  destination: GeoPoint,
  stepKm = 2
): Promise<RouteData> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6500);

  try {
    const coords = `${origin.lon.toFixed(6)},${origin.lat.toFixed(6)};${destination.lon.toFixed(6)},${destination.lat.toFixed(6)}`;
    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;

    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
      }>;
    };

    const first = payload.routes?.[0];
    if (
      payload.code !== 'Ok' ||
      !first ||
      !first.geometry?.coordinates?.length
    ) {
      throw new Error('OSRM no devolvió una ruta válida');
    }

    const polyline: [number, number][] = first.geometry.coordinates.map(
      ([lon, lat]) => [lat, lon]
    );
    const { samples, totalDistanceKm } = sampleRoutePoints(polyline, stepKm);
    const osrmKm = Number((first.distance / 1000).toFixed(2));

    return {
      origin,
      destination,
      polyline,
      samples,
      totalDistanceKm: osrmKm || totalDistanceKm,
      durationMin: Math.max(1, Math.round(first.duration / 60)),
      isFallbackStraightLine: false,
      warningMessage: null,
    };
  } catch (err) {
    const reason =
      err instanceof DOMException && err.name === 'AbortError'
        ? 'el servidor OSRM tardó demasiado en responder'
        : 'no se pudo conectar con el servicio de rutas OSRM';
    return buildStraightLineRoute(
      origin,
      destination,
      `Aviso: ${reason}. Se ha trazado una línea recta muestreada cada ~${stepKm} km como estimación.`,
      stepKm
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}
