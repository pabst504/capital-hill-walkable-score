import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ALL_LOCATIONS } from '../data/locations';
import type { LatLng } from '../utils/api';
import { formatMin, formatDist } from '../utils/scoring';
import type { AnalysisResults, LocationResult } from '../types';

// ── Category config ──────────────────────────────────────────────────────────

const CAT_COLOR: Record<string, string> = {
  restaurant: '#f97316',
  metro:       '#3b82f6',
  grocery:     '#22c55e',
  convenience: '#a855f7',
  user:        '#ef4444',
};

const CAT_LABEL: Record<string, string> = {
  restaurant: 'R',
  metro:      'M',
  grocery:    'G',
  convenience:'C',
};

// ── Simplified circular markers ──────────────────────────────────────────────

function makeMarker(color: string, label: string, size = 28): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:${size}px;height:${size}px;
      background:${color};
      border-radius:50%;
      border:2.5px solid rgba(255,255,255,0.9);
      box-shadow:0 1px 5px rgba(0,0,0,.4);
      display:flex;align-items:center;justify-content:center;
      font-size:${Math.round(size * 0.43)}px;
      font-weight:700;
      font-family:-apple-system,sans-serif;
      color:#fff;
      letter-spacing:-0.5px;
      cursor:pointer;
    ">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function makeUserMarker(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:36px;height:36px;
      background:#ef4444;
      border-radius:50%;
      border:3px solid rgba(255,255,255,0.95);
      box-shadow:0 2px 10px rgba(239,68,68,.5);
      display:flex;align-items:center;justify-content:center;
      font-size:16px;
      cursor:pointer;
    ">★</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -22],
  });
}

// ── Tile URLs ────────────────────────────────────────────────────────────────

const TILES = {
  light: {
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
};

// ── Map bounds fitter ────────────────────────────────────────────────────────

function MapBoundsFitter({
  userCoords,
  results,
}: {
  userCoords: LatLng | null;
  results: AnalysisResults | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (!userCoords) return;
    const pts: [number, number][] = [[userCoords.lat, userCoords.lng]];
    if (results) {
      results.restaurants.forEach(r => pts.push([r.location.lat, r.location.lng]));
      results.metros.slice(0, 2).forEach(m => pts.push([m.location.lat, m.location.lng]));
      pts.push([results.grocery.safeway.location.lat,    results.grocery.safeway.location.lng]);
      pts.push([results.grocery.traderJoes.location.lat, results.grocery.traderJoes.location.lng]);
      pts.push([results.convenience[0].location.lat,     results.convenience[0].location.lng]);
    }
    map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 15, animate: true });
  }, [userCoords, results, map]);
  return null;
}

// ── Route line helper ────────────────────────────────────────────────────────

function RouteLine({
  result,
  color,
  opacity = 0.75,
  dash,
}: {
  result: LocationResult;
  color: string;
  opacity?: number;
  dash?: string;
}) {
  if (!result.route) return null;
  return (
    <Polyline
      positions={result.route.coordinates}
      pathOptions={{ color, opacity, dashArray: dash, weight: 3 }}
    />
  );
}

// ── Walk-time popup helper ───────────────────────────────────────────────────

function walkInfo(locId: string, results: AnalysisResults | null): string {
  if (!results) return '';
  const r = results.restaurants.find(x => x.location.id === locId);
  if (r?.walkMinutes != null) return `🚶 ${formatMin(r.walkMinutes)}`;
  const m = results.metros.find(x => x.location.id === locId);
  if (m?.walkMinutes != null) return `🚶 ${formatMin(m.walkMinutes)}`;
  if (locId === 'safeway') {
    const parts: string[] = [];
    if (results.grocery.safeway.walkMinutes != null)
      parts.push(`🚶 ${formatMin(results.grocery.safeway.walkMinutes)}`);
    if (results.grocery.safeway.driveInfo)
      parts.push(`🚗 ${formatMin(results.grocery.safeway.driveInfo.durationMin)} · ${formatDist(results.grocery.safeway.driveInfo.distanceM)} drive`);
    return parts.join('  ');
  }
  if (locId === 'trader-joes' && results.grocery.traderJoes.walkMinutes != null)
    return `🚶 ${formatMin(results.grocery.traderJoes.walkMinutes)}`;
  const c = results.convenience.find(x => x.location.id === locId);
  if (c?.walkMinutes != null) return `🚶 ${formatMin(c.walkMinutes)}`;
  return '';
}

