import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Fine from '@/models/Fine';
import DutyAssignment from '@/models/DutyAssignment';
import { verifyToken } from '@/lib/auth';

/* ═══════════════════════════════════════════════════════════════════════
   POST /api/admin/duty-assignments/smart-assign [ENHANCED]

   K-Means + Temporal Smart Duty Assignment Algorithm
   ───────────────────────────────────────────────────
   Phase 1 – Data Preparation
     • Fetch all Fines with valid lat/lng and timestamps
   Phase 2 – Temporal Analysis
     • Group fines by hour-of-day → pick top N peak hours
   Phase 3 – Spatial Clustering (K-Means)
     • For each peak hour, run K-Means on the fines' coordinates
       to discover spatial hotspot centroids
   Phase 4 – Officer Pairing (Buddy System)
     • Pair active officers into buddy teams of 2
   Phase 5 – Constrained Assignment
     • Max 2 duties / officer / day — no time-slot overlap
     • Assign buddy pairs to hotspot+peak-hour combos
   Phase 6 – Coordinate Validation & Persistence
     • ENHANCED: Validate all centroids before creating DutyAssignment
     • Persist DutyAssignment records & return results
   ═══════════════════════════════════════════════════════════════════════ */

// ──────────────────────────────────────────────────────────────────────
//  Lightweight K‑Means implementation (no external dependencies)
// ──────────────────────────────────────────────────────────────────────

interface Point {
    lat: number;
    lng: number;
}

interface Cluster {
    centroid: Point;
    points: Point[];
}

/**
 * Haversine-based distance (returns metres) — used so the algorithm
 * works correctly across latitudes (unlike raw Euclidean on degrees).
 */
