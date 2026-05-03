/**
 * OCR text-parsing utilities for Sri Lankan Driving License
 * and Vehicle Number Plate extraction.
 */

// ═══════════════════════════════════════════════════════════
//  TYPES
// ═══════════════════════════════════════════════════════════

export interface LicenseScanResult {
    nicNumber: string;
    licenseNumber: string;
    driverName: string;
    driverAddress: string;
}

export interface VehiclePlateScanResult {
    vehicleNumber: string;
}

// ═══════════════════════════════════════════════════════════
//  REGEX PATTERNS
// ═══════════════════════════════════════════════════════════

// ── NIC ──────────────────────────────────────────────────
const NIC_OLD = /\b(\d{9}[VvXx])\b/;       // Old: 9 digits + V/X  e.g. 200012345V
const NIC_NEW = /\b(\d{12})\b/;             // New: 12 digits       e.g. 200012345678

// ── License number ───────────────────────────────────────
const LICENSE_NUM = /\b([A-Z]\d{7})\b/;     // Letter + 7 digits    e.g. B1234567

// ── Sri Lankan license label patterns ────────────────────
// OCR often misreads "1." as "I.", "l." etc.
// Labels 1 and 2 are sometimes merged into "1,2." by OCR
// NOTE: "|" (pipe) intentionally excluded — too common in OCR noise
const LABEL_5 = /(?:^|[\s])5\./;                             // Label "5." → License Number
const LABEL_4C = /4\s*[cC]\./;                               // Label "4c." → NIC Number
const LABEL_1 = /(?:^|['"\s])(?:1|I|l)[.\s]/i;              // Label "1." → Surname
const LABEL_2 = /(?:^|['"\s])(?:2)[.\s]/i;                  // Label "2." → Other Names
const LABEL_1_2 = /(?:^|['"\s])(?:1|I|l)\s*[,]\s*2[.\s]/i; // Combined "1,2." → Full Name
const LABEL_8 = /(?:^|['"\s])(?:8)[.\s]/i;                  // Label "8." → Address

// ── Vehicle number plate patterns (Sri Lanka) ────────────
// Matches: "WP CAB-1234", "CAB-1234", "KX-1234", "12-3456",
//          "ABC 1234", "AB-1234", "CAB 1234"
const VEHICLE_PATTERNS = [
    /\b([A-Z]{2,3})\s*[-–]\s*(\d{4})\b/,                   // CAB-1234, KX-1234
    /\b(\d{2,3})\s*[-–]\s*(\d{4})\b/,                       // 12-3456, 123-4567
    /\b([A-Z]{2})\s+([A-Z]{2,3})\s*[-–]\s*(\d{4})\b/,      // WP CAB-1234
    /\b([A-Z]{2,3})\s+(\d{4})\b/,                           // CAB 1234, AB 1234
];

// ═══════════════════════════════════════════════════════════
//  LABEL-BASED PARSING HELPERS
// ═══════════════════════════════════════════════════════════

/**
 * Strip everything up to and including a label prefix like
 * "1.", "2.", "1,2.", "8." — handles any OCR prefix garbage
 * (Unicode smart quotes, symbols, colons, etc.).
 */
function stripLabel(line: string): string {
    // Non-greedy .*? skips any leading junk, then removes the label pattern
    return line
        .replace(/^.*?(?:\d|I|l)\s*,?\s*\d?\.\s*/i, '')
        .trim();
}

/**
 * Remove common OCR noise from the end of a text fragment.
 * OCR often appends short garbage like "i g", "SL", "/", "% =" etc.
 */
function cleanOcrNoise(text: string): string {
    return text
        .replace(/\s+[a-z]\s+[a-z]$/i, '')     // trailing " i g"
        .replace(/\s+[A-Z]{1,2}\s+[a-z]$/i, '') // trailing " SL i"
        .replace(/\s+[A-Z]{1,2}$/, '')          // trailing " SL" (uppercase only)
        .replace(/\s+[a-z]$/i, '')               // trailing single char " i"
        .replace(/[\s/\\%=*#@!;:'"+]+$/, '')     // trailing symbols / % = etc.
        .trim();
}

/**
 * Collect text from `startIdx` until the next numbered label,
 * a known non-content line (dates, blood group, signature, etc.),
 * or lines that look like OCR garbage (very short, mostly symbols).
 */
function collectUntilNextLabel(lines: string[], startIdx: number): string[] {
    const parts: string[] = [];
    for (let i = startIdx; i < lines.length; i++) {
        const line = lines[i];
        // Stop on numbered labels (e.g. "3.", "9.", "10.")
        if (/^\d{1,2}[.\s]/.test(line)) break;
        // Stop on known non-content lines
        if (/\b(blood|group|signature|holder|commission|motor|traffic)\b/i.test(line)) break;
        // Stop on lines that are mostly symbols / very short garbage
        if (line.replace(/[^a-zA-Z]/g, '').length < 3) break;
        parts.push(line);
    }
    return parts;
}

// ═══════════════════════════════════════════════════════════
//  MAIN PARSERS
// ═══════════════════════════════════════════════════════════

/**
 * Parse raw OCR text from a Sri Lankan Driving License.
 *
 * Sri Lankan licenses label fields with numbers:
 *   5. License Number          4c. NIC Number
 *   1,2. Full Name (Surname + Other Names)
 *   8. Address
 *
 * Label-based extraction is used first, with standalone regex as fallback.
 */
export function parseLicenseText(raw: string): LicenseScanResult {
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    console.log(lines);

    // ── License Number (label "5.") ──
    let licenseNumber = '';
    for (const line of lines) {
        if (LABEL_5.test(line)) {
            // Extract text right after "5." — e.g. "5. B5594504 4c. 200120201068"
            const after5 = line.replace(/^.*?5\.\s*/, '');
            // Take the first token (stop before "4c." if on same line)
            const firstToken = after5.split(/\s+/)[0];
            if (firstToken && /[A-Z]/i.test(firstToken)) {
                licenseNumber = firstToken.replace(/[^A-Z0-9]/gi, '');
            }
            break;
        }
    }
    // Fallback: standalone regex
    if (!licenseNumber) {
        const licMatch = raw.match(LICENSE_NUM);
        if (licMatch) licenseNumber = licMatch[1];
    }

    // ── NIC Number (label "4c.") ──
    let nicNumber = '';
    for (const line of lines) {
        if (LABEL_4C.test(line)) {
            // Extract text right after "4c." — e.g. "4c. 200120201068"
            const after4c = line.replace(/^.*?4\s*[cC]\.\s*/, '');
            const firstToken = after4c.split(/\s+/)[0];
            if (firstToken && /\d{9,12}/.test(firstToken)) {
                nicNumber = firstToken.replace(/[^0-9VvXx]/g, '');
            }
            break;
        }
    }
    // Fallback: standalone regex
    if (!nicNumber) {
        const nicNewMatch = raw.match(NIC_NEW);
        const nicOldMatch = raw.match(NIC_OLD);
        if (nicNewMatch) nicNumber = nicNewMatch[1];
        else if (nicOldMatch) nicNumber = nicOldMatch[1];
    }

    // ── Label-based extraction ──
    let fullName = '';
    let driverAddress = '';

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // ── Combined "1,2." label → Full Name (surname + other names on same line) ──
        if (!fullName && LABEL_1_2.test(line)) {
            const value = stripLabel(line);
            const nameParts = [cleanOcrNoise(value)];
            // Grab continuation lines (name may wrap)
            const continuations = collectUntilNextLabel(lines, i + 1);
            for (const cont of continuations) {
                // Stop if next line is label 8 (address)
                if (LABEL_8.test(cont)) break;
                nameParts.push(cleanOcrNoise(cont));
            }
            fullName = nameParts.filter(Boolean).join(' ');
            continue;
        }

        // ── Separate "1." label → Surname only ──
        if (!fullName && LABEL_1.test(line) && !LABEL_1_2.test(line)) {
            const value = stripLabel(line);
            const surnameParts = [cleanOcrNoise(value)];
            // Check for continuation lines before label 2
            const continuations = collectUntilNextLabel(lines, i + 1);
            for (const cont of continuations) {
                if (LABEL_2.test(cont) || LABEL_8.test(cont)) break;
                surnameParts.push(cleanOcrNoise(cont));
            }
            fullName = surnameParts.filter(Boolean).join(' ');
        }

        // ── "2." label → Other Names (prepend to name) ──
        if (LABEL_2.test(line) && !LABEL_1_2.test(line)) {
            const value = stripLabel(line);
            const otherParts = [cleanOcrNoise(value)];
            const continuations = collectUntilNextLabel(lines, i + 1);
            for (const cont of continuations) {
                if (LABEL_8.test(cont)) break;
                otherParts.push(cleanOcrNoise(cont));
            }
            const otherNames = otherParts.filter(Boolean).join(' ');
            // Prepend other names before surname
            fullName = otherNames + (fullName ? ' ' + fullName : '');
        }

        // ── "8." label → Address (may span multiple lines) ──
        if (!driverAddress && LABEL_8.test(line)) {
            const value = stripLabel(line);
            const addrParts = value.length > 1 ? [cleanOcrNoise(value)] : [];
            const continuations = collectUntilNextLabel(lines, i + 1);
            addrParts.push(...continuations.map(cleanOcrNoise));
            driverAddress = addrParts.filter(Boolean).join(', ');
        }
    }

    const driverName = fullName.trim();

    // ── Fallback: generic "Name" / "Address" labels ──
    let fallbackName = '';
    let fallbackAddress = '';
    if (!driverName) {
        for (let i = 0; i < lines.length; i++) {
            if (/\b(name|full\s*name|holder)\b/i.test(lines[i])) {
                const colonSplit = lines[i].split(/[:–-]\s*/);
                if (colonSplit.length > 1 && colonSplit[1].trim().length > 2) {
                    fallbackName = colonSplit[1].trim();
                } else if (i + 1 < lines.length) {
                    fallbackName = lines[i + 1];
                }
                break;
            }
        }
    }
    if (!driverAddress) {
        for (let i = 0; i < lines.length; i++) {
            if (/\b(address|addr)\b/i.test(lines[i])) {
                const colonSplit = lines[i].split(/[:–-]\s*/);
                if (colonSplit.length > 1 && colonSplit[1].trim().length > 2) {
                    fallbackAddress = colonSplit[1].trim();
                } else if (i + 1 < lines.length) {
                    const addrLines: string[] = [];
                    for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
                        if (/\b(name|nic|license|date|class|blood|dob|issued)\b/i.test(lines[j])) break;
                        addrLines.push(lines[j]);
                    }
                    fallbackAddress = addrLines.join(', ');
                }
                break;
            }
        }
    }

    return {
        nicNumber,
        licenseNumber,
        driverName: driverName || fallbackName,
        driverAddress: driverAddress || fallbackAddress,
    };
}

/**
 * Parse raw OCR text from a vehicle number plate image.
 *
 * Tries multiple common Sri Lankan plate formats and returns the
 * best match, normalised to uppercase with a hyphen separator.
 */
export function parseVehiclePlateText(raw: string): VehiclePlateScanResult {
    console.log('[VehiclePlate OCR] Raw text:', JSON.stringify(raw));

    // Normalize: uppercase, fix common OCR letter/digit confusion
    const normalized = raw
        .toUpperCase()
        .replace(/[^A-Z0-9\s\-–\.]/g, ' ')  // keep letters, digits, spaces, hyphens, dots
        .replace(/\s+/g, ' ')                 // collapse whitespace
        .trim();

    console.log('[VehiclePlate OCR] Normalized:', JSON.stringify(normalized));

    // Try matching against the full text first, then each line individually.
    // OCR often returns the plate number on its own line.
    const candidates = [normalized, ...normalized.split(/\s{2,}|\n/)];

    // Also try each line from the original raw text
    const rawLines = raw.split('\n').map(l => l.trim().toUpperCase().replace(/[^A-Z0-9\s\-–]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
    candidates.push(...rawLines);

    for (const text of candidates) {
        // Try "WP CAB-1234" pattern (province prefix)
        const provinceMatch = text.match(VEHICLE_PATTERNS[2]);
        if (provinceMatch) {
            return { vehicleNumber: `${provinceMatch[1]} ${provinceMatch[2]}-${provinceMatch[3]}` };
        }

        // Try "CAB-1234" / "KX-1234"
        const alphaMatch = text.match(VEHICLE_PATTERNS[0]);
        if (alphaMatch) {
            return { vehicleNumber: `${alphaMatch[1]}-${alphaMatch[2]}` };
        }

        // Try "12-3456"
        const numericMatch = text.match(VEHICLE_PATTERNS[1]);
        if (numericMatch) {
            return { vehicleNumber: `${numericMatch[1]}-${numericMatch[2]}` };
        }

        // Try "CAB 1234" (no hyphen)
        const spaceMatch = text.match(VEHICLE_PATTERNS[3]);
        if (spaceMatch) {
            return { vehicleNumber: `${spaceMatch[1]}-${spaceMatch[2]}` };
        }
    }

    // ── Final fallback: very flexible pattern ──
    // Look for ANY sequence of 2-3 letters followed by 3-4 digits anywhere
    // This catches cases where OCR adds noise around the plate number
    const flexMatch = normalized.match(/([A-Z]{2,3})\s*[-–. ]*\s*(\d{3,4})/);
    if (flexMatch) {
        console.log('[VehiclePlate OCR] Matched via flexible fallback');
        return { vehicleNumber: `${flexMatch[1]}-${flexMatch[2]}` };
    }

    // Also try digits-only plate: "62-1234" etc.
    const flexNumMatch = normalized.match(/(\d{2,3})\s*[-–. ]*\s*(\d{3,4})/);
    if (flexNumMatch) {
        console.log('[VehiclePlate OCR] Matched via numeric fallback');
        return { vehicleNumber: `${flexNumMatch[1]}-${flexNumMatch[2]}` };
    }

    console.log('[VehiclePlate OCR] No match found in text');
    return { vehicleNumber: '' };
}