// ── Main component ───────────────────────────────────────────────────────────

const CAPITOL_HILL: [number, number] = [38.885, -76.992];

interface MapViewProps {
  userCoords: LatLng | null;
  results: AnalysisResults | null;
  loading: boolean;
  theme: 'light' | 'dark';
}

export function MapView({ userCoords, results, loading, theme }: MapViewProps) {
  const tile = TILES[theme];

  return (
    <div style={{ position: 'relative', height: '100%', minHeight: 300 }}>
      <MapContainer
        center={CAPITOL_HILL}
        zoom={14}
        style={{ height: '100%', width: '100%', borderRadius: 12 }}
        zoomControl
      >
        <TileLayer url={tile.url} attribution={tile.attribution} />

        {/* Destination markers */}
        {ALL_LOCATIONS.map(loc => (
          <Marker
            key={loc.id}
            position={[loc.lat, loc.lng]}
            icon={makeMarker(CAT_COLOR[loc.category], CAT_LABEL[loc.category])}
          >
            <Popup>
              <strong style={{ fontSize: 13 }}>{loc.name}</strong>
              <br />
              <span style={{ color: '#6b7280', fontSize: 11 }}>{loc.address}</span>
              {results && walkInfo(loc.id, results) && (
                <><br /><span style={{ fontSize: 12 }}>{walkInfo(loc.id, results)}</span></>
              )}
            </Popup>
          </Marker>
        ))}

        {/* User location */}
        {userCoords && (
          <Marker position={[userCoords.lat, userCoords.lng]} icon={makeUserMarker()} zIndexOffset={1000}>
            <Popup><strong>Your Location</strong></Popup>
          </Marker>
        )}

        {/* Routes */}
        {results && (
          <>
            {results.restaurants.map(r => (
              <RouteLine key={r.location.id} result={r} color={CAT_COLOR.restaurant} />
            ))}
            {results.metros.slice(0, 2).map((m, i) => (
              <RouteLine
                key={m.location.id} result={m} color={CAT_COLOR.metro}
                opacity={i === 0 ? 0.85 : 0.45} dash={i === 1 ? '6 5' : undefined}
              />
            ))}
            <RouteLine
              result={results.grocery.safeway} color={CAT_COLOR.grocery}
              opacity={results.grocery.closestWalking === 'safeway' ? 0.85 : 0.35}
              dash={results.grocery.closestWalking !== 'safeway' ? '5 7' : undefined}
            />
            <RouteLine
              result={results.grocery.traderJoes} color={CAT_COLOR.grocery}
              opacity={results.grocery.closestWalking === 'traderJoes' ? 0.85 : 0.35}
              dash={results.grocery.closestWalking !== 'traderJoes' ? '5 7' : undefined}
            />
            {results.grocery.safeway.driveInfo && (
              <Polyline
                positions={results.grocery.safeway.driveInfo.coordinates}
                pathOptions={{ color: '#06b6d4', weight: 2.5, opacity: 0.6, dashArray: '8 5' }}
              />
            )}
            <RouteLine result={results.convenience[0]} color={CAT_COLOR.convenience} />
          </>
        )}

        <MapBoundsFitter userCoords={userCoords} results={results} />
      </MapContainer>

      {/* Loading overlay */}
      {loading && (
        <div style={{
          position: 'absolute', inset: 0, borderRadius: 12, zIndex: 1001,
          background: theme === 'dark' ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.75)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
        }}>
          <div className="spinner" />
          <p style={{ margin: 0, fontWeight: 500, color: theme === 'dark' ? '#94a3b8' : '#374151' }}>
            Calculating routes…
          </p>
        </div>
      )}

      {/* Compact legend */}
      <div className="map-legend">
        {[
          { color: CAT_COLOR.restaurant, label: 'Dining' },
          { color: CAT_COLOR.metro,      label: 'Metro' },
          { color: CAT_COLOR.grocery,    label: 'Grocery' },
          { color: CAT_COLOR.convenience,label: 'Convenience' },
        ].map(({ color, label }) => (
          <span key={label} className="legend-item">
            <span className="legend-dot" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
