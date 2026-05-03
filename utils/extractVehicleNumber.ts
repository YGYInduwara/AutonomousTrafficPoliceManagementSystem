/**
 * Extract a Sri Lankan vehicle number plate from OCR output.
 *
 * Supported formats:
 *  1. Modern standard : 2–3 English letters + optional space/hyphen + 4 digits
 *     e.g. "CAA-1234", "BIC 3707", "WP CAA 1234" → "CAA-1234" / "BIC-3707"
 *     Optional province prefix (WP, CP, SP, NP, EP, NW, NC, SG, UV, UP) is stripped.
 *
 *  2. Vintage "Sri" : 1–3 digits + ශ්‍රී / Sri / SRI + 4 digits
 *     e.g. "15 ශ්‍රී 1234", "301 SRI 5678" → "15-ශ්‍රී-1234" / "301-SRI-5678"
 *
 * Handles common OCR noise:
 *  - Letter O ↔ digit 0 confusion
 *  - Spaces between characters ("B I C" → "BIC")
 *  - Text split across multiple lines
 *
 * ⛔ Explicitly IGNORES digit-only patterns like "152-5364".
 */

// ── Sri Lankan province codes (2 letters) ──────────────────────────
const PROVINCES = new Set([
    'WP', 'CP', 'SP', 'NP', 'EP', 'NW', 'NC', 'SG', 'UV', 'UP',
]);

/**
 * Pre-process a raw OCR string:
 *  - collapse internal whitespace in short letter groups ("B I C" → "BIC")
 *  - fix common O/0 confusion in the digits portion
 */
function preprocess(text: string): string {
    // Collapse tabs and excess spaces into a single space
    let t = text.replace(/[\t]+/g, ' ').trim();

    // Fix spaced-out letters: "B I C" → "BIC", "C A A" → "CAA"
    // Look for 2-3 single letters separated by single spaces
    t = t.replace(/\b([A-Z])\s([A-Z])\s([A-Z])\b/gi, '$1$2$3');
    t = t.replace(/\b([A-Z])\s([A-Z])\b/gi, '$1$2');

    return t;
}

/**
 * In the 4-digit portion, replace letter-O with zero.
 */
function fixDigits(digits: string): string {
    return digits.replace(/[Oo]/g, '0');
}

// ── Pattern 1 – Modern plates ──────────────────────────────────────
// Optional province code, then 2–3 uppercase letters,
// optional space/hyphen, exactly 4 digit-like characters (may contain O).
const MODERN_REGEX =
    /(?:([A-Z]{2})\s+)?([A-Z]{2,3})\s*[-–—]?\s*([0-9Oo]{4})(?![0-9])/i;

// ── Pattern 2 – Vintage "Sri" plates ───────────────────────────────
const VINTAGE_REGEX =
    /(\d{1,3})\s*[-–—]?\s*(ශ්‍?රී|Sri|SRI)\s*[-–—]?\s*([0-9Oo]{4})(?![0-9])/;

/**
 * Try to extract a plate from a single (possibly preprocessed) string.
 */
export function extractVehicleNumber(ocrText: string): string | null {
    if (!ocrText || !ocrText.trim()) return null;

    const text = preprocess(ocrText);

    // Try vintage first (more specific — requires "Sri" keyword)
    const vintageMatch = text.match(VINTAGE_REGEX);
    if (vintageMatch) {
        const [, digits, sri, last4] = vintageMatch;
        return `${digits}-${sri}-${fixDigits(last4)}`;
    }

    // Try modern
    const modernMatch = text.match(MODERN_REGEX);
    if (modernMatch) {
        const [, province, letters, digits] = modernMatch;
        // Strip province prefix — we only want the core plate
        return `${letters.toUpperCase()}-${fixDigits(digits)}`;
    }

    return null;
}

/**
 * Scan an array of OCR text lines and return the FIRST valid plate.
 *
 * Strategy:
 *  1. Try each line individually
 *  2. Try joining adjacent pairs of lines (handles "BIC\n3707")
 *  3. Try joining all lines into one string (handles 3-line splits like "UP\nBIC\n3707")
 */
export function extractVehicleNumberFromLines(lines: string[]): string | null {
    if (!lines || lines.length === 0) return null;

    // Pass 1 — individual lines
    for (const line of lines) {
        const plate = extractVehicleNumber(line);
        if (plate) return plate;
    }

    // Pass 2 — adjacent pairs
    for (let i = 0; i < lines.length - 1; i++) {
        const combined = `${lines[i]} ${lines[i + 1]}`;
        const plate = extractVehicleNumber(combined);
        if (plate) return plate;
    }

    // Pass 3 — sliding window of 3 adjacent lines
    for (let i = 0; i < lines.length - 2; i++) {
        const combined = `${lines[i]} ${lines[i + 1]} ${lines[i + 2]}`;
        const plate = extractVehicleNumber(combined);
        if (plate) return plate;
    }

    // Pass 4 — all lines joined (last resort)
    const allText = lines.join(' ');
    return extractVehicleNumber(allText);
}
