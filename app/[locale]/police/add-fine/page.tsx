'use client';

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { generateConciseSMSSummary, FineSummaryData } from '@/lib/fineSummary';
import { useRouter, usePathname } from 'next/navigation';

const LocationMap = dynamic(() => import('@/components/LocationMap'), { ssr: false });

export default function AddFine() {
    const router = useRouter();
    const pathname = usePathname();
    const locale = pathname?.split('/')[1] || 'en';
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        nicNumber: '',
        licenseNumber: '',
        vehicleNumber: '',
        vehicleType: '',
        driverName: '',
        driverPhone: '',
        driverAddress: '',
        violations: [] as string[],
        location: '',
        latitude: '',
        longitude: '',
        notes: '',
        evidencePhotos: [] as File[],
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [warningTriggered, setWarningTriggered] = useState(false);
    const [incidentCount, setIncidentCount] = useState(0);
    const [vaultInfo, setVaultInfo] = useState<{ vault_id: string; citizen_access_link: string; citizen_linked: boolean } | null>(null);
    const [user, setUser] = useState<any>(null);
    const [pageLoading, setPageLoading] = useState(true);

    // OCR license scan state
    const [isScanning, setIsScanning] = useState(false);
    const [ocrPreview, setOcrPreview] = useState<string | null>(null);
    const [ocrFields, setOcrFields] = useState<{ label: string; value: string }[]>([]);
    const [ocrError, setOcrError] = useState<string | null>(null);
    const licenseInputRef = useRef<HTMLInputElement>(null);


    const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/police/dashboard' },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine', active: true },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
        //{ name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

    const violationTypes = [
        { id: 'speeding', name: 'Speeding', amount: 5000, points: 4 },
        { id: 'no_helmet', name: 'No Helmet', amount: 2500, points: 2 },
        { id: 'red_light', name: 'Running Red Light', amount: 3000, points: 3 },
        { id: 'no_license', name: 'Driving Without License', amount: 10000, points: 6 },
        { id: 'drunk_driving', name: 'Drunk Driving', amount: 25000, points: 12 },
        { id: 'no_insurance', name: 'No Valid Insurance', amount: 25000, points: 4 },
        { id: 'overloading', name: 'Overloading', amount: 5000, points: 3 },
        { id: 'wrong_parking', name: 'Wrong Parking', amount: 1000, points: 1 },
        { id: 'mobile_phone', name: 'Using Mobile Phone', amount: 2000, points: 2 },
        { id: 'no_seatbelt', name: 'No Seatbelt', amount: 2000, points: 2 },
        { id: 'reckless_driving', name: 'Reckless Driving', amount: 15000, points: 8 },
        { id: 'illegal_overtaking', name: 'Illegal Overtaking', amount: 3000, points: 3 },
    ];

    const vehicleTypes = [
        { id: 'motorcycle', name: 'Motorcycle' },
        { id: 'three_wheeler', name: 'Three Wheeler' },
        { id: 'car', name: 'Car / Jeep' },
        { id: 'van', name: 'Van' },
        { id: 'bus', name: 'Bus' },
        { id: 'lorry', name: 'Lorry / Truck' },
        { id: 'other', name: 'Other' },
    ];

    useEffect(() => {
        const checkAuth = () => {
            const token = localStorage.getItem('token');
            const userData = localStorage.getItem('user');

            if (!token || !userData) {
                router.push(`/${locale}/login`);
                return;
            }

            try {
                const parsedUser = JSON.parse(userData);
                if (parsedUser.role !== 'police') {
                    router.push(`/${locale}/login`);
                    return;
                }
                setUser(parsedUser);
            } catch (error) {
                router.push(`/${locale}/login`);
            } finally {
                setPageLoading(false);
            }
        };

        checkAuth();
    }, [router]);

    // ── OCR: parse Sri Lanka Driving Licence text ───────────────────────────
    // Sri Lanka DL field codes:
    //   5    → Licence Number  (e.g. B357808)
    //   4d   → NIC Number      (e.g. C4VWVV906)
    //   2,1  → Full Name       (e.g. LARS THIELMANN)
    //   8    → Address
    //   3    → Date of Birth
    const parseSriLankaDL = (rawText: string) => {
        // Normalise: collapse spaces around field-code separators
        const text = rawText.replace(/\r/g, '').replace(/\t/g, ' ');

        const extract = (pattern: RegExp): string => {
            const m = text.match(pattern);
            return m ? m[1].replace(/\s{2,}/g, ' ').trim() : '';
        };

        // NIC — field 4d (9-12 alphanumeric chars)
        const nicNumber = extract(/4\s*[Dd][.\s:]+([A-Z0-9]{8,12})/i)
            || extract(/NIC[.\s:]+([A-Z0-9]{8,12})/i);

        // Licence number — field 5 (letter + 5-8 digits)
        const licenseNumber = extract(/(?:^|\s|\n)5[.\s:]+([A-Z]{1,2}\d{5,8})/im)
            || extract(/LIC[.\s:]+([A-Z]{1,2}\d{5,8})/i);

        // Full name — field 2,1  (may span the rest of the line)
        const driverName = extract(/2\s*[,.]?\s*1[.\s:]+([A-Z][A-Z\s\-']{1,50}?)(?=\s{2,}|\n|8[.\s]|3[.\s]|$)/i)
            || extract(/NAME[.\s:]+([A-Z][A-Z\s\-']{1,50}?)(?=\s{2,}|\n|$)/i);

        // Address — field 8
        const driverAddress = extract(/8[.\s:]+([A-Z0-9,\s/]{5,80}?)(?=\s{2,}|\n|3[.\s]|4[a-d]|\d+[.\s]|$)/i);

        return { nicNumber, licenseNumber, driverName, driverAddress };
    };

    const handleLicenseScan = async (file: File) => {
        setIsScanning(true);
        setOcrError(null);
        setOcrFields([]);

        // Show preview immediately
        const previewUrl = URL.createObjectURL(file);
        setOcrPreview(previewUrl);

        try {
            // Dynamic import — keeps bundle small; Tesseract only loaded when scanning
            const Tesseract = await import('tesseract.js');
            const worker = await Tesseract.createWorker('eng', 1, {
                // Quiet logs in production
                logger: () => {},
            });

            // PSM 6 = assume a single uniform block of text (works well for ID cards)
            await worker.setParameters({ tessedit_pageseg_mode: '6' as any });

            const { data: { text } } = await worker.recognize(file);
            await worker.terminate();

            const parsed = parseSriLankaDL(text);

            // Build detected fields list for UI feedback
            const detected: { label: string; value: string }[] = [];
            if (parsed.nicNumber)     detected.push({ label: 'NIC Number',      value: parsed.nicNumber });
            if (parsed.licenseNumber) detected.push({ label: 'Licence Number',  value: parsed.licenseNumber });
            if (parsed.driverName)    detected.push({ label: 'Driver Name',     value: parsed.driverName });
            if (parsed.driverAddress) detected.push({ label: 'Address',         value: parsed.driverAddress });

            if (detected.length === 0) {
                setOcrError('Could not extract fields automatically. Please verify the image is clear and fill in manually.');
            } else {
                setOcrFields(detected);
            }

            // Auto-fill form — only overwrite if we actually found a value
            setFormData(prev => ({
                ...prev,
                ...(parsed.nicNumber     && { nicNumber:      parsed.nicNumber }),
                ...(parsed.licenseNumber && { licenseNumber:  parsed.licenseNumber }),
                ...(parsed.driverName    && { driverName:     parsed.driverName }),
                ...(parsed.driverAddress && { driverAddress:  parsed.driverAddress }),
            }));
        } catch (err: any) {
            console.error('OCR error:', err);
            setOcrError('OCR processing failed. Please enter details manually.');
        } finally {
            setIsScanning(false);
        }
    };
    // ────────────────────────────────────────────────────────────────────────

    const handleViolationToggle = (violationId: string) => {
        setFormData(prev => ({
            ...prev,
            violations: prev.violations.includes(violationId)
                ? prev.violations.filter(v => v !== violationId)
                : [...prev.violations, violationId]
        }));
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push(`/${locale}/login`);
    };

    const calculateTotal = () => {
        return formData.violations.reduce((total, vId) => {
            const violation = violationTypes.find(v => v.id === vId);
            return total + (violation?.amount || 0);
        }, 0);
    };

    const calculatePoints = () => {
        return formData.violations.reduce((total, vId) => {
            const violation = violationTypes.find(v => v.id === vId);
            return total + (violation?.points || 0);
        }, 0);
    };

    const getCurrentLocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition((position) => {
                setFormData(prev => ({
                    ...prev,
                    latitude: position.coords.latitude.toFixed(6),
                    longitude: position.coords.longitude.toFixed(6),
                }));
            });
        }
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        try {
            // Get token from localStorage
            const token = localStorage.getItem('token');
            if (!token) {
                alert('Authentication required. Please log in again.');
                setIsSubmitting(false);
                return;
            }

            // Validate phone number
            if (!formData.driverPhone) {
                alert('Phone number is required.');
                setIsSubmitting(false);
                return;
            }

            // For now, use the first violation as the primary one
            // In production, you might need to handle multiple violations differently
            const primaryViolation = violationTypes.find(v => v.id === formData.violations[0]);

            if (!primaryViolation) {
                alert('Please select a violation');
                setIsSubmitting(false);
                return;
            }

            const payload = {
                nic: formData.nicNumber,
                driver_name: formData.driverName,
                phone: formData.driverPhone,
                vehicle_number: formData.vehicleNumber,
                violation_id: formData.violations[0], // Assuming violation_id is a string ID from frontend
                fine_amount: primaryViolation.amount,
                latitude: formData.latitude,
                longitude: formData.longitude,
                location_address: formData.location,
                description: formData.notes,
            };

            const response = await fetch('/api/police/fines', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const error = await response.json();
                console.error('Error creating fine:', error);
                alert(error.message || 'Failed to create fine');
                setIsSubmitting(false);
                return;
            }

            const result = await response.json();

            // Check if warning was triggered
            if (result.warning?.triggered) {
                setWarningTriggered(true);
                setIncidentCount(result.warning.incidentCount);
            }
            
            // Send SMS summary to the driver
            await sendFineSummaryViaSMS();

            setIsSubmitting(false);
            setShowSuccess(true);
        } catch (error) {
            console.error('Error submitting fine:', error);
            alert('Failed to submit fine. Please try again.');
            setIsSubmitting(false);
        }
    };

    const sendFineSummaryViaSMS = async () => {
        try {
            // Prepare summary data
            const selectedViolations = formData.violations.map(vId => {
                const violation = violationTypes.find(v => v.id === vId);
                return {
                    id: vId,
                    name: violation?.name || vId,
                    amount: violation?.amount || 0,
                    points: violation?.points || 0,
                };
            });

            const totalAmount = selectedViolations.reduce((sum, v) => sum + v.amount, 0);
            const totalPoints = selectedViolations.reduce((sum, v) => sum + v.points, 0);

            const summaryData: FineSummaryData = {
                driverName: formData.driverName,
                nicNumber: formData.nicNumber,
                vehicleNumber: formData.vehicleNumber,
                vehicleType: formData.vehicleType,
                violations: selectedViolations,
                totalAmount,
                totalPoints,
                location: formData.location,
                latitude: formData.latitude,
                longitude: formData.longitude,
                issueDate: new Date(),
            };

            // Generate SMS message
            const smsMessage = generateConciseSMSSummary(summaryData);

            // Send SMS
            const smsResponse = await fetch('/api/send-sms', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    to: formData.driverPhone,
                    message: smsMessage,
                }),
            });

            if (!smsResponse.ok) {
                const smsError = await smsResponse.json();
                console.warn('SMS sending failed, but fine was created:', smsError);
                // Don't fail the entire operation if SMS fails
            } else {
                const smsResult = await smsResponse.json();
                console.log('SMS sent successfully:', smsResult);
            }
        } catch (error) {
            console.error('Error sending SMS summary:', error);
            // Don't fail the entire operation if SMS fails
        }
    };

    const Sidebar = () => (
        <>
            <aside className={`fixed inset-y-0 left-0 w-72 bg-gradient-to-b from-blue-950 to-blue-900 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50 shadow-2xl`}>
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="p-6 border-b border-white/10">
                        <Link href={`/${locale}`} className="flex items-center space-x-3 group">
                            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden group-hover:scale-110 transition-transform"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
                            <div>
                                <span className="text-white font-bold text-xl block">ATPMS</span>
                                <span className="text-blue-200/60 text-xs">Police Portal</span>
                            </div>
                        </Link>
                    </div>

                    {/* Officer Info */}
                    <div className="p-6 border-b border-white/10">
                        <div className="flex items-center space-x-3">
                            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                            </div>
                            <div>
                                <div className="text-white font-semibold">{user?.name}</div>
                                <div className="text-blue-200/60 text-sm">Police Officer</div>
                            </div>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                        {menuItems.map((item, index) => (
                            <Link
                                key={index}
                                href={item.href || '#'}
                                className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-300 ${item.active
                                    ? 'bg-white text-blue-950 shadow-lg'
                                    : 'text-blue-200/70 hover:bg-white/10 hover:text-white'
                                    }`}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                                </svg>
                                <span className="font-medium">{item.name}</span>
                            </Link>
                        ))}
                    </nav>

                    {/* Logout */}
                    <div className="p-4 border-t border-white/10">
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center space-x-3 px-4 py-3 text-blue-200/70 hover:bg-red-500 hover:text-white rounded-xl transition-all duration-300"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="font-medium">Logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {sidebarOpen && (
                <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}></div>
            )}
        </>
    );

    if (showSuccess) {
        return (
            <div className="min-h-screen bg-blue-50/50">
                <Sidebar />
                <main className="lg:ml-72 min-h-screen flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl p-8 sm:p-12 max-w-lg w-full text-center shadow-xl">
                        <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg className="w-12 h-12 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h2 className="text-3xl font-black text-blue-950 mb-2">Fine Issued Successfully!</h2>
                        <p className="text-blue-800/60 mb-6">
                            Fine ID: <span className="font-bold text-blue-950">FN-2024-157</span>
                        </p>

                        <div className="bg-blue-50 rounded-2xl p-6 mb-6 text-left">
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <span className="text-blue-800/60">Vehicle</span>
                                    <div className="font-bold text-blue-950">{formData.vehicleNumber}</div>
                                </div>
                                <div>
                                    <span className="text-blue-800/60">Total Amount</span>
                                    <div className="font-bold text-blue-950">Rs. {calculateTotal().toLocaleString()}</div>
                                </div>
                                <div>
                                    <span className="text-blue-800/60">Violations</span>
                                    <div className="font-bold text-blue-950">{formData.violations.length} offense(s)</div>
                                </div>
                                <div>
                                    <span className="text-blue-800/60">Penalty Points</span>
                                    <div className="font-bold text-blue-950">{calculatePoints()} points</div>
                                </div>
                            </div>
                        </div>

                        {vaultInfo && (
                            <div className="bg-indigo-50 border-2 border-indigo-200 rounded-2xl p-6 mb-6 text-left">
                                <div className="flex items-start space-x-3">
                                    <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                                        <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="font-bold text-indigo-900 mb-2">Evidence Vault Created</h3>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex items-center justify-between">
                                                <span className="text-indigo-800/70">Vault ID</span>
                                                <span className="font-mono font-bold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded">{vaultInfo.vault_id}</span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-indigo-800/70">Citizen Access</span>
                                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${vaultInfo.citizen_linked ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                                    {vaultInfo.citizen_linked ? 'Linked' : 'Not Registered'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="mt-3 p-3 bg-white rounded-lg border border-indigo-200">
                                            <p className="text-xs text-indigo-800/60 mb-1">Citizen Access Link</p>
                                            <div className="flex items-center space-x-2">
                                                <code className="text-xs text-indigo-900 font-mono flex-1 break-all">{typeof window !== 'undefined' ? window.location.origin : ''}{vaultInfo.citizen_access_link}</code>
                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(`${window.location.origin}${vaultInfo.citizen_access_link}`);
                                                    }}
                                                    className="p-1.5 bg-indigo-100 rounded-md hover:bg-indigo-200 transition-colors flex-shrink-0"
                                                    title="Copy link"
                                                >
                                                    <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                                                    </svg>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {warningTriggered && (
                            <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-6 mb-6">
                                <div className="flex items-start space-x-3">
                                    <svg className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                    <div>
                                        <h3 className="font-bold text-red-900 mb-2">⚠️ Incident Warning Sent</h3>
                                        <p className="text-sm text-red-800/80 mb-3">
                                            The driver has now received <strong>{incidentCount}</strong> traffic fines this month. A warning message has been automatically sent to their registered phone number.
                                        </p>
                                        <p className="text-xs text-red-800/60">
                                            The warning includes the NIC number, violation type, and date. The driver has been notified about potential consequences.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-3">
                            <button
                                onClick={() => window.print()}
                                className="flex-1 py-3 border-2 border-blue-950 text-blue-950 font-semibold rounded-xl hover:bg-blue-50 transition-colors flex items-center justify-center space-x-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                </svg>
                                <span>Print Receipt</span>
                            </button>
                            <button
                                onClick={() => {
                                    setShowSuccess(false);
                                    setWarningTriggered(false);
                                    setIncidentCount(0);
                                    setVaultInfo(null);
                                    setStep(1);
                                    setFormData({
                                        nicNumber: '',
                                        licenseNumber: '',
                                        vehicleNumber: '',
                                        vehicleType: '',
                                        driverName: '',
                                        driverPhone: '',
                                        driverAddress: '',
                                        violations: [],
                                        location: '',
                                        latitude: '',
                                        longitude: '',
                                        notes: '',
                                        evidencePhotos: [],
                                    });
                                }}
                                className="flex-1 py-3 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Add Another Fine</span>
                            </button>
                        </div>
                    </div>
                </main>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-blue-50/50">
            <Sidebar />

            <main className="lg:ml-72">
                {/* Header */}
                <header className="sticky top-0 z-30 bg-white border-b border-blue-100">
                    <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
                        <div className="flex items-center space-x-4">
                            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
                                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-blue-950">Issue New Fine</h1>
                                <p className="text-sm text-blue-800/60">Record traffic violations</p>
                            </div>
                        </div>

                        <Link href="/police/dashboard" className="flex items-center space-x-2 text-blue-950 hover:text-blue-800">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                            <span className="font-medium hidden sm:inline">Back to Dashboard</span>
                        </Link>
                    </div>
                </header>

                <div className="p-4 sm:p-6 lg:p-8">
                    {/* Progress Steps */}
                    <div className="bg-white rounded-2xl p-6 mb-6 shadow-sm">
                        <div className="flex items-center justify-between">
                            {[
                                { num: 1, label: 'Driver Info' },
                                { num: 2, label: 'Violations' },
                                { num: 3, label: 'Location' },
                                { num: 4, label: 'Review' },
                            ].map((s, index) => (
                                <div key={s.num} className="flex items-center">
                                    <div className="flex flex-col items-center">
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${step >= s.num ? 'bg-blue-950 text-white' : 'bg-blue-100 text-blue-800/40'
                                            }`}>
                                            {step > s.num ? (
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                            ) : s.num}
                                        </div>
                                        <span className={`text-xs mt-2 font-medium hidden sm:block ${step >= s.num ? 'text-blue-950' : 'text-blue-800/40'
                                            }`}>{s.label}</span>
                                    </div>
                                    {index < 3 && (
                                        <div className={`w-12 sm:w-24 lg:w-32 h-1 mx-2 rounded-full ${step > s.num ? 'bg-blue-950' : 'bg-blue-100'
                                            }`}></div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Form Content */}
                    <div className="grid lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2">
                            <div className="bg-white rounded-2xl p-6 shadow-sm">
                                {/* Step 1: Driver Information */}
                                {step === 1 && (
                                    <div className="space-y-6">
                                        <div className="flex items-center space-x-3 mb-6">
                                            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                                                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                </svg>
                                            </div>
                                            <div>
                                                <h2 className="text-xl font-bold text-blue-950">Driver Information</h2>
                                                <p className="text-sm text-blue-800/60">Scan the driving licence or enter details manually</p>
                                            </div>
                                        </div>

                                        {/* ── OCR Licence Scanner ───────────────────────────────── */}
                                        <div className="bg-gradient-to-br from-indigo-50 to-blue-50 border-2 border-dashed border-indigo-200 rounded-2xl p-5 mb-2">
                                            <div className="flex items-center gap-2 mb-3">
                                                <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0">
                                                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    </svg>
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-indigo-900">Smart Licence Scanner (OCR)</p>
                                                    <p className="text-xs text-indigo-600">Capture or upload the Sri Lanka Driving Licence to auto-fill fields</p>
                                                </div>
                                            </div>

                                            {/* Buttons row */}
                                            <div className="flex flex-wrap gap-2 mb-3">
                                                {/* Camera capture */}
                                                <button
                                                    type="button"
                                                    onClick={() => licenseInputRef.current?.click()}
                                                    disabled={isScanning}
                                                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition disabled:opacity-50"
                                                >
                                                    {isScanning ? (
                                                        <>
                                                            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                            Scanning…
                                                        </>
                                                    ) : (
                                                        <>
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                                            </svg>
                                                            Capture Licence
                                                        </>
                                                    )}
                                                </button>

                                                {/* Upload from gallery */}
                                                <label className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-indigo-200 text-indigo-700 text-sm font-semibold rounded-xl hover:bg-indigo-50 transition cursor-pointer">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                                    </svg>
                                                    Upload Image
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleLicenseScan(file);
                                                            e.target.value = '';
                                                        }}
                                                    />
                                                </label>

                                                {/* Hidden camera input (capture="environment" = rear camera on mobile) */}
                                                <input
                                                    ref={licenseInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    capture="environment"
                                                    className="hidden"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) handleLicenseScan(file);
                                                        e.target.value = '';
                                                    }}
                                                />
                                            </div>

                                            {/* Preview + results row */}
                                            {(ocrPreview || isScanning || ocrError || ocrFields.length > 0) && (
                                                <div className="flex flex-col sm:flex-row gap-4 mt-3">
                                                    {/* Licence image preview */}
                                                    {ocrPreview && (
                                                        <div className="shrink-0">
                                                            <img
                                                                src={ocrPreview}
                                                                alt="Licence preview"
                                                                className="w-full sm:w-48 h-28 object-cover rounded-xl border-2 border-indigo-200 shadow"
                                                            />
                                                        </div>
                                                    )}

                                                    {/* Results */}
                                                    <div className="flex-1">
                                                        {isScanning && (
                                                            <div className="flex items-center gap-2 text-indigo-700 text-sm font-medium">
                                                                <span className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                                                                Reading licence with OCR engine…
                                                            </div>
                                                        )}

                                                        {ocrError && (
                                                            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                                                                <svg className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                                </svg>
                                                                {ocrError}
                                                            </div>
                                                        )}

                                                        {ocrFields.length > 0 && (
                                                            <div>
                                                                <p className="text-xs font-bold text-green-700 mb-2 flex items-center gap-1">
                                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                                    </svg>
                                                                    Auto-filled {ocrFields.length} field{ocrFields.length > 1 ? 's' : ''} — please verify below
                                                                </p>
                                                                <div className="space-y-1">
                                                                    {ocrFields.map((f) => (
                                                                        <div key={f.label} className="flex items-baseline gap-2 text-xs">
                                                                            <span className="text-gray-500 font-semibold w-24 shrink-0">{f.label}:</span>
                                                                            <span className="text-indigo-900 font-mono font-bold">{f.value}</span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                                <p className="text-xs text-gray-400 mt-2">
                                                                    Phone number is not on the licence — please enter it manually below.
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                        {/* ──────────────────────────────────────────────────────── */}

                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">NIC Number *</label>
                                                <input
                                                    type="text"
                                                    value={formData.nicNumber}
                                                    onChange={(e) => setFormData({ ...formData, nicNumber: e.target.value })}
                                                    placeholder="200012345678"
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">License Number *</label>
                                                <input
                                                    type="text"
                                                    value={formData.licenseNumber}
                                                    onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                                                    placeholder="B1234567"
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">Vehicle Number *</label>
                                                <input
                                                    type="text"
                                                    value={formData.vehicleNumber}
                                                    onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value.toUpperCase() })}
                                                    placeholder="CAB-1234"
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all uppercase"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">Vehicle Type *</label>
                                                <select
                                                    value={formData.vehicleType}
                                                    onChange={(e) => setFormData({ ...formData, vehicleType: e.target.value })}
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                                >
                                                    <option value="">Select Vehicle Type</option>
                                                    {vehicleTypes.map((type) => (
                                                        <option key={type.id} value={type.id}>{type.name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-semibold text-blue-950 mb-2">Driver's Full Name *</label>
                                            <input
                                                type="text"
                                                value={formData.driverName}
                                                onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                                                placeholder="Full name as per license"
                                                className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                            />
                                        </div>

                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">Phone Number *</label>
                                                <input
                                                    type="tel"
                                                    value={formData.driverPhone}
                                                    onChange={(e) => setFormData({ ...formData, driverPhone: e.target.value })}
                                                    placeholder="07X XXX XXXX"
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">Address</label>
                                                <input
                                                    type="text"
                                                    value={formData.driverAddress}
                                                    onChange={(e) => setFormData({ ...formData, driverAddress: e.target.value })}
                                                    placeholder="City / Town"
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                                />
                                            </div>
                                        </div>

                                        {/* Quick Verify Button */}
                                        {/*<div className="bg-blue-50 rounded-xl p-4 flex items-center justify-between">
                                            <div className="flex items-center space-x-3">
                                                <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                                </svg>
                                                <span className="text-sm text-blue-950 font-medium">Verify license details from database</span>
                                            </div>
                                            <button className="px-4 py-2 bg-blue-950 text-white text-sm font-semibold rounded-lg hover:bg-blue-900 transition-colors">
                                                Auto-Fill
                                            </button>
                                        </div>*/}
                                    </div>
                                )}

                                {/* Step 2: Violations */}
                                {step === 2 && (
                                    <div className="space-y-6">
                                        <div className="flex items-center space-x-3 mb-6">
                                            <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                                                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                </svg>
                                            </div>
                                            <div>
                                                <h2 className="text-xl font-bold text-blue-950">Select Violations</h2>
                                                <p className="text-sm text-blue-800/60">Choose all applicable offenses</p>
                                            </div>
                                        </div>

                                        <div className="grid sm:grid-cols-2 gap-3">
                                            {violationTypes.map((violation) => (
                                                <label
                                                    key={violation.id}
                                                    className={`relative flex items-start p-4 rounded-xl border-2 cursor-pointer transition-all ${formData.violations.includes(violation.id)
                                                        ? 'border-blue-950 bg-blue-50'
                                                        : 'border-blue-100 hover:border-blue-300'
                                                        }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.violations.includes(violation.id)}
                                                        onChange={() => handleViolationToggle(violation.id)}
                                                        className="sr-only"
                                                    />
                                                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center mr-3 mt-0.5 transition-all ${formData.violations.includes(violation.id)
                                                        ? 'bg-blue-950 border-blue-950'
                                                        : 'border-blue-300'
                                                        }`}>
                                                        {formData.violations.includes(violation.id) && (
                                                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                            </svg>
                                                        )}
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="font-semibold text-blue-950">{violation.name}</div>
                                                        <div className="flex items-center justify-between mt-1">
                                                            <span className="text-sm text-blue-800/60">Rs. {violation.amount.toLocaleString()}</span>
                                                            <span className="text-xs px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full">{violation.points} pts</span>
                                                        </div>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>

                                        {formData.violations.length === 0 && (
                                            <div className="text-center py-8 text-blue-800/40">
                                                <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                                </svg>
                                                <p>Select at least one violation to proceed</p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Step 3: Location */}
                                {step === 3 && (
                                    <div className="space-y-6">
                                        <div className="flex items-center space-x-3 mb-6">
                                            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                            </div>
                                            <div>
                                                <h2 className="text-xl font-bold text-blue-950">Incident Location</h2>
                                                <p className="text-sm text-blue-800/60">Record where the violation occurred</p>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-semibold text-blue-950 mb-2">Location Description *</label>
                                            <input
                                                type="text"
                                                value={formData.location}
                                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                                placeholder="e.g., Near Colombo Fort Railway Station"
                                                className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                            />
                                        </div>

                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">Latitude</label>
                                                <input
                                                    type="text"
                                                    value={formData.latitude}
                                                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                                                    placeholder="6.934972"
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-blue-950 mb-2">Longitude</label>
                                                <input
                                                    type="text"
                                                    value={formData.longitude}
                                                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                                                    placeholder="79.842574"
                                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                                />
                                            </div>
                                        </div>

                                        <button
                                            onClick={getCurrentLocation}
                                            className="w-full py-3 bg-green-600 text-white font-semibold rounded-xl hover:bg-green-700 transition-colors flex items-center justify-center space-x-2"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                            <span>📍 Get My Location</span>
                                        </button>

                                        {/* Location Display Card */}
                                        {formData.latitude && formData.longitude && (
                                            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
                                                <div className="flex items-start space-x-3">
                                                    <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                                                        <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m7 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="font-semibold text-green-900">Location Captured</div>
                                                        <p className="text-sm text-green-800/80 mt-1">
                                                            📍 {formData.latitude}, {formData.longitude}
                                                        </p>
                                                        {formData.location && (
                                                            <p className="text-sm text-green-800/80 mt-1">
                                                                📌 {formData.location}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* React Leaflet Map Component */}
                                        {typeof window !== 'undefined' && (
                                           <LocationMap
                                               latitude={formData.latitude}
                                               longitude={formData.longitude}
                                               location={formData.location}
                                           />
                                        )}


                                        <div>
                                            <label className="block text-sm font-semibold text-blue-950 mb-2">Additional Notes</label>
                                            <textarea
                                                value={formData.notes}
                                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                                placeholder="Any additional observations or circumstances..."
                                                rows={3}
                                                className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all resize-none"
                                            />
                                        </div>

                                        {/* Evidence Upload */}
                                        <div>
                                            <label className="block text-sm font-semibold text-blue-950 mb-2">Evidence Photos (Optional)</label>
                                            <div className="border-2 border-dashed border-blue-200 rounded-xl p-6 text-center hover:border-blue-400 transition-colors">
                                                <svg className="w-10 h-10 text-blue-800/40 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <p className="text-blue-800/60 text-sm">Tap to capture or upload photos</p>
                                                <input type="file" accept="image/*" multiple className="hidden" />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Step 4: Review */}
                                {step === 4 && (
                                    <div className="space-y-6">
                                        <div className="flex items-center space-x-3 mb-6">
                                            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                                                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                                                </svg>
                                            </div>
                                            <div>
                                                <h2 className="text-xl font-bold text-blue-950">Review & Confirm</h2>
                                                <p className="text-sm text-blue-800/60">Verify all details before issuing</p>
                                            </div>
                                        </div>

                                        {/* Driver Details */}
                                        <div className="bg-blue-50 rounded-xl p-5">
                                            <h3 className="font-bold text-blue-950 mb-4 flex items-center">
                                                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                </svg>
                                                Driver Details
                                            </h3>
                                            <div className="grid grid-cols-2 gap-4 text-sm">
                                                <div>
                                                    <span className="text-blue-800/60">Name</span>
                                                    <div className="font-semibold text-blue-950">{formData.driverName || 'N/A'}</div>
                                                </div>
                                                <div>
                                                    <span className="text-blue-800/60">NIC</span>
                                                    <div className="font-semibold text-blue-950">{formData.nicNumber || 'N/A'}</div>
                                                </div>
                                                <div>
                                                    <span className="text-blue-800/60">License</span>
                                                    <div className="font-semibold text-blue-950">{formData.licenseNumber || 'N/A'}</div>
                                                </div>
                                                <div>
                                                    <span className="text-blue-800/60">Vehicle</span>
                                                    <div className="font-semibold text-blue-950">{formData.vehicleNumber || 'N/A'}</div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Violations */}
                                        <div className="bg-red-50 rounded-xl p-5">
                                            <h3 className="font-bold text-red-900 mb-4 flex items-center">
                                                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                </svg>
                                                Violations ({formData.violations.length})
                                            </h3>
                                            <div className="space-y-2">
                                                {formData.violations.map((vId) => {
                                                    const v = violationTypes.find(vt => vt.id === vId);
                                                    return v ? (
                                                        <div key={vId} className="flex items-center justify-between text-sm">
                                                            <span className="text-red-900">{v.name}</span>
                                                            <span className="font-semibold text-red-900">Rs. {v.amount.toLocaleString()}</span>
                                                        </div>
                                                    ) : null;
                                                })}
                                            </div>
                                        </div>

                                        {/* Location */}
                                        <div className="bg-green-50 rounded-xl p-5">
                                            <h3 className="font-bold text-green-900 mb-4 flex items-center">
                                                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                </svg>
                                                Location
                                            </h3>
                                            <div className="text-sm">
                                                <div className="font-semibold text-green-900">{formData.location || 'N/A'}</div>
                                                {formData.latitude && formData.longitude && (
                                                    <div className="text-green-800/60 mt-1">
                                                        Coordinates: {formData.latitude}, {formData.longitude}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Confirmation */}
                                        <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-5">
                                            <div className="flex items-start space-x-3">
                                                <svg className="w-6 h-6 text-yellow-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                </svg>
                                                <div>
                                                    <div className="font-bold text-yellow-900">Important Notice</div>
                                                    <p className="text-sm text-yellow-800/80 mt-1">
                                                        By issuing this fine, you confirm that all information provided is accurate and the violation was witnessed by you. This action will be recorded with your officer ID and timestamp.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Navigation Buttons */}
                                <div className="flex items-center justify-between mt-8 pt-6 border-t border-blue-100">
                                    {step > 1 ? (
                                        <button
                                            onClick={() => setStep(step - 1)}
                                            className="flex items-center space-x-2 px-6 py-3 text-blue-950 font-semibold hover:bg-blue-50 rounded-xl transition-colors"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                            </svg>
                                            <span>Previous</span>
                                        </button>
                                    ) : (
                                        <div></div>
                                    )}

                                    {step < 4 ? (
                                        <button
                                            onClick={() => setStep(step + 1)}
                                            disabled={(step === 1 && (!formData.nicNumber || !formData.vehicleNumber || !formData.driverName || !formData.driverPhone)) ||
                                                (step === 2 && formData.violations.length === 0) ||
                                                (step === 3 && !formData.location)}
                                            className="flex items-center space-x-2 px-6 py-3 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <span>Continue</span>
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                            </svg>
                                        </button>
                                    ) : (
                                        <button
                                            onClick={handleSubmit}
                                            disabled={isSubmitting}
                                            className="flex items-center space-x-2 px-8 py-3 bg-green-600 text-white font-semibold rounded-xl hover:bg-green-700 transition-colors disabled:opacity-50"
                                        >
                                            {isSubmitting ? (
                                                <>
                                                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                    </svg>
                                                    <span>Issuing Fine...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                    <span>Issue Fine</span>
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Side Panel - Summary */}
                        <div className="space-y-6">
                            {/* Fine Summary */}
                            <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
                                <h3 className="text-lg font-bold text-blue-950 mb-4">Fine Summary</h3>

                                <div className="space-y-4">
                                    <div className="flex justify-between">
                                        <span className="text-blue-800/60">Vehicle</span>
                                        <span className="font-semibold text-blue-950">{formData.vehicleNumber || '---'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-blue-800/60">Violations</span>
                                        <span className="font-semibold text-blue-950">{formData.violations.length}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-blue-800/60">Penalty Points</span>
                                        <span className="font-semibold text-orange-600">{calculatePoints()} pts</span>
                                    </div>

                                    <div className="border-t border-blue-100 pt-4">
                                        <div className="flex justify-between items-center">
                                            <span className="text-blue-800/60">Total Amount</span>
                                            <span className="text-2xl font-black text-blue-950">
                                                Rs. {calculateTotal().toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {formData.violations.length > 0 && (
                                    <div className="mt-6 pt-4 border-t border-blue-100">
                                        <h4 className="text-sm font-semibold text-blue-950 mb-3">Selected Violations</h4>
                                        <div className="space-y-2">
                                            {formData.violations.map((vId) => {
                                                const v = violationTypes.find(vt => vt.id === vId);
                                                return v ? (
                                                    <div key={vId} className="flex items-center justify-between text-sm">
                                                        <span className="text-blue-800/80">{v.name}</span>
                                                        <button
                                                            onClick={() => handleViolationToggle(vId)}
                                                            className="text-red-500 hover:text-red-700"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                ) : null;
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Help Card */}
                            <div className="bg-gradient-to-br from-blue-100 to-white rounded-2xl p-6">
                                <div className="flex items-center space-x-3 mb-3">
                                    <div className="w-10 h-10 bg-blue-950 rounded-xl flex items-center justify-center">
                                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                    </div>
                                    <span className="font-bold text-blue-950">Need Help?</span>
                                </div>
                                <p className="text-sm text-blue-800/70 mb-4">
                                    Contact the control room for assistance with complex cases.
                                </p>
                                <a href="tel:119" className="text-blue-950 font-semibold text-sm hover:underline flex items-center">
                                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                    Call Control Room
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}