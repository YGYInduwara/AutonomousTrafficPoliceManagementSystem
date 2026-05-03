'use client';

import { useState, useRef, useCallback } from 'react';
import {
    parseLicenseText,
    parseVehiclePlateText,
    LicenseScanResult,
    VehiclePlateScanResult,
} from '@/utils/ocrScanner';

// Re-export for backward compatibility
export type ScanResult = LicenseScanResult;

// ═══════════════════════════════════════════════════════════
//  SHARED MINI-SCANNER HOOK  (uses Azure AI Vision via /api/ocr)
// ═══════════════════════════════════════════════════════════

// Azure Vision v3.2 only supports JPEG, PNG, BMP, PDF, TIFF.
// Phone cameras (especially via capture="environment") can produce
// HEIC, WEBP, or other unsupported formats. This helper converts
// any browser-displayable image to JPEG via an off-screen canvas.
async function convertToJpeg(file: File): Promise<Blob> {
    // If already JPEG/PNG/BMP/TIFF, skip conversion
    const supported = ['image/jpeg', 'image/png', 'image/bmp', 'image/tiff'];
    if (supported.includes(file.type)) {
        return file;
    }

    return new Promise<Blob>((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    URL.revokeObjectURL(objectUrl);
                    resolve(file); // fallback to original
                    return;
                }
                ctx.drawImage(img, 0, 0);
                canvas.toBlob(
                    (blob) => {
                        URL.revokeObjectURL(objectUrl);
                        if (blob) resolve(blob);
                        else resolve(file); // fallback to original
                    },
                    'image/jpeg',
                    0.92,
                );
            } catch {
                URL.revokeObjectURL(objectUrl);
                resolve(file); // fallback to original
            }
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(file); // fallback to original
        };

        img.src = objectUrl;
    });
}

type ScanState = 'idle' | 'scanning' | 'success' | 'error';

function useOcrScanner<T>(parser: (text: string) => T, validator: (result: T) => boolean) {
    const [scanState, setScanState] = useState<ScanState>('idle');
    const [progress, setProgress] = useState(0);
    const [preview, setPreview] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const reset = () => {
        setScanState('idle');
        setProgress(0);
        setPreview(null);
        setErrorMsg('');
    };

    const processImage = useCallback(
        async (file: File): Promise<T | null> => {
            const url = URL.createObjectURL(file);
            setPreview(url);
            setScanState('scanning');
            setProgress(0);
            setErrorMsg('');

            // Simulate progress while Azure processes (server-side)
            const progressInterval = setInterval(() => {
                setProgress((prev) => (prev < 90 ? prev + 10 : prev));
            }, 600);

            try {
                // Convert to JPEG if the browser produced an unsupported format
                // (e.g. HEIC from iPhone camera, WEBP from Android)
                const imageBlob = await convertToJpeg(file);

                const formData = new FormData();
                formData.append('image', imageBlob, 'scan.jpg');

                const res = await fetch('/api/ocr', {
                    method: 'POST',
                    body: formData,
                });

                clearInterval(progressInterval);
                setProgress(100);

                if (!res.ok) {
                    const errJson = await res.json().catch(() => ({}));
                    throw new Error(errJson.error || `OCR failed (${res.status})`);
                }

                const { text } = await res.json();
                const result = parser(text);
                console.log(result);

                if (!validator(result)) {
                    setScanState('error');
                    setErrorMsg('Could not extract details. Try a clearer photo or enter manually.');
                    console.log('Validation failed');
                    return null;
                }

                setScanState('success');
                return result;
            } catch (err: any) {
                clearInterval(progressInterval);
                setScanState('error');
                setErrorMsg(err.message || 'OCR processing failed. Please try again or enter manually.');
                return null;
            }
        },
        [parser, validator],
    );

    return { scanState, progress, preview, errorMsg, fileInputRef, reset, processImage };
}

// ═══════════════════════════════════════════════════════════
//  LICENSE SCANNER (full card — NIC, License, Name, Address)
// ═══════════════════════════════════════════════════════════

interface LicenseScannerProps {
    onScanComplete: (data: LicenseScanResult) => void;
}

