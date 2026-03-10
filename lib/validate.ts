/**
 * ATPMS — Shared Validation Utility
 * Use on both API routes (server-side) and frontend (client-side imports).
 */

// ── String sanitisation ────────────────────────────────────────────────────

/** Trims and collapses internal whitespace to a single space. */
export function sanitizeStr(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ');
}

/** Returns true if the string is non-empty after trimming. */
export function isNonEmpty(value: string): boolean {
  return value.trim().length > 0;
}

// ── Name ───────────────────────────────────────────────────────────────────

/** Full name: 2-100 chars, letters/spaces/hyphens/apostrophes only. */
export function validateName(name: string): string | null {
  const v = sanitizeStr(name);
  if (!v) return 'Name is required.';
  if (v.length < 2) return 'Name must be at least 2 characters.';
  if (v.length > 100) return 'Name must not exceed 100 characters.';
  if (!/^[a-zA-Z\s'\-\.]+$/.test(v)) return 'Name may only contain letters, spaces, hyphens, or apostrophes.';
  return null;
}

// ── Email ──────────────────────────────────────────────────────────────────

/** RFC-5321 simplified email validation + max length 254. */
export function validateEmail(email: string): string | null {
  const v = sanitizeStr(email).toLowerCase();
  if (!v) return 'Email is required.';
  if (v.length > 254) return 'Email must not exceed 254 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address.';
  return null;
}

// ── Password ───────────────────────────────────────────────────────────────

/** Min 8, max 128, must contain uppercase, lowercase, digit, and special char. */
export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 128) return 'Password must not exceed 128 characters.';
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain at least one special character (e.g. @, #, !).';
  return null;
}

// ── Sri Lanka NIC ──────────────────────────────────────────────────────────

/**
 * Accepts old format (9 digits + V or X) or new format (12 digits).
 * Returns the normalised uppercase NIC or null if invalid.
 */
export function validateNIC(nic: string): string | null {
  const v = sanitizeStr(nic).toUpperCase();
  if (!v) return 'NIC is required.';
  if (/^\d{9}[VX]$/.test(v)) return null;   // old format
  if (/^\d{12}$/.test(v)) return null;        // new format
  return 'Enter a valid NIC (e.g. 200012345678 or 991234567V).';
}

/** Returns the cleaned uppercase NIC string (use after validateNIC passes). */
export function normalizeNIC(nic: string): string {
  return sanitizeStr(nic).toUpperCase();
}

// ── Sri Lanka Phone ────────────────────────────────────────────────────────

/**
 * Accepts:
 *   0771234567   (local 10-digit starting with 07)
 *   +94771234567 (E.164 with country code)
 *   94771234567  (without +)
 * Returns cleaned string or null if invalid.
 */
export function validatePhone(phone: string): string | null {
  const v = sanitizeStr(phone).replace(/[\s\-()]/g, '');
  if (!v) return null; // phone is optional unless caller checks isNonEmpty first
  const digits = v.replace(/^\+/, '');
  // Local: 07XXXXXXXX (10 digits)
  if (/^0[1-9]\d{8}$/.test(v)) return null;
  // E.164 with 94: 94XXXXXXXXX (11 digits)
  if (/^94[1-9]\d{8}$/.test(digits)) return null;
  return 'Enter a valid Sri Lanka phone number (e.g. 0771234567 or +94771234567).';
}

/** Normalises any accepted phone form to +94XXXXXXXXX. */
export function normalizePhone(phone: string): string {
  const v = sanitizeStr(phone).replace(/[\s\-()]/g, '');
  if (v.startsWith('+94')) return v;
  if (v.startsWith('94')) return '+' + v;
  if (v.startsWith('0')) return '+94' + v.slice(1);
  return v;
}

// ── Vehicle Number ─────────────────────────────────────────────────────────

/**
 * Sri Lanka vehicle number: e.g. ABC-1234 or AB-1234 or WP-AB-1234.
 * Allows 2-10 alphanumeric chars with optional hyphens.
 */
export function validateVehicleNumber(num: string): string | null {
  const v = sanitizeStr(num).toUpperCase();
  if (!v) return 'Vehicle number is required.';
  if (v.length < 4) return 'Vehicle number is too short.';
  if (v.length > 15) return 'Vehicle number must not exceed 15 characters.';
  if (!/^[A-Z0-9][A-Z0-9\-]{2,13}[A-Z0-9]$/.test(v)) return 'Enter a valid vehicle number (e.g. ABC-1234).';
  return null;
}

// ── Sri Lanka Driving Licence Number ──────────────────────────────────────

/**
 * Sri Lanka driving licence: 1–3 uppercase letters optionally followed by a
 * hyphen, then 4–10 digits.  e.g. B1234567, NC-123456, WP1234567.
 * Field is optional — pass an empty string to skip validation.
 */
export function validateLicenceNo(licenceNo: string): string | null {
  const v = sanitizeStr(licenceNo).toUpperCase();
  if (!v) return null; // optional field
  if (v.length > 15) return 'Licence number must not exceed 15 characters.';
  if (!/^[A-Z]{1,3}-?\d{4,10}$/.test(v)) return 'Enter a valid licence number (e.g. B1234567 or NC-123456).';
  return null;
}

// ── Latitude / Longitude ───────────────────────────────────────────────────

export function validateLatLng(lat: unknown, lng: unknown): string | null {
  const la = Number(lat);
  const lo = Number(lng);
  if (isNaN(la) || isNaN(lo)) return 'Latitude and longitude must be numbers.';
  if (la < -90 || la > 90) return 'Latitude must be between -90 and 90.';
  if (lo < -180 || lo > 180) return 'Longitude must be between -180 and 180.';
  return null;
}

// ── Time (HH:MM) ───────────────────────────────────────────────────────────

/** Validates HH:MM 24-hour time string. */
export function validateHHMM(time: string): string | null {
  const v = sanitizeStr(time);
  if (!v) return 'Time is required.';
  if (!/^\d{2}:\d{2}$/.test(v)) return 'Time must be in HH:MM format.';
  const [h, m] = v.split(':').map(Number);
  if (h < 0 || h > 23) return 'Hour must be between 00 and 23.';
  if (m < 0 || m > 59) return 'Minute must be between 00 and 59.';
  return null;
}

// ── Amount ─────────────────────────────────────────────────────────────────

/** Validates a monetary amount: positive number, max 10,000,000 LKR. */
export function validateAmount(amount: unknown, label = 'Amount'): string | null {
  const v = Number(amount);
  if (isNaN(v)) return `${label} must be a number.`;
  if (v <= 0) return `${label} must be greater than 0.`;
  if (v > 10_000_000) return `${label} must not exceed 10,000,000.`;
  return null;
}

// ── Text / Description ─────────────────────────────────────────────────────

/** Generic text field: trim, non-empty, max length. */
export function validateText(
  value: string,
  label: string,
  { min = 1, max = 1000 }: { min?: number; max?: number } = {}
): string | null {
  const v = sanitizeStr(value);
  if (!v) return `${label} is required.`;
  if (v.length < min) return `${label} must be at least ${min} characters.`;
  if (v.length > max) return `${label} must not exceed ${max} characters.`;
  return null;
}

// ── OTP ────────────────────────────────────────────────────────────────────

/** Exactly 6 digits. */
export function validateOTP(otp: string): string | null {
  const v = sanitizeStr(otp);
  if (!v) return 'OTP is required.';
  if (!/^\d{6}$/.test(v)) return 'OTP must be exactly 6 digits.';
  return null;
}

// ── Collect errors helper ──────────────────────────────────────────────────

/**
 * Runs an array of validator calls and returns the first error string found,
 * or null if all pass.
 *
 * Usage:
 *   const err = firstError([validateName(name), validateEmail(email)]);
 *   if (err) return NextResponse.json({ success: false, message: err }, { status: 400 });
 */
export function firstError(results: (string | null)[]): string | null {
  return results.find(r => r !== null) ?? null;
}

/**
 * Returns an object mapping field names to their first error message.
 * Fields with no error are omitted.
 */
export function collectErrors(fields: Record<string, string | null>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, err] of Object.entries(fields)) {
    if (err) out[key] = err;
  }
  return out;
}
