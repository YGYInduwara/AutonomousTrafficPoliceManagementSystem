/**
 * Fine Location Analysis Utility
 * Aggregates fine records by location to identify high-density fine areas
 * Only accessible by authorized police officers
 */

export interface FineLocation {
  id: string;
  address: string;
  latitude: number;
  longitude: number;
  fineCount: number;
  totalFineAmount: number;
  recentFines: Array<{
    id: string;
    vehicleNumber: string;
    violationType: string;
    amount: number;
    date: string;
  }>;
  density: 'low' | 'medium' | 'high'; // Based on fineCount
}

export interface FineHeatmapData {
  locations: FineLocation[];
  totalLocations: number;
  highDensityCount: number;
  averageAmountPerLocation: number;
  generatedAt: string;
}

/**
 * Aggregates fine records by location and calculates density
 * @param fines Array of fine records with location data
 * @returns Aggregated and sorted fine location data
 */
export function aggregateFinesByLocation(
  fines: Array<{
    _id: string;
    location_address?: string;
    latitude?: string;
    longitude?: string;
    vehicle_number: string;
    violation_name: string;
    fine_amount: number;
    recorded_at: string;
  }>
): FineLocation[] {
  const locationMap = new Map<string, FineLocation>();

  // Filter fines with valid location data
  const finesWithLocation = fines.filter(
    (fine) =>
      fine.location_address &&
      fine.latitude &&
      fine.longitude &&
      !isNaN(parseFloat(fine.latitude)) &&
      !isNaN(parseFloat(fine.longitude))
  );

  // Aggregate fines by location
  finesWithLocation.forEach((fine) => {
    const key = `${fine.latitude},${fine.longitude}`;
    const existing = locationMap.get(key);

    if (existing) {
      existing.fineCount += 1;
      existing.totalFineAmount += fine.fine_amount;
      existing.recentFines.push({
        id: fine._id,
        vehicleNumber: fine.vehicle_number,
        violationType: fine.violation_name,
        amount: fine.fine_amount,
        date: fine.recorded_at,
      });
    } else {
      locationMap.set(key, {
        id: `LOC_${key.replace(/[.,]/g, '_')}`,
         address: fine.location_address || 'Unknown Location',
         latitude: fine.latitude ? parseFloat(fine.latitude) : 0,
         longitude: fine.longitude ? parseFloat(fine.longitude) : 0,
        fineCount: 1,
        totalFineAmount: fine.fine_amount,
        recentFines: [
          {
            id: fine._id,
            vehicleNumber: fine.vehicle_number,
            violationType: fine.violation_name,
            amount: fine.fine_amount,
            date: fine.recorded_at,
          },
        ],
        density: 'low',
      });
    }
  });

  // Sort by recent fines and set density
  const locations = Array.from(locationMap.values()).sort(
    (a, b) => b.fineCount - a.fineCount
  );

  // Calculate density thresholds dynamically
  if (locations.length > 0) {
    const counts = locations.map((l) => l.fineCount);
    const maxCount = Math.max(...counts);
    const highThreshold = maxCount * 0.6;
    const mediumThreshold = maxCount * 0.3;

    locations.forEach((location) => {
      if (location.fineCount >= highThreshold) {
        location.density = 'high';
      } else if (location.fineCount >= mediumThreshold) {
        location.density = 'medium';
      } else {
        location.density = 'low';
      }
    });
  }

  // Keep only most recent fines per location (limit to 5)
  locations.forEach((location) => {
    location.recentFines = location.recentFines
      .sort(
        (a, b) =>
          new Date(b.date).getTime() - new Date(a.date).getTime()
      )
      .slice(0, 5);
  });

  return locations;
}

/**
 * Generates heatmap data for fine locations
 * @param fines Array of fine records
 * @returns Formatted heatmap data
 */
export function generateFineHeatmapData(
  fines: Array<any>
): FineHeatmapData {
  const locations = aggregateFinesByLocation(fines);
  const highDensityCount = locations.filter(
    (l) => l.density === 'high'
  ).length;
  const averageAmount =
    locations.length > 0
      ? locations.reduce((sum, l) => sum + l.totalFineAmount, 0) /
        locations.length
      : 0;

  return {
    locations,
    totalLocations: locations.length,
    highDensityCount,
    averageAmountPerLocation: averageAmount,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Validates if user is authorized to access fine location data
 * @param userRole User's role from auth
 * @returns Boolean indicating authorization
 */
export function isAuthorizedForLocationAnalysis(
  userRole: string
): boolean {
  // Only police officers and admin can access fine location analysis
  return userRole === 'police' || userRole === 'admin';
}

/**
 * Gets color for location marker based on density
 * @param density Fine density level
 * @returns Color code for map marker
 */
export function getDensityColor(density: 'low' | 'medium' | 'high'): string {
  switch (density) {
    case 'high':
      return '#dc2626'; // Red
    case 'medium':
      return '#f59e0b'; // Amber
    case 'low':
      return '#10b981'; // Green
    default:
      return '#6b7280'; // Gray
  }
}

/**
 * Gets icon for density level
 * @param density Fine density level
 * @returns Icon emoji
 */
export function getDensityIcon(density: 'low' | 'medium' | 'high'): string {
  switch (density) {
    case 'high':
      return '🔴';
    case 'medium':
      return '🟡';
    case 'low':
      return '🟢';
    default:
      return '⚪';
  }
}
