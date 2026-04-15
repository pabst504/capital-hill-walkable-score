import type { LocationData } from './data/locations';
import type { RouteInfo } from './utils/api';

export interface LocationResult {
  location: LocationData;
  walkMinutes: number | null;
  route: RouteInfo | null;
}

export interface SafewayResult extends LocationResult {
  driveInfo: RouteInfo | null;
}

export interface GroceryResults {
  safeway: SafewayResult;
  traderJoes: LocationResult;
  closestWalking: 'safeway' | 'traderJoes';
}

export interface AnalysisResults {
  /** All 3 restaurants */
  restaurants: LocationResult[];
  restaurantScore: number;

  /** All 4 metros sorted by walking time ascending */
  metros: LocationResult[];
  metroScore: number;

  grocery: GroceryResults;
  groceryScore: number;

  /** All 4 convenience stores sorted by walking time ascending */
  convenience: LocationResult[];
  convenienceScore: number;

  overallScore: number;
}
