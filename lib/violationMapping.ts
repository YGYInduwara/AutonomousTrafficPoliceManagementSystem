export const VIOLATION_TYPES = [
  { id: 'speeding', name: 'Speeding', amount: 5000, points: 4 },
  { id: 'no_helmet', name: 'No Helmet', amount: 2500, points: 2 },
  { id: 'red_light', name: 'Running Red Light', amount: 3000, points: 3 },
  { id: 'no_license', name: 'Driving Without License', amount: 10000, points: 6 },
  { id: 'drunk_driving', name: 'Drunk Driving', amount: 25000, points: 12 },
  { id: 'no_insurance', name: 'No Valid Insurance', amount: 25000, points: 4 },
  { id: 'overloading', name: 'Overloading', amount: 5000, points: 3 },
  { id: 'wrong_parking', name: 'Wrong Parking', amount: 1000, points: 1 },
  { id: 'mobile_phone', name: 'Using Mobile Phone', amount: 2000, points: 2 },
  { id: 'no_seatbelt', name: 'No Seatbelt', amount: 2000, points: 2 },
  { id: 'reckless_driving', name: 'Reckless Driving', amount: 15000, points: 8 },
  { id: 'illegal_overtaking', name: 'Illegal Overtaking', amount: 3000, points: 3 },
];

/**
 * Get violation details by code
 */
export function getViolationByCode(code: string) {
  return VIOLATION_TYPES.find(v => v.id === code);
}

/**
 * Get violation name by code
 */
export function getViolationName(code: string): string {
  const violation = getViolationByCode(code);
  return violation?.name || 'Unknown Violation';
}

/**
 * Get violation amount by code
 */
export function getViolationAmount(code: string): number {
  const violation = getViolationByCode(code);
  return violation?.amount || 0;
}

/**
 * Validate violation code
 */
export function isValidViolationCode(code: string): boolean {
  return VIOLATION_TYPES.some(v => v.id === code);
}
