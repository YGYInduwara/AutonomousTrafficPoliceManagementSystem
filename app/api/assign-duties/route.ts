import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import User from '@/models/User';
import DutyAssignment from '@/models/DutyAssignment';
import { kmeans } from 'ml-kmeans';

/**
 * Multi-Criteria Spatiotemporal Allocation API
 *
 * Pipeline:
 *  1. Weighted K-Means (EPDO data-replication) → crime hotspot centroids
 *  2. Peak-Time Extraction → most frequent violation hour per zone (1 km radius)
 *  3. Reverse Geocoding → real location names via OSM Nominatim
 *  4. Buddy System → exactly 2 officers assigned per patrol zone
 *  5. Spatial Novelty → fixed patrol radius to prevent route-evasion
 *  6. Persistence → save assignments to DutyAssignment collection
 */

// ───────────────────────── Constants ─────────────────────────
const PATROL_RADIUS_METERS = 500;
const NEARBY_RADIUS_KM = 1; // km radius for peak-time extraction
const OFFICERS_PER_ZONE = 2;
const EARTH_RADIUS_KM = 6371;

// ───────────────────────── Helpers ───────────────────────────

/**
 * Haversine distance between two [lat, lng] points in kilometres.
 */
function haversineDistanceKm(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

    return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * EPDO severity weights – how many times a fine's coordinates are
 * replicated in the dataset fed to K-Means.
 */
function getEPDOWeight(violationType: string | undefined): number {
    if (!violationType) return 1;

    const upper = violationType.toUpperCase();

    if (upper.includes('SPEEDING') || upper.includes('DRUNK DRIVING')) {
        return 5;
    }
    if (upper.includes('NO LICENSE') || upper.includes('SIGNAL VIOLATION')) {
        return 3;
    }

    return 1; // Normal / everything else
}

/**
 * Find the most frequent hour among a list of dates.
 * Returns the hour (0-23) or 12 as a fallback if dates is empty.
 */
function getPeakHour(dates: Date[]): number {
    if (dates.length === 0) return 12; // default noon

    const freq: Record<number, number> = {};
    for (const d of dates) {
        const h = new Date(d).getHours();
        freq[h] = (freq[h] || 0) + 1;
    }

    let maxCount = 0;
    let peakHour = 12;
    for (const [hour, count] of Object.entries(freq)) {
        if (count > maxCount) {
            maxCount = count;
            peakHour = Number(hour);
        }
    }

    return peakHour;
}

/**
 * Convert a 24-hour value into a 2-hour time-window string.
 * e.g. 8 → "08:00 AM - 10:00 AM", 23 → "11:00 PM - 01:00 AM"
 */
function formatTimeWindow(hour24: number): string {
    const format = (h: number): string => {
        const wrapped = ((h % 24) + 24) % 24; // handle negatives / overflow
        const period = wrapped < 12 ? 'AM' : 'PM';
        const display = wrapped === 0 ? 12 : wrapped > 12 ? wrapped - 12 : wrapped;
        return `${String(display).padStart(2, '0')}:00 ${period}`;
    };

    return `${format(hour24)} - ${format(hour24 + 2)}`;
}

/**
 * Reverse-geocode a lat/lng pair using the free OpenStreetMap Nominatim API.
 * Returns a human-readable location name, or a fallback string on failure.
 */
async function reverseGeocode(lat: number, lng: number): Promise<string> {
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`;
        const res = await fetch(url, {
            headers: {
                'User-Agent': 'SmartTrafficPoliceSystem/1.0',
                'Accept-Language': 'en',
            },
        });

        if (!res.ok) return `Zone (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

        const data = await res.json();

        // Build a concise location from address components
        const addr = data.address || {};
        const road = addr.road || addr.pedestrian || addr.street || '';
        const area = addr.suburb || addr.neighbourhood || addr.village || addr.town || '';
        const city = addr.city || addr.state_district || addr.state || '';

        const parts = [road, area, city].filter(Boolean);
        return parts.length > 0
            ? parts.join(', ')
            : data.display_name || `Zone (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    } catch {
        return `Zone (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    }
}
/**
 * Send SMS to an officer via the existing /api/send-sms endpoint.
 * Fire-and-forget: errors are logged but don't block the response.
 */
async function sendDutySMS(phone: string, message: string): Promise<boolean> {
    try {
        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
        const res = await fetch(`${baseUrl}/api/send-sms`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ to: phone, message }),
        });

        const data = await res.json();
        if (data.success) {
            console.log(`✅ SMS sent to ${phone}`);
            return true;
        }
        console.warn(`⚠️ SMS failed for ${phone}:`, data.message);
        return false;
    } catch (err) {
        console.error(`❌ SMS error for ${phone}:`, err);
        return false;
    }
}

// ───────────────────────── GET Handler ────────────────────────

