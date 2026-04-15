/** Return a 1–10 score based on actual minutes vs the target threshold */
export function scoreFromMinutes(minutes: number | null, threshold: number): number {
  if (minutes === null) return 1;
  if (minutes <= threshold) return 10;
  if (minutes <= threshold * 1.5) return 8;
  if (minutes <= threshold * 2) return 6;
  if (minutes <= threshold * 3) return 4;
  return 2;
}

export function getScoreLabel(score: number): string {
  if (score >= 9) return "Walker's Paradise";
  if (score >= 7) return 'Very Walkable';
  if (score >= 5) return 'Walkable';
  if (score >= 3) return 'Car-Friendly Trips';
  return 'Car-Dependent';
}

export function getScoreColor(score: number): string {
  if (score >= 7) return '#16a34a';
  if (score >= 5) return '#d97706';
  return '#dc2626';
}

export function getScoreBg(score: number): string {
  if (score >= 7) return '#dcfce7';
  if (score >= 5) return '#fef3c7';
  return '#fee2e2';
}

export function formatMin(minutes: number | null): string {
  if (minutes === null) return 'N/A';
  if (minutes < 1) return '< 1 min';
  return `${Math.round(minutes)} min`;
}

export function formatDist(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}