function haversineDistance(a: Point, b: Point): number {
    const R = 6_371_000; // Earth radius in metres
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
        sinLat * sinLat +
        Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
    return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * K-Means clustering on geographic points.
 *
 * @param points   Array of {lat, lng}
 * @param k        Number of clusters to produce
 * @param maxIter  Maximum iterations (default 50)
 * @returns        Array of Cluster objects sorted by size (largest first)
 */
function kMeansClustering(points: Point[], k: number, maxIter = 50): Cluster[] {
    if (points.length === 0) return [];
    if (k <= 0) return [];
    // Clamp k to the number of unique points
    const uniqueSet = new Set(points.map((p) => `${p.lat},${p.lng}`));
    k = Math.min(k, uniqueSet.size);
    if (k === 0) return [];

    // ── Initialise centroids with K-Means++ ──────────────────────────
    const centroids: Point[] = [];

    // Pick the first centroid at random
    centroids.push({ ...points[Math.floor(Math.random() * points.length)] });

    for (let c = 1; c < k; c++) {
        // For each point, compute distance to nearest existing centroid
        const distances = points.map((p) => {
            let minDist = Infinity;
            for (const cen of centroids) {
                const d = haversineDistance(p, cen);
                if (d < minDist) minDist = d;
            }
            return minDist;
        });

        // Weighted random selection (probability ∝ distance²)
        const sumD2 = distances.reduce((s, d) => s + d * d, 0);
        let r = Math.random() * sumD2;
        let idx = 0;
        for (let i = 0; i < distances.length; i++) {
            r -= distances[i] * distances[i];
            if (r <= 0) {
                idx = i;
                break;
            }
        }
        centroids.push({ ...points[idx] });
    }

    // ── Iterate ──────────────────────────────────────────────────────
    let assignments = new Array(points.length).fill(0);

    for (let iter = 0; iter < maxIter; iter++) {
        // Assign each point to the nearest centroid
        const newAssignments = points.map((p) => {
            let minDist = Infinity;
            let best = 0;
            for (let c = 0; c < centroids.length; c++) {
                const d = haversineDistance(p, centroids[c]);
                if (d < minDist) {
                    minDist = d;
                    best = c;
                }
            }
            return best;
        });

        // Check convergence
        const changed = newAssignments.some((a, i) => a !== assignments[i]);
        assignments = newAssignments;

        // Recompute centroids
        for (let c = 0; c < centroids.length; c++) {
            const members = points.filter((_, i) => assignments[i] === c);
            if (members.length === 0) continue;
            centroids[c] = {
                lat: members.reduce((s, p) => s + p.lat, 0) / members.length,
                lng: members.reduce((s, p) => s + p.lng, 0) / members.length,
            };
        }

        if (!changed) break; // converged
    }

    // ── Build clusters ───────────────────────────────────────────────
    const clusters: Cluster[] = centroids.map((cen) => ({
        centroid: { lat: +cen.lat.toFixed(6), lng: +cen.lng.toFixed(6) },
        points: [],
    }));

    points.forEach((p, i) => {
        clusters[assignments[i]].points.push(p);
    });

    // Return sorted by cluster size (most violations first)
    return clusters
        .filter((c) => c.points.length > 0)
        .sort((a, b) => b.points.length - a.points.length);
}

// ──────────────────────────────────────────────────────────────────────
//  Helper: choose K automatically using a simple Elbow heuristic
// ──────────────────────────────────────────────────────────────────────

function chooseK(n: number): number {
    if (n <= 3) return 1;
    if (n <= 8) return 2;
    if (n <= 20) return 3;
    if (n <= 50) return 4;
    if (n <= 120) return 5;
    return Math.min(8, Math.ceil(Math.sqrt(n / 2)));
}

// ──────────────────────────────────────────────────────────────────────
//  COORDINATE VALIDATION HELPER [NEW]
// ──────────────────────────────────────────────────────────────────────

/**
 * Validates geographic coordinates
 * @returns true if lat and lng are valid numbers within bounds
 */
function isValidCoordinate(lat: any, lng: any): boolean {
    // Type and NaN checks
    if (typeof lat !== 'number' || typeof lng !== 'number') return false;
    if (isNaN(lat) || isNaN(lng)) return false;
    if (!isFinite(lat) || !isFinite(lng)) return false;

    // Geographic bounds
    if (lat < -90 || lat > 90) return false;
    if (lng < -180 || lng > 180) return false;

    return true;
}

// ──────────────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────────────

interface OfficerDoc {
    _id: string;
    name: string;
    phone?: string;
    mobileNumber?: string;
}

interface BuddyPair {
    a: OfficerDoc;
    b: OfficerDoc;
}

interface HotspotSlot {
    centroidLat: number;
    centroidLng: number;
    peakHour: number;
    timeWindow: string;
    fineCount: number;
    representativeLocation: string;
}

// ══════════════════════════════════════════════════════════════════════
//  MAIN HANDLER
// ══════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
    try {
        // ── Auth: admin only ─────────────────────────────────────────
        const token = req.headers.get('authorization')?.replace('Bearer ', '');
        if (!token) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const decoded = verifyToken(token);
        if (!decoded || decoded.role !== 'admin') {
            return NextResponse.json({ success: false, error: 'Forbidden – admin only.' }, { status: 403 });
        }

        await connectDB();

        // ═════════════════════════════════════════════════════════════
        // PHASE 1 — Data Preparation
        // ═════════════════════════════════════════════════════════════

        const fines = await Fine.find(
            { is_deleted: { $ne: true } },
            { latitude: 1, longitude: 1, location_address: 1, recorded_at: 1 }
        ).lean();

        // Keep only fines with valid coordinates & timestamps
        const validFines = fines.filter((f: any) => {
            const lat = parseFloat(f.latitude);
            const lng = parseFloat(f.longitude);
            return (
                !isNaN(lat) && !isNaN(lng) &&
                lat !== 0 && lng !== 0 &&
                f.recorded_at &&
                isValidCoordinate(lat, lng)  // [ENHANCED] Additional validation
            );
        });

        if (validFines.length === 0) {
            return NextResponse.json(
                { success: false, error: 'No fine records with valid GPS coordinates found.' },
                { status: 400 }
            );
        }

        // ═════════════════════════════════════════════════════════════
        // PHASE 2 — Temporal Analysis (identify Peak Hours)
        // ═════════════════════════════════════════════════════════════

        // Count fines per hour-of-day (0-23)
        const hourBuckets = new Array(24).fill(0);
        for (const f of validFines) {
            const hour = new Date((f as any).recorded_at).getHours();
            hourBuckets[hour]++;
        }

        // Find peak hours: top 3 by frequency (with dynamic threshold)
        const totalFines = validFines.length;
        const avgPerHour = totalFines / 24;
        const threshold = Math.max(avgPerHour * 1.3, 2);

        let peakHours = hourBuckets
            .map((count: number, hour: number) => ({ hour, count }))
            .filter((x: { count: number }) => x.count >= threshold)
            .sort((a: { count: number }, b: { count: number }) => b.count - a.count)
            .slice(0, 3)
            .map((x: { hour: number }) => x.hour);

        if (peakHours.length === 0) {
            // Fallback: pick top 3 non-zero hours
            peakHours = hourBuckets
                .map((count: number, hour: number) => ({ hour, count }))
                .filter((x: { count: number }) => x.count > 0)
                .sort((a: { count: number }, b: { count: number }) => b.count - a.count)
                .slice(0, 3)
                .map((x: { hour: number }) => x.hour);
        }

        if (peakHours.length === 0) {
            return NextResponse.json(
                { success: false, error: 'Could not determine any peak hours from fine data.' },
                { status: 400 }
            );
        }

        // ═════════════════════════════════════════════════════════════
        // PHASE 2.5 — FUTURE TIME VALIDATION [NEW]
        // ═════════════════════════════════════════════════════════════
        // STRICT REQUIREMENT: Only assign duties to future time slots
        // If it's currently 2 PM (14:00), only assign duties for 3 PM (15:00) onwards

        const now = new Date();
        const currentHour = now.getHours();
        const currentDate = now.toISOString().split('T')[0]; // YYYY-MM-DD

        // Filter peak hours to ONLY those in the future (> currentHour)
        const futurePeakHours = peakHours.filter((hour: number) => hour > currentHour);

        if (futurePeakHours.length === 0) {
            return NextResponse.json(
                {
                    success: false,
                    error: `No remaining peak hours for today. Current time: ${String(currentHour).padStart(2, '0')}:00. All identified peak hours (${peakHours.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ')}) have already passed.`,
                    debug: {
                        currentHour,
                        currentDate,
                        peakHoursIdentified: peakHours,
                        futurePeakHours: futurePeakHours,
                        validFinesCount: validFines.length,
                    },
                },
                { status: 400 }
            );
        }

        // Use only future peak hours for assignment
        const peakHoursForAssignment = futurePeakHours;

        // ═════════════════════════════════════════════════════════════
        // PHASE 3 — Spatial Clustering (K-Means per peak hour)
        // ═════════════════════════════════════════════════════════════

        const hotspotSlots: HotspotSlot[] = [];

        // PHASE 3: Only process future peak hours
        for (const peakHour of peakHoursForAssignment) {
            // Filter fines to this peak hour
            const hourFines = validFines.filter(
                (f: any) => new Date(f.recorded_at).getHours() === peakHour
            );

            if (hourFines.length === 0) continue;

            // Build point array
            const points: (Point & { address: string })[] = hourFines.map((f: any) => ({
                lat: parseFloat(f.latitude),
                lng: parseFloat(f.longitude),
                address: (f.location_address || '').trim(),
            }));

            // Choose K and run K-Means
            const k = chooseK(points.length);
            const clusters = kMeansClustering(points, k, 60);

            // Minimum cluster size: at least 2 fines to be considered a real hotspot
            const MIN_CLUSTER_SIZE = 2;

            for (const cluster of clusters) {
                if (cluster.points.length < MIN_CLUSTER_SIZE) continue;

                // [ENHANCED] Validate centroid before creating hotspot slot
                if (!isValidCoordinate(cluster.centroid.lat, cluster.centroid.lng)) {
                    console.warn('Skipping cluster: invalid centroid', cluster.centroid);
                    continue;
                }

                // Find most common location_address in cluster for labelling
                const addrCounts = new Map<string, number>();
                for (const pt of cluster.points) {
                    const addr = (pt as any).address || 'Unknown';
                    addrCounts.set(addr, (addrCounts.get(addr) || 0) + 1);
                }
                let bestAddr = 'Unknown Location';
                let bestCount = 0;
                for (const [addr, cnt] of addrCounts) {
                    if (cnt > bestCount && addr) {
                        bestAddr = addr;
                        bestCount = cnt;
                    }
                }

                const timeWindow = `${String(peakHour).padStart(2, '0')}:00 – ${String(
                    (peakHour + 1) % 24
                ).padStart(2, '0')}:00`;

                hotspotSlots.push({
                    centroidLat: cluster.centroid.lat,
                    centroidLng: cluster.centroid.lng,
                    peakHour,
                    timeWindow,
                    fineCount: cluster.points.length,
                    representativeLocation: bestAddr,
                });
            }
        }

        // Sort all hotspot slots by fine count descending (highest priority first)
        hotspotSlots.sort((a, b) => b.fineCount - a.fineCount);

        if (hotspotSlots.length === 0) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'K-Means produced no significant clusters. Need more fine data.',
                    debug: {
                        validFinesCount: validFines.length,
                        peakHoursIdentified: peakHours,
                    },
                },
                { status: 400 }
            );
        }

        // ═════════════════════════════════════════════════════════════
        // PHASE 4 — Fetch active officers & create Buddy Pairs
        // ═════════════════════════════════════════════════════════════

        const officers: OfficerDoc[] = (await User.find(
            { role: { $in: ['police', 'officer'] }, status: 'active' },
            { name: 1, phone: 1, mobileNumber: 1 }
        ).lean()) as any;

        if (officers.length < 2) {
            return NextResponse.json(
                {
                    success: false,
                    error: `Need at least 2 active officers for the Buddy System. Found: ${officers.length}.`,
                },
                { status: 400 }
            );
        }

        // Shuffle officers for fairness, then pair
        const shuffled = [...officers].sort(() => Math.random() - 0.5);
        const buddyPairs: BuddyPair[] = [];
        for (let i = 0; i < shuffled.length - 1; i += 2) {
            buddyPairs.push({ a: shuffled[i], b: shuffled[i + 1] });
        }

        // ═════════════════════════════════════════════════════════════
        // PHASE 5 — Constrained Assignment
        // ═════════════════════════════════════════════════════════════

        const MAX_DUTIES_PER_DAY = 2;

        // Per-officer tracking
        const dutyCount = new Map<string, number>();   // officerId → duties today
        const busyHours = new Map<string, Set<number>>(); // officerId → Set<peakHour>

        const initOfficer = (id: string) => {
            if (!dutyCount.has(id)) dutyCount.set(id, 0);
            if (!busyHours.has(id)) busyHours.set(id, new Set());
        };
        for (const o of officers) initOfficer(String(o._id));

        const isPairAvailable = (pair: BuddyPair, hour: number): boolean => {
            const idA = String(pair.a._id);
            const idB = String(pair.b._id);
            if ((dutyCount.get(idA) ?? 0) >= MAX_DUTIES_PER_DAY) return false;
            if ((dutyCount.get(idB) ?? 0) >= MAX_DUTIES_PER_DAY) return false;
            if (busyHours.get(idA)?.has(hour)) return false;
            if (busyHours.get(idB)?.has(hour)) return false;
            return true;
        };

        const markAssigned = (pair: BuddyPair, hour: number) => {
            for (const o of [pair.a, pair.b]) {
                const id = String(o._id);
                dutyCount.set(id, (dutyCount.get(id) ?? 0) + 1);
                busyHours.get(id)!.add(hour);
            }
        };

        // ═════════════════════════════════════════════════════════════
        // PHASE 6 — Create DutyAssignment records [ENHANCED]
        // ═════════════════════════════════════════════════════════════

        const createdAssignments: any[] = [];
        const skipped: { location: string; timeWindow: string; reason: string }[] = [];

        for (const slot of hotspotSlots) {
            // [ENHANCED] Double-check coordinates before assignment creation
            if (!isValidCoordinate(slot.centroidLat, slot.centroidLng)) {
                skipped.push({
                    location: slot.representativeLocation,
                    timeWindow: slot.timeWindow,
                    reason: 'Invalid centroid coordinates from K-Means.',
                });
                continue;
            }

            // Find first available buddy pair
            let assignedPair: BuddyPair | null = null;
            for (const pair of buddyPairs) {
                if (isPairAvailable(pair, slot.peakHour)) {
                    assignedPair = pair;
                    break;
                }
            }

            if (!assignedPair) {
                skipped.push({
                    location: slot.representativeLocation,
                    timeWindow: slot.timeWindow,
                    reason: 'No available buddy pair (all at max workload or time overlap).',
                });
                continue;
            }

            const officersPayload = [
                {
                    name: assignedPair.a.name,
                    phone: assignedPair.a.mobileNumber || assignedPair.a.phone || 'N/A',
                },
                {
                    name: assignedPair.b.name,
                    phone: assignedPair.b.mobileNumber || assignedPair.b.phone || 'N/A',
                },
            ];

            const duty = await DutyAssignment.create({
                officers: officersPayload,
                centroidLat: slot.centroidLat,
                centroidLng: slot.centroidLng,
                locationName: slot.representativeLocation,
                patrolRadius: 500,
                timeWindow: slot.timeWindow,
            });

            markAssigned(assignedPair, slot.peakHour);

            createdAssignments.push({
                _id: duty._id,
                locationName: slot.representativeLocation,
                timeWindow: slot.timeWindow,
                fineCount: slot.fineCount,
                centroidLat: slot.centroidLat,
                centroidLng: slot.centroidLng,
                officers: officersPayload,
            });
        }

        // ═════════════════════════════════════════════════════════════
        // PHASE 7 — Return results
        // ═════════════════════════════════════════════════════════════

        return NextResponse.json(
            {
                success: true,
                message: `K-Means smart assignment complete. ${createdAssignments.length} duties created for future time slots.`,
                futureTimeValidation: {
                    currentTime: `${String(currentHour).padStart(2, '0')}:00 on ${currentDate}`,
                    peakHoursIdentified: peakHours.map(
                        (h) =>
                            `${String(h).padStart(2, '0')}:00 – ${String((h + 1) % 24).padStart(2, '0')}:00 (${hourBuckets[h]} fines)`
                    ),
                    peakHoursFiltered: peakHoursForAssignment.map(
                        (h) =>
                            `${String(h).padStart(2, '0')}:00 – ${String((h + 1) % 24).padStart(2, '0')}:00 (future slot)`
                    ),
                    passedHours: peakHours
                        .filter((h) => !peakHoursForAssignment.includes(h))
                        .map((h) => `${String(h).padStart(2, '0')}:00`)
                        .join(', ') || 'None',
                },
                algorithm: {
                    validFinesAnalysed: validFines.length,
                    peakHourThreshold: +threshold.toFixed(1),
                    hotspotClustersFound: hotspotSlots.length,
                    kMeansMinClusterSize: 2,
                },
                summary: {
                    dutiesCreated: createdAssignments.length,
                    hotspotsSkipped: skipped.length,
                    buddyPairsAvailable: buddyPairs.length,
                    activeOfficers: officers.length,
                },
                assignments: createdAssignments,
                skipped,
            },
            { status: 201 }
        );
    } catch (error: any) {
        console.error('Smart-assign K-Means error:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Smart assignment failed.' },
            { status: 500 }
        );
    }
}