export async function GET() {
    try {
        await connectDB();

        const assignments = await DutyAssignment.find({
            centroidLat: { $exists: true, $ne: null },
            centroidLng: { $exists: true, $ne: null },
        })
            .sort({ createdAt: -1 })
            .lean();

        return NextResponse.json(
            { success: true, assignments },
            { status: 200 }
        );
    } catch (error) {
        console.error('Duty history fetch error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// ───────────────────────── POST Handler ──────────────────────

export async function POST(req: NextRequest) {
    try {
        await connectDB();

        // ── Step 1: Fetch all fines & available officers ──────────
        const [fines, availableOfficers] = await Promise.all([
            Fine.find({}).lean(),
            User.find({ role: 'police' }).lean(),
        ]);

        if (!fines.length || !availableOfficers.length) {
            return NextResponse.json(
                {
                    error:
                        !fines.length && !availableOfficers.length
                            ? 'No fine records and no available officers found'
                            : !fines.length
                                ? 'No fine records found'
                                : 'No available officers found',
                },
                { status: 400 }
            );
        }

        // ── Step 2: Build weighted data array (EPDO replication) ──
        const dataArray: number[][] = [];

        for (const fine of fines) {
            const lat = Number(fine.latitude);
            const lng = Number(fine.longitude);

            // Skip records with invalid coordinates
            if (isNaN(lat) || isNaN(lng)) continue;

            const weight = getEPDOWeight(fine.violation_name);

            for (let i = 0; i < weight; i++) {
                dataArray.push([lat, lng]);
            }
        }

        if (dataArray.length === 0) {
            return NextResponse.json(
                { error: 'No fines with valid GPS coordinates found' },
                { status: 400 }
            );
        }

        // ── Step 3: Calculate k (Buddy System) ────────────────────
        const k = Math.floor(availableOfficers.length / OFFICERS_PER_ZONE);

        if (k < 1) {
            return NextResponse.json(
                {
                    error:
                        'Not enough available officers for even one patrol zone (minimum 2 required)',
                },
                { status: 400 }
            );
        }

        const effectiveK = Math.min(k, dataArray.length);

        // ── Step 4: Run weighted K-Means with kmeans++ ────────────
        const result = kmeans(dataArray, effectiveK, {
            initialization: 'kmeans++',
        });

        const centroids: number[][] = result.centroids;

        // ── Step 5: Peak-Time Extraction & Assignment Assembly ────
        const officerPool = [...availableOfficers];

        // Build assignment data for each centroid (in parallel for geocoding)
        const assignmentPromises = centroids.map(async (centroid) => {
            const [cLat, cLng] = centroid;

            // 5a. Find all original fines within 1 km of this centroid
            const nearbyDates: Date[] = [];

            for (const fine of fines) {
                const fLat = Number(fine.latitude);
                const fLng = Number(fine.longitude);

                if (isNaN(fLat) || isNaN(fLng)) continue;

                const dist = haversineDistanceKm(cLat, cLng, fLat, fLng);
                if (dist <= NEARBY_RADIUS_KM && fine.createdAt) {
                    nearbyDates.push(fine.createdAt);
                }
            }

            // 5b. Extract peak hour & build time window
            const peakHour = getPeakHour(nearbyDates);
            const timeWindow = formatTimeWindow(peakHour);

            // 5c. Reverse geocode the centroid to get a real location name
            const locationName = await reverseGeocode(cLat, cLng);

            // 5d. Buddy System – assign exactly 2 officers per zone
            const assignedOfficers: { name: string; phone: string }[] = [];

            for (
                let i = 0;
                i < OFFICERS_PER_ZONE && officerPool.length > 0;
                i++
            ) {
                const officer = officerPool.splice(0, 1)[0];
                assignedOfficers.push({
                    name: officer.name,
                    phone: officer.phone || 'N/A',
                });
            }

            return {
                officers: assignedOfficers,
                centroidLat: cLat,
                centroidLng: cLng,
                locationName,
                patrolRadius: PATROL_RADIUS_METERS,
                timeWindow,
            };
        });

        const assignmentData = await Promise.all(assignmentPromises);

        // ── Step 6: Save all assignments to MongoDB ───────────────
        const savedAssignments = await DutyAssignment.insertMany(assignmentData);

        // ── Step 7: Send SMS notifications to each assigned officer ─
        const smsResults: { officer: string; sent: boolean }[] = [];

        for (const assignment of assignmentData) {
            const buddyNames = assignment.officers.map((o) => o.name);

            for (const officer of assignment.officers) {
                if (!officer.phone || officer.phone === 'N/A') continue;

                const partnerName = buddyNames.find((n) => n !== officer.name) || 'Partner';

                const message =
                    `ALERT: Traffic Duty Assigned.\n` +
                    `Buddy: ${partnerName}.\n` +
                    `Location: ${assignment.locationName}.\n` +
                    `Zone: ${assignment.patrolRadius}m radius.\n` +
                    `Time: ${assignment.timeWindow}.`;

                const sent = await sendDutySMS(officer.phone, message);
                smsResults.push({ officer: officer.name, sent });
            }
        }

        // ── Step 8: Return final payload ──────────────────────────
        return NextResponse.json(
            {
                success: true,
                totalFines: fines.length,
                totalWeightedPoints: dataArray.length,
                totalZones: savedAssignments.length,
                officersDeployed: savedAssignments.length * OFFICERS_PER_ZONE,
                assignments: savedAssignments,
                smsResults,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Assign duties error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}

