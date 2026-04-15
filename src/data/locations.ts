export type Category = 'restaurant' | 'metro' | 'grocery' | 'convenience';

export interface LocationData {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: Category;
}

// All coordinates verified via Nominatim geocoding (OpenStreetMap)
export const RESTAURANTS: LocationData[] = [
  {
    id: 'roost',
    name: 'The Roost',
    address: '1401 Pennsylvania Ave SE',
    lat: 38.8796979,
    lng: -76.9847963,
    category: 'restaurant',
  },
  {
    id: 'eastern-market-food',
    name: 'Eastern Market',
    address: '225 7th St SE',
    lat: 38.8865874,
    lng: -76.9964703,
    category: 'restaurant',
  },
  {
    id: '8th-street',
    name: '8th Street Shops',
    address: '523 8th St SE',
    lat: 38.8820254,
    lng: -76.9952627,
    category: 'restaurant',
  },
];

export const METROS: LocationData[] = [
  {
    id: 'stadium-armory',
    name: 'Stadium-Armory',
    address: '192 19th St SE',
    lat: 38.8883340,
    lng: -76.9770859,
    category: 'metro',
  },
  {
    id: 'potomac-ave',
    name: 'Potomac Ave',
    address: '700 14th St SE',
    lat: 38.8812969,
    lng: -76.9851996,
    category: 'metro',
  },
  {
    id: 'eastern-market-metro',
    name: 'Eastern Market Metro',
    address: '701 Pennsylvania Ave SE',
    lat: 38.8842486,
    lng: -76.9958230,
    category: 'metro',
  },
  {
    id: 'capitol-south',
    name: 'Capitol South',
    address: '355 1st St SE',
    lat: 38.8855154,
    lng: -77.0059946,
    category: 'metro',
  },
];

export const GROCERY: LocationData[] = [
  {
    id: 'safeway',
    name: 'Safeway',
    address: '415 14th St SE',
    lat: 38.8834606,
    lng: -76.9867241,
    category: 'grocery',
  },
  {
    id: 'trader-joes',
    name: "Trader Joe's",
    address: '750 Pennsylvania Ave SE',
    lat: 38.8847367,
    lng: -76.9954700,
    category: 'grocery',
  },
];

export const CONVENIENCE: LocationData[] = [
  {
    id: 'cvs',
    name: 'CVS',
    address: '500 12th St SE',
    lat: 38.8825678,
    lng: -76.9899378,
    category: 'convenience',
  },
  {
    id: 'capital-supreme',
    name: 'Capital Supreme Market',
    address: '501 4th St SE',
    lat: 38.8830823,
    lng: -77.0008248,
    category: 'convenience',
  },
  {
    id: 'corner-market',
    name: 'The Corner Market',
    address: '400 East Capitol St NE',
    lat: 38.8903654,
    lng: -76.9739300,
    category: 'convenience',
  },
  {
    id: '7-river-market',
    name: '7 River Market',
    address: '250 11th St NE',
    lat: 38.8934425,
    lng: -76.9917959,
    category: 'convenience',
  },
];

export const ALL_LOCATIONS: LocationData[] = [
  ...RESTAURANTS,
  ...METROS,
  ...GROCERY,
  ...CONVENIENCE,
];
