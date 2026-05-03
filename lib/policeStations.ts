// Sri Lanka Police Stations — Western Province
// Source: Sri Lanka Police official directory
// Coordinates are approximate centres of each station's area.

export interface PoliceStation {
  id: string;
  name: string;
  division: string;
  district: string;
  phone_mobile: string;
  phone_office: string;
  lat: number;
  lng: number;
}

export const POLICE_STATIONS: PoliceStation[] = [
  // ── Colombo Central Police Division ─────────────────────────────────────
  { id: 'ps-pettah',          name: 'Pettah',          division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591555', phone_office: '011-2323677', lat: 6.9355, lng: 79.8530 },
  { id: 'ps-keselwatta',      name: 'Keselwatta',      division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591556', phone_office: '011-2384091', lat: 6.9340, lng: 79.8560 },
  { id: 'ps-dam-street',      name: 'Dam Street',      division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591557', phone_office: '',            lat: 6.9370, lng: 79.8515 },
  { id: 'ps-wolfendhal',      name: 'Wolfendhal Street', division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591558', phone_office: '',          lat: 6.9390, lng: 79.8498 },
  { id: 'ps-fort',            name: 'Fort',            division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591560', phone_office: '011-2432635', lat: 6.9344, lng: 79.8428 },
  { id: 'ps-slave-island',    name: 'Slave Island',    division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591561', phone_office: '011-2384382', lat: 6.9114, lng: 79.8548 },
  { id: 'ps-maradana',        name: 'Maradana',        division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591563', phone_office: '011-2692888', lat: 6.9207, lng: 79.8658 },
  { id: 'ps-maligawatta',     name: 'Maligawatta',     division: 'Colombo Central', district: 'Colombo', phone_mobile: '071-8591564', phone_office: '011-2342041', lat: 6.9430, lng: 79.8640 },

  // ── Colombo North Police Division ────────────────────────────────────────
  { id: 'ps-colombo-harbour', name: 'Colombo Harbour', division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591567', phone_office: '011-2328903', lat: 6.9481, lng: 79.8469 },
  { id: 'ps-foreshore',       name: 'Fore Shore',      division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591568', phone_office: '011-2436349', lat: 6.9560, lng: 79.8442 },
  { id: 'ps-modara',          name: 'Modara',          division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591570', phone_office: '011-2523058', lat: 6.9610, lng: 79.8660 },
  { id: 'ps-kotahena',        name: 'Kotahena',        division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591571', phone_office: '011-2435653', lat: 6.9480, lng: 79.8630 },
  { id: 'ps-mattakkuliya',    name: 'Mattakkuliya',    division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591572', phone_office: '',            lat: 6.9750, lng: 79.8810 },
  { id: 'ps-bluemandal',      name: 'Bluemandal',      division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591573', phone_office: '',            lat: 6.9580, lng: 79.8710 },
  { id: 'ps-grandpass',       name: 'Grandpass',       division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591575', phone_office: '011-2436258', lat: 6.9505, lng: 79.8780 },
  { id: 'ps-dematagoda',      name: 'Dematagoda',      division: 'Colombo North',   district: 'Colombo', phone_mobile: '071-8591576', phone_office: '011-2693319', lat: 6.9250, lng: 79.8840 },

  // ── Colombo South Police Division ────────────────────────────────────────
  { id: 'ps-kollupitiya',     name: 'Kollupitiya',     division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591579', phone_office: '011-2320131', lat: 6.8984, lng: 79.8528 },
  { id: 'ps-bambalapitiya',   name: 'Bambalapitiya',   division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591580', phone_office: '011-2583208', lat: 6.8843, lng: 79.8598 },
  { id: 'ps-kirulapone',      name: 'Kirulapone',      division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591582', phone_office: '011-2514634', lat: 6.8690, lng: 79.8740 },
  { id: 'ps-wellawatta',      name: 'Wellawatta',      division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591583', phone_office: '011-2364860', lat: 6.8680, lng: 79.8620 },
  { id: 'ps-narahenpita',     name: 'Narahenpita',     division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591584', phone_office: '011-2588638', lat: 6.8960, lng: 79.8810 },
  { id: 'ps-bmich',           name: 'BMICH',           division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591586', phone_office: '011-2691140', lat: 6.9072, lng: 79.8637 },
  { id: 'ps-borella',         name: 'Borella',         division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591587', phone_office: '011-2694019', lat: 6.9168, lng: 79.8780 },
  { id: 'ps-cinnamon-garden', name: 'Cinnamon Garden', division: 'Colombo South',   district: 'Colombo', phone_mobile: '071-8591588', phone_office: '011-2693377', lat: 6.9100, lng: 79.8660 },

  // ── Nugegoda Police Division ──────────────────────────────────────────────
  { id: 'ps-mirihana',        name: 'Mirihana',        division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591644', phone_office: '011-2854853', lat: 6.8500, lng: 79.8970 },
  { id: 'ps-maharagama',      name: 'Maharagama',      division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591645', phone_office: '011-2850700', lat: 6.8448, lng: 79.9262 },
  { id: 'ps-boralesgamuwa',   name: 'Boralesgamuwa',   division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591646', phone_office: '011-2150779', lat: 6.8333, lng: 79.8993 },
  { id: 'ps-wellampitiya',    name: 'Wellampitiya',    division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591648', phone_office: '011-2695719', lat: 6.9190, lng: 79.9058 },
  { id: 'ps-thalangama',      name: 'Thalangama',      division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591649', phone_office: '011-2789249', lat: 6.9218, lng: 79.9380 },
  { id: 'ps-welikade',        name: 'Welikade',        division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591650', phone_office: '011-2864060', lat: 6.8848, lng: 79.8960 },
  { id: 'ps-nawagamuwa',      name: 'Nawagamuwa',      division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591652', phone_office: '011-2415212', lat: 6.8500, lng: 79.9700 },
  { id: 'ps-mulleriyawa',     name: 'Mulleriyawa',     division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591653', phone_office: '',            lat: 6.9010, lng: 79.9230 },
  { id: 'ps-homagama',        name: 'Homagama',        division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591655', phone_office: '011-2855211', lat: 6.8440, lng: 79.9908 },
  { id: 'ps-kottawa',         name: 'Kottawa',         division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591656', phone_office: '',            lat: 6.8259, lng: 79.9627 },
  { id: 'ps-athurugiriya',    name: 'Athurugiriya',    division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591657', phone_office: '011-2561202', lat: 6.8694, lng: 79.9976 },
  { id: 'ps-padukka',         name: 'Padukka',         division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591659', phone_office: '011-2859110', lat: 6.8413, lng: 80.1066 },
  { id: 'ps-hanwella',        name: 'Hanwella',        division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8591660', phone_office: '036-2253982', lat: 6.9054, lng: 80.0809 },
  { id: 'ps-gothatuwa',       name: 'Gothatuwa',       division: 'Nugegoda',        district: 'Colombo', phone_mobile: '071-8592154', phone_office: '011-2411131', lat: 6.8880, lng: 79.9620 },
  { id: 'ps-meepe',           name: 'Meepe',           division: 'Nugegoda',        district: 'Colombo', phone_mobile: '',            phone_office: '',            lat: 6.8180, lng: 79.9730 },
];

// Haversine distance in km
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Returns the nearest police station to the given coordinates
export function nearestStation(lat: number, lng: number): PoliceStation & { distKm: number } {
  let best = POLICE_STATIONS[0];
  let bestDist = distanceKm(lat, lng, best.lat, best.lng);

  for (const ps of POLICE_STATIONS.slice(1)) {
    const d = distanceKm(lat, lng, ps.lat, ps.lng);
    if (d < bestDist) { best = ps; bestDist = d; }
  }

  return { ...best, distKm: Math.round(bestDist * 10) / 10 };
}
