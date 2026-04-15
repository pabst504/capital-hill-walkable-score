import type { LocationData } from '../data/locations';

const VALHALLA = 'https://valhalla1.openstreetmap.de';
const NOMINATIM = 'https://nominatim.openstreetmap.org';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteInfo {
  durationMin: number;
  distanceM: number;
  coordinates: [number, number][]; // [lat, lng] pairs for Leaflet
}

// ── Polyline decoder ─────────────────────────────────────────────────────────
// Valhalla encodes shapes as precision-6 polylines (1e-6 degree resolution).

function decodePolyline6(encoded: string): [number, number][] {
  const pts: [number, number][] = [];
  let idx = 0, lat = 0, lng = 0;
  while (idx < encoded.length) {
    let b: number, shift = 0, val = 0;
    do { b = encoded.charCodeAt(idx++) - 63; val |= (b & 0x1f) << shift; shift += 5; }
    while (b >= 0x20);
    lat += val & 1 ? ~(val >> 1) : val >> 1;

    shift = 0; val = 0;
    do { b = encoded.charCodeAt(idx++) - 63; val |= (b & 0x1f) << shift; shift += 5; }
    while (b >= 0x20);
    lng += val & 1 ? ~(val >> 1) : val >> 1;

    pts.push([lat / 1e6, lng / 1e6]);
  }
  return pts;
}

// ── Geocoding ────────────────────────────────────────────────────────────────

export async function geocodeAddress(address: string): Promise<LatLng | null> {
  const url = `${NOMINATIM}/search?format=json&q=${encodeURIComponent(address)}&limit=1&countrycodes=us`;
  try {
    const res = await fetch(url, { headers: { 'Accept-Language': 'en-US,en;q=0.9' } });
    const data = await res.json();
    if (!data.length) return null;
    return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
  } catch {
    return null;
  }
}

// ── Valhalla route (walking or driving) ──────────────────────────────────────
// Uses Valhalla's pedestrian or auto costing for accurate real-world times.
// Walking speed: ~5 km/h  |  OSRM foot profile was erroneously using ~21 km/h.

export async function getRoute(
  from: LatLng,
  to: LatLng,
  mode: 'walking' | 'driving' = 'walking'
): Promise<RouteInfo | null> {
  const body = {
    locations: [
      { lon: from.lng, lat: from.lat },
      { lon: to.lng, lat: to.lat },
    ],
    costing: mode === 'driving' ? 'auto' : 'pedestrian',
    directions_options: { units: 'km' },
  };
  try {
    const res = await fetch(`${VALHALLA}/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.error || !data.trip) return null;
    const summary = data.trip.summary;
    return {
      durationMin: summary.time / 60,
      distanceM: summary.length * 1000,
      coordinates: decodePolyline6(data.trip.legs[0].shape),
    };
  } catch {
    return null;
  }
}

// ── Valhalla matrix — all walking times in one call ──────────────────────────

export async function getWalkingMatrix(
  userCoords: LatLng,
  destinations: LocationData[]
): Promise<Array<{ durationMin: number | null; distanceM: number | null }>> {
  const body = {
    sources: [{ lon: userCoords.lng, lat: userCoords.lat }],
    targets: destinations.map(d => ({ lon: d.lng, lat: d.lat })),
    costing: 'pedestrian',
  };
  try {
    const res = await fetch(`${VALHALLA}/sources_to_targets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.error) return destinations.map(() => ({ durationMin: null, distanceM: null }));

    return (data.sources_to_targets[0] as Array<{ time: number | null; distance: number | null }>).map(
      cell => ({
        durationMin: cell.time !== null ? cell.time / 60 : null,
        distanceM:   cell.distance !== null ? cell.distance * 1000 : null,
      })
    );
  } catch {
    return destinations.map(() => ({ durationMin: null, distanceM: null }));
  }
}
