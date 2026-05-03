import { NextRequest, NextResponse } from 'next/server';
import { extractVehicleNumberFromLines } from '@/utils/extractVehicleNumber';

// ═══════════════════════════════════════════════════════════════
//  POST /api/scan-plate
//  Accepts multipart/form-data with an "image" field.
//  Sends image to Azure Computer Vision Read API (v3.2),
//  extracts text lines, runs strict Sri Lankan plate regex,
//  and returns { success, plateNumber } or an error.
// ═══════════════════════════════════════════════════════════════

const AZURE_ENDPOINT = process.env.AZURE_VISION_ENDPOINT ?? '';
const AZURE_KEY = process.env.AZURE_VISION_KEY ?? '';

export async function POST(req: NextRequest) {
    // ── 0. Validate Azure credentials ──────────────────────────
    if (!AZURE_ENDPOINT || !AZURE_KEY) {
        return NextResponse.json(
            { success: false, message: 'Azure Vision credentials not configured' },
            { status: 500 },
        );
    }

    try {
        // ── 1. Read the uploaded image ───────────────────────────
        const formData = await req.formData();
        const file = formData.get('image') as File | null;

        if (!file) {
            return NextResponse.json(
                { success: false, message: 'No image provided' },
                { status: 400 },
            );
        }

        const imageBuffer = Buffer.from(await file.arrayBuffer());

        if (imageBuffer.length === 0) {
            return NextResponse.json(
                { success: false, message: 'Empty image file' },
                { status: 400 },
            );
        }

        console.log(
            `[scan-plate] Received file: type=${file.type}, size=${file.size}, bytes=${imageBuffer.length}`,
        );

        // ── 2. Submit image to Azure Computer Vision Read v3.2 ───
        const analyzeUrl = `${AZURE_ENDPOINT}/vision/v3.2/read/analyze`;
        const analyzeRes = await fetch(analyzeUrl, {
            method: 'POST',
            headers: {
                'Ocp-Apim-Subscription-Key': AZURE_KEY,
                'Content-Type': 'application/octet-stream',
            },
            body: imageBuffer,
        });

        if (!analyzeRes.ok) {
            const errBody = await analyzeRes.text();
            console.error('[scan-plate] Azure analyze failed:', analyzeRes.status, errBody);
            return NextResponse.json(
                { success: false, message: `Azure API error: ${analyzeRes.status}` },
                { status: 502 },
            );
        }

        // ── 3. Poll for results ──────────────────────────────────
        const operationLocation = analyzeRes.headers.get('Operation-Location');
        if (!operationLocation) {
            return NextResponse.json(
                { success: false, message: 'No Operation-Location header from Azure' },
                { status: 502 },
            );
        }

        let resultData: any = null;
        const maxAttempts = 20; // max ~20 seconds

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            await new Promise((r) => setTimeout(r, 1000));

            const pollRes = await fetch(operationLocation, {
                headers: { 'Ocp-Apim-Subscription-Key': AZURE_KEY },
            });
            const pollJson = await pollRes.json();

            if (pollJson.status === 'succeeded') {
                resultData = pollJson;
                break;
            } else if (pollJson.status === 'failed') {
                console.error('[scan-plate] Azure read failed:', pollJson);
                return NextResponse.json(
                    { success: false, message: 'Azure OCR processing failed' },
                    { status: 502 },
                );
            }
            // else 'running' | 'notStarted' → keep polling
        }

        if (!resultData) {
            return NextResponse.json(
                { success: false, message: 'Azure OCR timed out' },
                { status: 504 },
            );
        }

        // ── 4. Extract text lines from Azure response ────────────
        const lines: string[] = [];
        for (const readResult of resultData.analyzeResult?.readResults ?? []) {
            for (const line of readResult.lines ?? []) {
                lines.push(line.text);
            }
        }

        console.log('[scan-plate] OCR lines:', lines);

        if (lines.length === 0) {
            return NextResponse.json(
                { success: false, message: 'No text detected in the image' },
                { status: 200 },
            );
        }

        // ── 5. Run strict Sri Lankan plate regex ──────────────────
        const plateNumber = extractVehicleNumberFromLines(lines);

        if (!plateNumber) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Could not detect a valid Sri Lankan number plate',
                    ocrLines: lines, // return raw lines so frontend can show them for debugging
                },
                { status: 200 },
            );
        }

        // ── 6. Return the cleaned plate number ───────────────────
        return NextResponse.json(
            {
                success: true,
                plateNumber: plateNumber.toUpperCase(),
                ocrLines: lines,
            },
            { status: 200 },
        );
    } catch (err: any) {
        console.error('[scan-plate] Unexpected error:', err);
        return NextResponse.json(
            { success: false, message: err.message || 'Internal server error' },
            { status: 500 },
        );
    }
}
