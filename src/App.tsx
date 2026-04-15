import { useState, useEffect, type KeyboardEvent } from 'react';
import { MapView } from './components/MapView';
import { RESTAURANTS, METROS, GROCERY, CONVENIENCE, ALL_LOCATIONS } from './data/locations';
import { geocodeAddress, getWalkingMatrix, getRoute, type LatLng, type RouteInfo } from './utils/api';
import {
  scoreFromMinutes,
  getScoreLabel,
  getScoreColor,
  getScoreBg,
  formatMin,
  formatDist,
} from './utils/scoring';
import type { AnalysisResults, LocationResult, SafewayResult } from './types';
import './App.css';

// ── Score badge ──────────────────────────────────────────────────────────────

function ScoreBadge({ score, large }: { score: number; large?: boolean }) {
  const size = large ? 72 : 48;
  const fontSize = large ? 26 : 18;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: getScoreBg(score),
        border: `3px solid ${getScoreColor(score)}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <span style={{ fontWeight: 700, fontSize, color: getScoreColor(score), lineHeight: 1 }}>
        {score}
      </span>
      <span style={{ fontSize: large ? 11 : 9, color: getScoreColor(score), opacity: 0.8 }}>/10</span>
    </div>
  );
}

// ── Individual location row ──────────────────────────────────────────────────

function LocationRow({
  name,
  walk,
  drive,
  badge,
  dim,
}: {
  name: string;
  walk?: string | null;
  drive?: string | null;
  badge?: string;
  dim?: boolean;
}) {
  return (
    <div className="loc-row" style={{ opacity: dim ? 0.5 : 1 }}>
      {badge && <span className="rank-badge">{badge}</span>}
      <span className="loc-row-name">{name}</span>
      <div className="loc-row-times">
        {walk && <div className="loc-row-walk">🚶 {walk}</div>}
        {drive && <div className="loc-row-drive">🚗 {drive}</div>}
      </div>
    </div>
  );
}

// ── Category card ────────────────────────────────────────────────────────────

function CategoryCard({
  icon,
  title,
  score,
  accentColor,
  children,
}: {
  icon: string;
  title: string;
  score: number;
  accentColor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="category-card" style={{ borderLeft: `4px solid ${accentColor}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18 }}>{icon}</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>{title}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {scoreLabel(score, title)}
            </div>
          </div>
        </div>
        <ScoreBadge score={score} />
      </div>
      {children}
    </div>
  );
}

function scoreLabel(score: number, category: string): string {
  if (category.includes('Restaurant') || category.includes('Bar')) {
    if (score >= 9) return '< 12 min avg walk';
    if (score >= 7) return '12–18 min avg walk';
    if (score >= 5) return '18–24 min avg walk';
    return '> 24 min avg walk';
  }
  if (category.includes('Metro')) {
    if (score >= 9) return '< 10 min walk';
    if (score >= 7) return '10–15 min walk';
    if (score >= 5) return '15–20 min walk';
    return '> 20 min walk';
  }
  if (score >= 9) return '< 15 min walk';
  if (score >= 7) return '15–22 min walk';
  if (score >= 5) return '22–30 min walk';
  return '> 30 min walk';
}

// ── Example chips ────────────────────────────────────────────────────────────

const EXAMPLES = [
  '800 A St SE, Washington DC 20003',
  '1300 13th St SE, Washington DC 20003',
  '200 19th St SE, Washington DC 20003',
];

// ── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  );
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<LatLng | null>(null);
  const [results, setResults] = useState<AnalysisResults | null>(null);

  // Apply theme to <html> so CSS vars cascade everywhere
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Also listen for OS-level changes (only if user hasn't manually toggled)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) =>
      setTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  async function handleAnalyze() {
    const trimmed = address.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setResults(null);

    try {
      // 1. Geocode
      const coords = await geocodeAddress(trimmed);
      if (!coords) {
        setError('Address not found. Try adding ", Washington DC" to your address.');
        setLoading(false);
        return;
      }
      setUserCoords(coords);

      // 2. Valhalla matrix — all 13 walking times in one call (accurate ~5 km/h pedestrian)
      // Indices: 0-2 = restaurants, 3-6 = metros, 7-8 = grocery [safeway, traderJoes], 9-12 = convenience
      const matrix = await getWalkingMatrix(coords, ALL_LOCATIONS);
      const restaurantMins = matrix.slice(0, 3).map(m => m.durationMin);
      const metroMins     = matrix.slice(3, 7).map(m => m.durationMin);
      const groceryMins   = matrix.slice(7, 9).map(m => m.durationMin);
      const convMins      = matrix.slice(9, 13).map(m => m.durationMin);

      // 3. Sort metros & convenience by walk time
      const sortedMetros = METROS.map((loc, i) => ({ loc, mins: metroMins[i] }))
        .sort((a, b) => (a.mins ?? 9999) - (b.mins ?? 9999));
      const sortedConv = CONVENIENCE.map((loc, i) => ({ loc, mins: convMins[i] }))
        .sort((a, b) => (a.mins ?? 9999) - (b.mins ?? 9999));

      // 4. Determine closest grocery by walking
      const safewayMin   = groceryMins[0] ?? 9999;
      const traderJoeMin = groceryMins[1] ?? 9999;
      const closestWalking: 'safeway' | 'traderJoes' =
        safewayMin <= traderJoeMin ? 'safeway' : 'traderJoes';

      // 5. Fetch route geometries in parallel (Valhalla walking + driving)
      const [
        rRoute0, rRoute1, rRoute2,
        m0Route, m1Route,
        gSafewayWalk, gTJWalk,
        cRoute,
        safewayDrive,
      ] = await Promise.all([
        getRoute(coords, RESTAURANTS[0]),
        getRoute(coords, RESTAURANTS[1]),
        getRoute(coords, RESTAURANTS[2]),
        getRoute(coords, sortedMetros[0].loc),
        getRoute(coords, sortedMetros[1].loc),
        getRoute(coords, GROCERY[0]),            // Safeway walk
        getRoute(coords, GROCERY[1]),            // Trader Joe's walk
        getRoute(coords, sortedConv[0].loc),
        getRoute(coords, GROCERY[0], 'driving'), // Safeway drive
      ]);

      // 6. Build LocationResult objects
      // Use matrix times for ranking; use route geometry from individual calls
      const restaurantResults: LocationResult[] = [
        { location: RESTAURANTS[0], walkMinutes: restaurantMins[0], route: rRoute0 },
        { location: RESTAURANTS[1], walkMinutes: restaurantMins[1], route: rRoute1 },
        { location: RESTAURANTS[2], walkMinutes: restaurantMins[2], route: rRoute2 },
      ];

      const metroRouteMap: Record<string, RouteInfo | null> = {
        [sortedMetros[0].loc.id]: m0Route,
        [sortedMetros[1].loc.id]: m1Route,
      };
      const metroResults: LocationResult[] = sortedMetros.map(({ loc, mins }) => ({
        location: loc,
        walkMinutes: mins,
        route: metroRouteMap[loc.id] ?? null,
      }));

      const safewayResult: SafewayResult = {
        location: GROCERY[0],
        walkMinutes: groceryMins[0],
        route: gSafewayWalk,
        driveInfo: safewayDrive,
      };
      const traderJoesResult: LocationResult = {
        location: GROCERY[1],
        walkMinutes: groceryMins[1],
        route: gTJWalk,
      };

      const convRouteMap: Record<string, RouteInfo | null> = {
        [sortedConv[0].loc.id]: cRoute,
      };
      const convResults: LocationResult[] = sortedConv.map(({ loc, mins }) => ({
        location: loc,
        walkMinutes: mins,
        route: convRouteMap[loc.id] ?? null,
      }));

      // 7. Compute scores
      const validRestMins = restaurantMins.filter((m): m is number => m !== null);
      const avgRestaurant = validRestMins.length
        ? validRestMins.reduce((a, b) => a + b, 0) / validRestMins.length
        : null;

      const restaurantScore = scoreFromMinutes(avgRestaurant, 12);
      const metroScore      = scoreFromMinutes(sortedMetros[0].mins, 10);
      const closestGrocMin  = Math.min(safewayMin, traderJoeMin);
      const groceryScore    = scoreFromMinutes(closestGrocMin >= 9999 ? null : closestGrocMin, 15);
      const convScore       = scoreFromMinutes(sortedConv[0].mins, 15);
      const overallScore    =
        Math.round(((restaurantScore + metroScore + groceryScore + convScore) / 4) * 10) / 10;

      setResults({
        restaurants: restaurantResults,
        restaurantScore,
        metros: metroResults,
        metroScore,
        grocery: { safeway: safewayResult, traderJoes: traderJoesResult, closestWalking },
        groceryScore,
        convenience: convResults,
        convenienceScore: convScore,
        overallScore,
      });
    } catch (err) {
      console.error(err);
      setError('Something went wrong calculating distances. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') handleAnalyze();
  }

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="app-header">
        <div className="header-inner">
          <div style={{ flex: 1 }}>
            <h1 className="app-title">🏛️ Capitol Hill Walk Score</h1>
            <p className="app-subtitle">Enter an address to see walking distances to Capitol Hill's best spots</p>
          </div>
          <button
            className="theme-toggle"
            onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle dark/light mode"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      <div className="content-wrapper">
        {/* ── Left panel ── */}
        <div className="left-panel">
          {/* Address input */}
          <div className="input-card">
            <label className="input-label">Your Address</label>
            <div className="input-row">
              <input
                className="address-input"
                type="text"
                placeholder="e.g. 800 A St SE, Washington DC 20003"
                value={address}
                onChange={e => setAddress(e.target.value)}
                onKeyDown={handleKey}
                disabled={loading}
              />
              <button
                className="analyze-btn"
                onClick={handleAnalyze}
                disabled={loading || !address.trim()}
              >
                {loading ? '…' : 'Analyze'}
              </button>
            </div>

            {/* Example addresses */}
            <div className="examples-row">
              <span className="examples-label">Try:</span>
              {EXAMPLES.map(ex => (
                <button
                  key={ex}
                  className="example-chip"
                  onClick={() => {
                    setAddress(ex);
                    // slight delay to allow state to update, then analyze
                    setTimeout(() => {
                      setAddress(ex);
                    }, 0);
                  }}
                >
                  {ex.split(',')[0]}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="error-box">⚠️ {error}</div>
          )}

          {/* Mobile-only map */}
          <div className="mobile-map-wrapper">
            <MapView userCoords={userCoords} results={results} loading={loading} theme={theme} />
          </div>

          {/* ── Results ── */}
          {results && (
            <div className="results-section">
              {/* Overall score */}
              <div className="overall-card">
                <div style={{ flex: 1 }}>
                  <div className="overall-label">Overall Walk Score</div>
                  <div
                    className="overall-score-num"
                    style={{ color: getScoreColor(results.overallScore) }}
                  >
                    {results.overallScore}
                    <span style={{ fontSize: 18, fontWeight: 400, color: '#94a3b8' }}>/10</span>
                  </div>
                  <div className="overall-tag" style={{ color: getScoreColor(results.overallScore) }}>
                    {getScoreLabel(results.overallScore)}
                  </div>

                  {/* Score bar */}
                  <div className="score-bar-track">
                    <div
                      className="score-bar-fill"
                      style={{
                        width: `${results.overallScore * 10}%`,
                        background: getScoreColor(results.overallScore),
                      }}
                    />
                  </div>

                  <div className="score-breakdown">
                    {[
                      { label: '🍽 Dining', score: results.restaurantScore },
                      { label: '🚇 Metro', score: results.metroScore },
                      { label: '🛒 Grocery', score: results.groceryScore },
                      { label: '🏪 Convenience', score: results.convenienceScore },
                    ].map(({ label, score }) => (
                      <div key={label} className="mini-score">
                        <span className="mini-score-label">{label}</span>
                        <span
                          className="mini-score-val"
                          style={{ color: getScoreColor(score) }}
                        >
                          {score}/10
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <ScoreBadge score={results.overallScore} large />
              </div>

              {/* Restaurants card */}
              <CategoryCard
                icon="🍽️"
                title="Restaurants & Bars"
                score={results.restaurantScore}
                accentColor="#f97316"
              >
                {results.restaurants.map(r => (
                  <LocationRow
                    key={r.location.id}
                    name={r.location.name}
                    walk={
                      r.walkMinutes !== null
                        ? `${formatMin(r.walkMinutes)}${r.route ? ` · ${formatDist(r.route.distanceM)}` : ''}`
                        : 'N/A'
                    }
                  />
                ))}
                <div className="threshold-note">Target: under 12 min walk for full score</div>
              </CategoryCard>

              {/* Metro card */}
              <CategoryCard
                icon="🚇"
                title="Metro Stops"
                score={results.metroScore}
                accentColor="#3b82f6"
              >
                {results.metros.slice(0, 2).map((m, i) => (
                  <LocationRow
                    key={m.location.id}
                    name={m.location.name}
                    badge={i === 0 ? '1st' : '2nd'}
                    walk={
                      m.walkMinutes !== null
                        ? `${formatMin(m.walkMinutes)}${m.route ? ` · ${formatDist(m.route.distanceM)}` : ''}`
                        : 'N/A'
                    }
                  />
                ))}
                {results.metros.length > 2 && (
                  <div className="also-nearby">
                    <span style={{ fontWeight: 600 }}>Also nearby:</span>{' '}
                    {results.metros
                      .slice(2)
                      .map(m => `${m.location.name} (${formatMin(m.walkMinutes)})`)
                      .join(', ')}
                  </div>
                )}
                <div className="threshold-note">Target: under 10 min walk for full score</div>
              </CategoryCard>

              {/* Grocery card */}
              <CategoryCard
                icon="🛒"
                title="Grocery Stores"
                score={results.groceryScore}
                accentColor="#22c55e"
              >
                <LocationRow
                  name={results.grocery.safeway.location.name}
                  badge={results.grocery.closestWalking === 'safeway' ? '🏆 Walk' : 'Walk'}
                  walk={
                    results.grocery.safeway.walkMinutes !== null
                      ? `${formatMin(results.grocery.safeway.walkMinutes)}${
                          results.grocery.safeway.route
                            ? ` · ${formatDist(results.grocery.safeway.route.distanceM)}`
                            : ''
                        }`
                      : 'N/A'
                  }
                  drive={
                    results.grocery.safeway.driveInfo
                      ? `${formatMin(results.grocery.safeway.driveInfo.durationMin)} · ${formatDist(
                          results.grocery.safeway.driveInfo.distanceM
                        )}`
                      : undefined
                  }
                  dim={results.grocery.closestWalking !== 'safeway'}
                />
                <LocationRow
                  name={results.grocery.traderJoes.location.name}
                  badge={results.grocery.closestWalking === 'traderJoes' ? '🏆 Walk' : 'Walk'}
                  walk={
                    results.grocery.traderJoes.walkMinutes !== null
                      ? `${formatMin(results.grocery.traderJoes.walkMinutes)}${
                          results.grocery.traderJoes.route
                            ? ` · ${formatDist(results.grocery.traderJoes.route.distanceM)}`
                            : ''
                        }`
                      : 'N/A'
                  }
                  dim={results.grocery.closestWalking !== 'traderJoes'}
                />
                <div className="threshold-note">Score based on closest walking option · Target: under 15 min</div>
              </CategoryCard>

              {/* Convenience card */}
              <CategoryCard
                icon="🏪"
                title="Convenience Stores"
                score={results.convenienceScore}
                accentColor="#a855f7"
              >
                <LocationRow
                  name={results.convenience[0].location.name}
                  badge="🏆"
                  walk={
                    results.convenience[0].walkMinutes !== null
                      ? `${formatMin(results.convenience[0].walkMinutes)}${
                          results.convenience[0].route
                            ? ` · ${formatDist(results.convenience[0].route.distanceM)}`
                            : ''
                        }`
                      : 'N/A'
                  }
                />
                {results.convenience.slice(1).map(c => (
                  <LocationRow
                    key={c.location.id}
                    name={c.location.name}
                    walk={formatMin(c.walkMinutes)}
                    dim
                  />
                ))}
                <div className="threshold-note">Score based on closest store · Target: under 15 min</div>
              </CategoryCard>
            </div>
          )}

          {/* Placeholder when no results */}
          {!results && !loading && (
            <div className="placeholder-card">
              <div style={{ fontSize: 48, marginBottom: 12 }}>🗺️</div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                Explore Capitol Hill Walkability
              </div>
              <div style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
                Enter any Washington DC address above to see real walking distances and a walkability score
                for restaurants, metro stops, grocery stores, and convenience stores in the Capitol Hill
                neighborhood.
              </div>
            </div>
          )}
        </div>

        {/* ── Desktop-only right map panel ── */}
        <div className="right-panel">
          <MapView userCoords={userCoords} results={results} loading={loading} theme={theme} />
        </div>
      </div>
    </div>
  );
}