export default function LicenseScanner({ onScanComplete }: LicenseScannerProps) {
    const [scanResult, setScanResult] = useState<LicenseScanResult | null>(null);

    const { scanState, progress, preview, errorMsg, fileInputRef, reset, processImage } =
        useOcrScanner<LicenseScanResult>(
            parseLicenseText,
            (r) => !!(r.nicNumber || r.licenseNumber || r.driverName),
        );

    const resetScanner = () => {
        reset();
        setScanResult(null);
    };

    const handleFile = async (file: File) => {
        const result = await processImage(file);
        if (result) {
            setScanResult(result);
            onScanComplete(result);
        }
    };

    const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (f) handleFile(f);
    };

    const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f && f.type.startsWith('image/')) handleFile(f);
    };

    // ─── Scanning ───
    if (scanState === 'scanning') {
        return (
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-2xl p-6 mb-6">
                <div className="flex items-center space-x-4">
                    {preview && (
                        <img src={preview} alt="License preview" className="w-20 h-20 object-cover rounded-xl border-2 border-blue-200" />
                    )}
                    <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                            <svg className="animate-spin h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            <span className="font-semibold text-blue-950">Scanning License...</span>
                        </div>
                        <div className="w-full bg-blue-200 rounded-full h-2.5">
                            <div className="bg-blue-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                        </div>
                        <span className="text-xs text-blue-800/60 mt-1 block">{progress}% complete</span>
                    </div>
                </div>
            </div>
        );
    }

    // ─── Success ───
    if (scanState === 'success' && scanResult) {
        return (
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 rounded-2xl p-6 mb-6">
                <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <span className="font-semibold text-green-900">License Scanned Successfully</span>
                    </div>
                    <button onClick={resetScanner} className="text-sm font-medium text-green-700 hover:text-green-900 px-3 py-1 rounded-lg hover:bg-green-100 transition-colors">
                        Rescan
                    </button>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                        <span className="text-green-800/60">NIC</span>
                        <div className="font-semibold text-green-950">{scanResult.nicNumber || '—'}</div>
                    </div>
                    <div>
                        <span className="text-green-800/60">License</span>
                        <div className="font-semibold text-green-950">{scanResult.licenseNumber || '—'}</div>
                    </div>
                    <div>
                        <span className="text-green-800/60">Name</span>
                        <div className="font-semibold text-green-950">{scanResult.driverName || '—'}</div>
                    </div>
                    <div>
                        <span className="text-green-800/60">Address</span>
                        <div className="font-semibold text-green-950">{scanResult.driverAddress || '—'}</div>
                    </div>
                </div>
                <p className="text-xs text-green-800/50 mt-3">Fields have been auto-filled. You can still edit them below.</p>
            </div>
        );
    }

    // ─── Error ───
    if (scanState === 'error') {
        return (
            <div className="bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-200 rounded-2xl p-6 mb-6">
                <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>
                        <div>
                            <span className="font-semibold text-red-900">Scan Failed</span>
                            <p className="text-sm text-red-800/70 mt-0.5">{errorMsg}</p>
                        </div>
                    </div>
                    <button onClick={resetScanner} className="text-sm font-medium text-red-700 hover:text-red-900 px-3 py-1 rounded-lg hover:bg-red-100 transition-colors">
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    // ─── Idle ───
    return (
        <div className="mb-6">
            <div
                onDrop={onDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
                className="relative border-2 border-dashed border-blue-300 rounded-2xl p-6 text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50/50 transition-all group"
            >
                <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={onFileChange} className="hidden" />
                <div className="flex flex-col items-center">
                    <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                        <svg className="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                    </div>
                    <p className="font-semibold text-blue-950 mb-1">Scan Driving License</p>
                    <p className="text-sm text-blue-800/60">Take a photo or upload an image to auto-fill driver details</p>
                    <p className="text-xs text-blue-800/40 mt-2">Supports JPG, PNG • NIC, License No., Name & Address will be extracted</p>
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════
//  VEHICLE PLATE SCANNER (inline button next to input)
// ═══════════════════════════════════════════════════════════

interface VehiclePlateScannerProps {
    onScanComplete: (data: VehiclePlateScanResult) => void;
}

export function VehiclePlateScanner({ onScanComplete }: VehiclePlateScannerProps) {
    const { scanState, progress, errorMsg, fileInputRef, reset, processImage } =
        useOcrScanner<VehiclePlateScanResult>(
            parseVehiclePlateText,
            (r) => !!r.vehicleNumber,
        );

    const handleFile = async (file: File) => {
        const result = await processImage(file);
        if (result) {
            onScanComplete(result);
        }
    };

    const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (f) handleFile(f);
    };

    // Always keep the file input mounted so the File reference stays valid
    // across state transitions (idle → scanning → success/error).
    return (
        <>
            <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={onFileChange} className="hidden" />

            {/* ─── Scanning ─── */}
            {scanState === 'scanning' && (
                <div className="mt-2 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-xl p-3">
                    <div className="flex items-center space-x-3">
                        <svg className="animate-spin h-4 w-4 text-amber-600 flex-shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        <div className="flex-1">
                            <span className="text-sm font-medium text-amber-900">Scanning plate...</span>
                            <div className="w-full bg-amber-200 rounded-full h-1.5 mt-1">
                                <div className="bg-amber-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Error ─── */}
            {scanState === 'error' && (
                <div className="mt-2 bg-red-50 border border-red-200 rounded-xl p-3 flex items-center justify-between">
                    <span className="text-sm text-red-800">{errorMsg}</span>
                    <button onClick={reset} className="text-xs font-medium text-red-700 hover:text-red-900 px-2 py-1 rounded hover:bg-red-100 transition-colors">
                        Retry
                    </button>
                </div>
            )}

            {/* ─── Success ─── */}
            {scanState === 'success' && (
                <div className="mt-2 bg-green-50 border border-green-200 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span className="text-sm font-medium text-green-800">Vehicle number detected!</span>
                    </div>
                    <button onClick={reset} className="text-xs font-medium text-green-700 hover:text-green-900 px-2 py-1 rounded hover:bg-green-100 transition-colors">
                        Rescan
                    </button>
                </div>
            )}

            {/* ─── Idle: scan button ─── */}
            {scanState === 'idle' && (
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 w-full flex items-center justify-center space-x-2 px-3 py-2 bg-amber-50 border border-amber-300 text-amber-800 text-sm font-medium rounded-xl hover:bg-amber-100 hover:border-amber-400 transition-all"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Scan Number Plate</span>
                </button>
            )}
        </>
    );
}
