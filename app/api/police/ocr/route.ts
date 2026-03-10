import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';

const ENDPOINT = (process.env.AZURE_VISION_ENDPOINT ?? '').replace(/\/$/, '');
const KEY      = process.env.AZURE_VISION_KEY ?? '';

// ── Parse Sri Lanka driving-licence text lines ──────────────────────────────
// Field codes printed on the licence (confirmed from real card):
//   5       → Licence number  e.g. "5. B5610011"  (Azure may split "5." / "B5610011")
//   4c      → NIC             e.g. "4c. 200223501406"  (also 4d on older cards)
//   1,2.    → Surname on same line, given name(s) on the next substantive line
//             e.g.  "1,2. ELLADENIYA"  followed by  "GIVIDU DILSHA"
//             NOTE: card has a large "SL" watermark that OCR picks up — must skip it.
function parseSriLankaDL(lines: string[]): {
  nic: string; licenceNo: string; name: string;
} {
  // ── Licence number: field "5" ──────────────────────────────────────────
  // Strategy 1: label + value on the same OCR line  "5. B5610011 ..."
  // Strategy 2: Azure splits them — "5." on one line, "B5610011" on the next
  // Strategy 3: fallback pattern scan for any SL licence-number shape
  let licenceNo = '';

  const SL_LIC_RE = /^[A-Z]{1,3}\d{5,8}$/i; // e.g. B5610011, NC123456

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Same-line: "5. B5610011" or "5 B5610011 4c. ..."
    const sameLineMatch = line.match(/(?:^|[\s,])5\s*[.\s:]+([A-Z]{1,3}\d{5,8})/i);
    if (sameLineMatch) { licenceNo = sameLineMatch[1].toUpperCase(); break; }

    // Split-line: this line is the "5." label, next line is the value
    if (/^5\s*[.:]?\s*$/.test(line)) {
      const nextVal = (lines[i + 1] ?? '').trim();
      if (SL_LIC_RE.test(nextVal)) { licenceNo = nextVal.toUpperCase(); break; }
    }
  }

  // Fallback: scan every line for an isolated licence-number pattern
  if (!licenceNo) {
    for (const line of lines) {
      const val = line.trim();
      if (SL_LIC_RE.test(val)) { licenceNo = val.toUpperCase(); break; }
    }
  }

  // ── NIC: field "4c" (new cards) or "4d" (older cards) ─────────────────
  // Matches  "4c. 200223501406"  or  "4d. 991234567V"
  let nic = '';
  for (const line of lines) {
    const m = line.match(/4\s*[CcDd]\s*[.\s:]+([0-9]{9}[VXvx]?[0-9]{0,3})/i);
    if (m) { nic = m[1].replace(/\s/g, '').toUpperCase(); break; }
  }

  // ── Full name: field "1,2." ────────────────────────────────────────────
  // Layout:  line i   → "1,2. ELLADENIYA"   (surname)
  //          line i+1 → "GIVIDU DILSHA"      (given names)
  // The card also has a large "SL" stamp that OCR reads — skip any line
  // shorter than 4 chars or matching known non-name tokens.
  const SKIP_RE = /^(SL|LK|DL|OK|\d+.*)$/i;

  let name = '';
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/1\s*[,.]?\s*2\s*[.\s:]+([A-Z][A-Z\s\-'.]*)/i);
    if (!m) continue;

    const surname = m[1].replace(/\s{2,}/g, ' ').trim();

    // Look ahead for the given-name line, skipping watermarks / short tokens
    let givenName = '';
    for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
      const candidate = lines[j].trim();
      if (candidate.length < 4)          continue; // too short (e.g. "SL")
      if (SKIP_RE.test(candidate))        continue; // known noise
      if (!/^[A-Z][A-Z\s\-'.]+$/i.test(candidate)) continue; // not a name
      if (/^\d/.test(candidate))          continue; // starts with digit = field label
      givenName = candidate;
      break;
    }

    name = givenName
      ? `${surname} ${givenName}`.replace(/\s{2,}/g, ' ').trim()
      : surname;
    break;
  }

  return { nic, licenceNo, name };
}

export async function POST(req: NextRequest) {
  // ── Auth ────────────────────────────────────────────────────────────────
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const decoded = verifyToken(token);
  if (!decoded || decoded.role !== 'police') {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  if (!ENDPOINT || !KEY) {
    return NextResponse.json(
      { success: false, message: 'Azure Vision is not configured on the server.' },
      { status: 500 }
    );
  }

  // ── Read image from multipart form ──────────────────────────────────────
  let imageBuffer: ArrayBuffer;
  let contentType: string;
  try {
    const form = await req.formData();
    const file = form.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ success: false, message: 'No image file provided.' }, { status: 400 });
    }
    imageBuffer  = await file.arrayBuffer();
    contentType  = file.type || 'application/octet-stream';
  } catch {
    return NextResponse.json({ success: false, message: 'Could not read uploaded image.' }, { status: 400 });
  }

  // ── Submit to Azure Vision Read API (v3.2) ──────────────────────────────
  let operationUrl: string;
  try {
    const submitRes = await fetch(`${ENDPOINT}/vision/v3.2/read/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type':               contentType,
        'Ocp-Apim-Subscription-Key':  KEY,
      },
      body: imageBuffer,
    });

    if (submitRes.status !== 202) {
      const errText = await submitRes.text().catch(() => '');
      console.error('[OCR] Azure submit error:', submitRes.status, errText);
      return NextResponse.json(
        { success: false, message: `Azure OCR submission failed (${submitRes.status}).` },
        { status: 502 }
      );
    }

    operationUrl = submitRes.headers.get('Operation-Location') ?? '';
    if (!operationUrl) throw new Error('No Operation-Location header returned.');
  } catch (e: any) {
    console.error('[OCR] Submit error:', e);
    return NextResponse.json({ success: false, message: 'Could not reach Azure Vision.' }, { status: 502 });
  }

  // ── Poll for result (max 12 s) ──────────────────────────────────────────
  let resultData: any = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    await new Promise(r => setTimeout(r, 1000));
    try {
      const pollRes  = await fetch(operationUrl, {
        headers: { 'Ocp-Apim-Subscription-Key': KEY },
      });
      const pollData = await pollRes.json();

      if (pollData.status === 'succeeded') { resultData = pollData; break; }
      if (pollData.status === 'failed')    throw new Error('Azure OCR analysis failed.');
    } catch (e: any) {
      return NextResponse.json({ success: false, message: e.message || 'Polling error.' }, { status: 502 });
    }
  }

  if (!resultData) {
    return NextResponse.json({ success: false, message: 'OCR timed out. Try again.' }, { status: 504 });
  }

  // ── Extract text lines ──────────────────────────────────────────────────
  const lines: string[] = [];
  for (const page of resultData?.analyzeResult?.readResults ?? []) {
    for (const line of page?.lines ?? []) {
      if (line.text) lines.push(String(line.text));
    }
  }

  // ── Parse DL fields ─────────────────────────────────────────────────────
  const fields = parseSriLankaDL(lines);

  return NextResponse.json({
    success:  true,
    fields,
    rawLines: lines,   // useful for debugging
  });
}
