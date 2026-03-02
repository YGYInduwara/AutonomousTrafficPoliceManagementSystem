import { NextRequest, NextResponse } from 'next/server';

// ═══════════════════════════════════════════════════════════
//  Azure AI Vision – OCR endpoint
//  POST /api/ocr   (multipart/form-data with an "image" field)
//  Returns { text: string } with all recognised lines joined.
// ═══════════════════════════════════════════════════════════

const AZURE_ENDPOINT = process.env.AZURE_VISION_ENDPOINT ?? '';
const AZURE_KEY = process.env.AZURE_VISION_KEY ?? '';

export async function POST(req: NextRequest) {
    if (!AZURE_ENDPOINT || !AZURE_KEY) {
        return NextResponse.json(
            { error: 'Azure Vision credentials not configured' },
            { status: 500 },
        );
    }

    try {
        // ── 1. Read the uploaded image ──
        const formData = await req.formData();
        const file = formData.get('image') as File | null;
        if (!file) {
            return NextResponse.json({ error: 'No image provided' }, { status: 400 });
        }
        const imageBuffer = Buffer.from(await file.arrayBuffer());
        console.log(`[Azure OCR] Received file: type=${file.type}, name=${file.name}, size=${file.size}, bufferBytes=${imageBuffer.length}`);

        if (imageBuffer.length === 0) {
            console.error('[Azure OCR] Empty image buffer received');
            return NextResponse.json({ error: 'Empty image file' }, { status: 400 });
        }

        // ── 2. Call Azure Computer Vision – Read (v3.2) ──
        //    Step A: Submit the image for analysis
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
            console.error('[Azure OCR] Analyze failed:', analyzeRes.status, errBody);
            return NextResponse.json(
                { error: `Azure API error: ${analyzeRes.status}` },
                { status: 502 },
            );
        }

        //    Step B: Poll the result URL until it's ready
        const operationLocation = analyzeRes.headers.get('Operation-Location');
        if (!operationLocation) {
            return NextResponse.json(
                { error: 'No Operation-Location header from Azure' },
                { status: 502 },
            );
        }

        let resultData: any = null;
        const maxAttempts = 20;          // max ~20 seconds
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            await new Promise((r) => setTimeout(r, 1000));  // wait 1s between polls

            const pollRes = await fetch(operationLocation, {
                headers: { 'Ocp-Apim-Subscription-Key': AZURE_KEY },
            });
            const pollJson = await pollRes.json();

            if (pollJson.status === 'succeeded') {
                resultData = pollJson;
                break;
            } else if (pollJson.status === 'failed') {
                console.error('[Azure OCR] Read failed:', pollJson);
                return NextResponse.json(
                    { error: 'Azure OCR processing failed' },
                    { status: 502 },
                );
            }
            // else status === 'running' or 'notStarted' → keep polling
        }

        if (!resultData) {
            return NextResponse.json(
                { error: 'Azure OCR timed out' },
                { status: 504 },
            );
        }

        // ── 3. Extract all text lines ──
        const lines: string[] = [];
        for (const readResult of resultData.analyzeResult?.readResults ?? []) {
            for (const line of readResult.lines ?? []) {
                lines.push(line.text);
            }
        }

        const fullText = lines.join('\n');
        return NextResponse.json({ text: fullText });

    } catch (err: any) {
        console.error('[Azure OCR] Unexpected error:', err);
        return NextResponse.json(
            { error: err.message || 'Internal server error' },
            { status: 500 },
        );
    }
}
