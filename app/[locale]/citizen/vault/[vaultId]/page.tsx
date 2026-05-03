'use client';

import { useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useDropzone } from 'react-dropzone';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type Step = 'nic' | 'otp' | 'vault' | 'accept-confirm' | 'challenge' | 'complete';

interface ChallengeForm {
    reason: string;
    explanation: string;
    files: File[];
    witnessName: string;
    witnessPhone: string;
    witnessRelationship: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-LK', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

const CHALLENGE_REASONS = [
    { value: 'wrong_vehicle', label: 'Wrong Vehicle Identified' },
    { value: 'not_driver', label: 'I Was Not the Driver' },
    { value: 'inaccurate_details', label: 'Inaccurate Violation Details' },
    { value: 'excessive_fine', label: 'Excessive Fine Amount' },
    { value: 'no_violation', label: 'No Violation Occurred' },
    { value: 'other', label: 'Other' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function CitizenVaultPage() {
    const params = useParams();
    const router = useRouter();
    const vaultId = params.vaultId as string;

    // Step tracking
    const [step, setStep] = useState<Step>('nic');

    // NIC + OTP state
    const [nic, setNic] = useState('');
    const [otp, setOtp] = useState('');
    const [phoneHint, setPhoneHint] = useState('');
    const [driverName, setDriverName] = useState('');
    const [resendCooldown, setResendCooldown] = useState(0);

    // Auth + vault data
    const [token, setToken] = useState('');
    const [vaultData, setVaultData] = useState<any>(null);
    const [fineData, setFineData] = useState<any>(null);
    const [officerData, setOfficerData] = useState<any>(null);
    const [evidenceFiles, setEvidenceFiles] = useState<any[]>([]);

    // Challenge form
    const [challengeForm, setChallengeForm] = useState<ChallengeForm>({
        reason: '',
        explanation: '',
        files: [],
        witnessName: '',
        witnessPhone: '',
        witnessRelationship: '',
    });

    // UI state
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [decisionType, setDecisionType] = useState<'accept' | 'dispute' | null>(null);

    // Custody log state
    const [custodyLogs, setCustodyLogs] = useState<Record<string, any[]>>({});
    const [custodyExpanded, setCustodyExpanded] = useState<Record<string, boolean>>({});
    const [custodyLoading, setCustodyLoading] = useState<Record<string, boolean>>({});

    // ── Dropzone for challenge evidence ──
    const onDrop = useCallback((acceptedFiles: File[]) => {
        setChallengeForm(prev => ({
            ...prev,
            files: [...prev.files, ...acceptedFiles],
        }));
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'],
            'video/*': ['.mp4', '.avi', '.mov', '.webm'],
            'application/pdf': ['.pdf'],
            'application/msword': ['.doc'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
        },
        maxSize: 50 * 1024 * 1024,
        multiple: true,
    });

    // ───────────────────── CUSTODY HELPERS ─────────────────────

    const ACTION_LABELS: Record<string, { label: string; color: string; dot: string }> = {
        collected:        { label: 'Collected',        color: 'bg-blue-100 text-blue-800',    dot: 'bg-blue-500' },
        transferred:      { label: 'Transferred',      color: 'bg-purple-100 text-purple-800', dot: 'bg-purple-500' },
        examined:         { label: 'Examined',         color: 'bg-yellow-100 text-yellow-800', dot: 'bg-yellow-500' },
        sealed:           { label: 'Sealed',           color: 'bg-gray-100 text-gray-700',    dot: 'bg-gray-500' },
        submitted_court:  { label: 'Submitted to Court', color: 'bg-orange-100 text-orange-800', dot: 'bg-orange-500' },
        returned:         { label: 'Returned',         color: 'bg-green-100 text-green-800',  dot: 'bg-green-500' },
        destroyed:        { label: 'Destroyed',        color: 'bg-red-100 text-red-800',      dot: 'bg-red-500' },
    };

    const toggleCustody = async (evidenceId: string) => {
        const next = !custodyExpanded[evidenceId];
        setCustodyExpanded(prev => ({ ...prev, [evidenceId]: next }));
        if (next && !custodyLogs[evidenceId]) {
            setCustodyLoading(prev => ({ ...prev, [evidenceId]: true }));
            try {
                const res = await fetch(`/api/vaults/${vaultId}/evidence/${evidenceId}/custody`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await res.json();
                setCustodyLogs(prev => ({ ...prev, [evidenceId]: data.data || [] }));
            } catch {
                setCustodyLogs(prev => ({ ...prev, [evidenceId]: [] }));
            } finally {
                setCustodyLoading(prev => ({ ...prev, [evidenceId]: false }));
            }
        }
    };

    // ───────────────────── HANDLERS ─────────────────────

    const handleSendOTP = async () => {
        if (!nic.trim()) {
            setError('Please enter your NIC number');
            return;
        }
        setError('');
        setLoading(true);

        try {
            const res = await fetch('/api/auth/otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'generate', nic: nic.trim(), vaultId }),
            });
            const data = await res.json();

            if (!data.success) {
                setError(data.message);
                setLoading(false);
                return;
            }

            setPhoneHint(data.phone_hint);
            setDriverName(data.driver_name);
            setStep('otp');

            // Start resend cooldown (60s)
            setResendCooldown(60);
            const interval = setInterval(() => {
                setResendCooldown(prev => {
                    if (prev <= 1) {
                        clearInterval(interval);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        } catch {
            setError('Failed to send OTP. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOTP = async () => {
        if (!otp.trim() || otp.trim().length !== 6) {
            setError('Please enter the 6-digit OTP');
            return;
        }
        setError('');
        setLoading(true);

        try {
            const res = await fetch('/api/auth/otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'verify', nic: nic.trim(), vaultId, otp: otp.trim() }),
            });
            const data = await res.json();

            if (!data.success) {
                setError(data.message);
                setLoading(false);
                return;
            }

            // Store token + user profile in localStorage for persistence
            localStorage.setItem('citizen_token', data.token);
            localStorage.setItem('citizen_nic', nic.trim().toUpperCase());
            localStorage.setItem('current_vault_id', vaultId);

            // Store citizen user object so citizen dashboard auth check passes
            const citizenUser = {
              role: 'user',
              nic: nic.trim().toUpperCase(),
              name: data.vault?.fine_id?.driver_name || 'Citizen',
            };
            localStorage.setItem('user', JSON.stringify(citizenUser));
            localStorage.setItem('citizen_user', JSON.stringify(citizenUser));

            setToken(data.token);
            setVaultData(data.vault);
            setFineData(data.vault?.fine_id || null);
            setOfficerData(data.vault?.officer_id || null);
            setEvidenceFiles(data.evidence_files || []);
            setStep('vault');
        } catch {
            setError('Verification failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleAccept = async () => {
        setLoading(true);
        setError('');

        try {
            const res = await fetch(`/api/vaults/${vaultId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ citizen_decision: 'accept' }),
            });
            const data = await res.json();

            if (!data.success) {
                setError(data.message);
                setLoading(false);
                return;
            }

            setDecisionType('accept');
            setStep('complete');
        } catch {
            setError('Failed to submit decision. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleChallengeSubmit = async () => {
        if (!challengeForm.reason) {
            setError('Please select a reason for your challenge');
            return;
        }
        if (!challengeForm.explanation.trim()) {
            setError('Please provide an explanation');
            return;
        }

        setLoading(true);
        setError('');

        try {
            // 1) Submit dispute decision via PATCH
            const res = await fetch(`/api/vaults/${vaultId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ citizen_decision: 'dispute' }),
            });
            const data = await res.json();

            if (!data.success) {
                setError(data.message);
                setLoading(false);
                return;
            }

            // 2) Upload evidence files if any
            for (const file of challengeForm.files) {
                const formData = new FormData();
                formData.append('file', file);
                formData.append(
                    'description',
                    `Citizen challenge evidence — Reason: ${challengeForm.reason}. ${challengeForm.explanation}`
                );

                await fetch(`/api/vaults/${vaultId}/evidence`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                    body: formData,
                });
            }

            setDecisionType('dispute');
            setStep('complete');
        } catch {
            setError('Failed to submit challenge. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const removeFile = (index: number) => {
        setChallengeForm(prev => ({
            ...prev,
            files: prev.files.filter((_, i) => i !== index),
        }));
    };

    // ───────────────────── STEP INDICATORS ─────────────────────
    const steps = [
        { label: 'Verify Identity', key: 'nic' },
        { label: 'Enter OTP', key: 'otp' },
        { label: 'View & Decide', key: 'vault' },
    ];

    const currentStepIndex =
        step === 'nic' ? 0
            : step === 'otp' ? 1
                : 2;

    // ───────────────────── RENDER ─────────────────────
    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50/30">
            {/* Header */}
            <header className="bg-blue-950 shadow-lg">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
                        <div>
                            <span className="text-white font-bold text-lg">ATPMS</span>
                            <span className="hidden sm:inline text-white/60 text-sm ml-2">Evidence Vault Access</span>
                        </div>
                    </div>
                    <div className="flex items-center space-x-2">
                        <svg className="w-5 h-5 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        <span className="text-white/80 text-sm font-mono">{vaultId}</span>
                    </div>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
                {/* Step Indicator */}
                {step !== 'complete' && (
                    <div className="flex items-center justify-center mb-8">
                        {steps.map((s, i) => (
                            <div key={s.key} className="flex items-center">
                                <div className="flex flex-col items-center">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${i <= currentStepIndex
                                        ? 'bg-blue-950 text-white'
                                        : 'bg-blue-200/60 text-blue-800/40'
                                        }`}>
                                        {i < currentStepIndex ? (
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        ) : (
                                            i + 1
                                        )}
                                    </div>
                                    <span className={`text-xs mt-1 hidden sm:block ${i <= currentStepIndex ? 'text-blue-950 font-semibold' : 'text-blue-800/40'
                                        }`}>{s.label}</span>
                                </div>
                                {i < steps.length - 1 && (
                                    <div className={`w-12 sm:w-20 h-0.5 mx-2 ${i < currentStepIndex ? 'bg-blue-950' : 'bg-blue-200/60'
                                        }`} />
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {/* Error Banner */}
                {error && (
                    <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6 flex items-start space-x-3">
                        <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-red-800 text-sm">{error}</p>
                        <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-600">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                )}

                {/* ═══════════════ STEP 1: NIC INPUT ═══════════════ */}
                {step === 'nic' && (
                    <div className="max-w-md mx-auto">
                        <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
                            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                <svg className="w-8 h-8 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-bold text-blue-950 mb-2">Verify Your Identity</h2>
                            <p className="text-blue-800/60 mb-8">
                                Enter your NIC number to access the evidence vault and view your fine details.
                            </p>

                            <div className="text-left mb-6">
                                <label className="block text-sm font-semibold text-blue-950 mb-2">
                                    NIC Number
                                </label>
                                <input
                                    type="text"
                                    value={nic}
                                    onChange={e => setNic(e.target.value)}
                                    placeholder="e.g., 200012345678 or 912345678V"
                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                    onKeyDown={e => e.key === 'Enter' && handleSendOTP()}
                                />
                            </div>

                            <button
                                onClick={handleSendOTP}
                                disabled={loading}
                                className="w-full py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                            >
                                {loading ? (
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <span>Send OTP</span>
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                        </svg>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {/* ═══════════════ STEP 2: OTP VERIFICATION ═══════════════ */}
                {step === 'otp' && (
                    <div className="max-w-md mx-auto">
                        <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
                            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                <svg className="w-8 h-8 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-bold text-blue-950 mb-2">Enter Verification Code</h2>
                            <p className="text-blue-800/60 mb-2">
                                A 6-digit code has been sent to <strong className="text-blue-950">{phoneHint}</strong>
                            </p>
                            {driverName && (
                                <p className="text-sm text-blue-800/50 mb-6">
                                    Registered name: {driverName}
                                </p>
                            )}

                            <div className="mb-6">
                                <input
                                    type="text"
                                    value={otp}
                                    onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    placeholder="000000"
                                    maxLength={6}
                                    className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-center text-2xl font-mono font-bold text-blue-950 tracking-[0.5em] placeholder-blue-800/30 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                    onKeyDown={e => e.key === 'Enter' && handleVerifyOTP()}
                                />
                            </div>

                            <button
                                onClick={handleVerifyOTP}
                                disabled={loading || otp.length !== 6}
                                className="w-full py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 mb-4"
                            >
                                {loading ? (
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                ) : (
                                    <span>Verify Code</span>
                                )}
                            </button>

                            <div className="flex items-center justify-between text-sm">
                                <button
                                    onClick={() => { setStep('nic'); setOtp(''); setError(''); }}
                                    className="text-blue-800/60 hover:text-blue-950 transition-colors"
                                >
                                    Change NIC
                                </button>
                                <button
                                    onClick={handleSendOTP}
                                    disabled={resendCooldown > 0 || loading}
                                    className="text-blue-600 hover:text-blue-950 transition-colors disabled:text-blue-800/30 disabled:cursor-not-allowed"
                                >
                                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ═══════════════ STEP 3: VAULT DETAILS ═══════════════ */}
                {step === 'vault' && vaultData && (
                    <div className="space-y-6">
                        {/* Already Decided Banner */}
                        {vaultData.citizen_decision && vaultData.citizen_decision !== 'pending' && (
                            <div className={`rounded-2xl p-6 border-2 ${vaultData.citizen_decision === 'accept'
                                ? 'bg-green-50 border-green-200'
                                : 'bg-orange-50 border-orange-200'
                                }`}>
                                <div className="flex items-center space-x-3">
                                    <svg className={`w-6 h-6 ${vaultData.citizen_decision === 'accept' ? 'text-green-600' : 'text-orange-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <div>
                                        <h3 className={`font-bold ${vaultData.citizen_decision === 'accept' ? 'text-green-900' : 'text-orange-900'}`}>
                                            Decision Already Submitted
                                        </h3>
                                        <p className={`text-sm ${vaultData.citizen_decision === 'accept' ? 'text-green-700' : 'text-orange-700'}`}>
                                            You have <strong>{vaultData.citizen_decision === 'accept' ? 'accepted' : 'disputed'}</strong> this fine.
                                            {vaultData.citizen_decision === 'dispute' && ' Your case has been escalated to court.'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Fine Details Card */}
                        <div className="bg-white rounded-2xl shadow-sm p-6">
                            <h2 className="text-lg font-bold text-blue-950 mb-4 flex items-center space-x-2">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                </svg>
                                <span>Fine Details</span>
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="bg-blue-50 rounded-xl p-4">
                                    <span className="text-xs text-blue-800/60 uppercase tracking-wider">Violation</span>
                                    <p className="font-bold text-blue-950 mt-1">{fineData?.violation_name || 'N/A'}</p>
                                </div>
                                <div className="bg-red-50 rounded-xl p-4">
                                    <span className="text-xs text-red-800/60 uppercase tracking-wider">Fine Amount</span>
                                    <p className="font-bold text-red-900 text-xl mt-1">
                                        LKR {fineData?.fine_amount?.toLocaleString() || '0'}
                                    </p>
                                </div>
                                <div className="bg-blue-50 rounded-xl p-4">
                                    <span className="text-xs text-blue-800/60 uppercase tracking-wider">Vehicle Number</span>
                                    <p className="font-bold text-blue-950 mt-1">{fineData?.vehicle_number || 'N/A'}</p>
                                </div>
                                <div className="bg-blue-50 rounded-xl p-4">
                                    <span className="text-xs text-blue-800/60 uppercase tracking-wider">Date Issued</span>
                                    <p className="font-bold text-blue-950 mt-1">
                                        {fineData?.recorded_at ? formatDate(fineData.recorded_at) : 'N/A'}
                                    </p>
                                </div>
                                <div className="bg-blue-50 rounded-xl p-4">
                                    <span className="text-xs text-blue-800/60 uppercase tracking-wider">Driver Name</span>
                                    <p className="font-bold text-blue-950 mt-1">{fineData?.driver_name || 'N/A'}</p>
                                </div>
                                <div className="bg-blue-50 rounded-xl p-4">
                                    <span className="text-xs text-blue-800/60 uppercase tracking-wider">NIC</span>
                                    <p className="font-bold text-blue-950 mt-1">{fineData?.nic || 'N/A'}</p>
                                </div>
                                {fineData?.location_address && (
                                    <div className="bg-blue-50 rounded-xl p-4 sm:col-span-2">
                                        <span className="text-xs text-blue-800/60 uppercase tracking-wider">Location</span>
                                        <p className="font-bold text-blue-950 mt-1">{fineData.location_address}</p>
                                    </div>
                                )}
                                {fineData?.description && (
                                    <div className="bg-blue-50 rounded-xl p-4 sm:col-span-2">
                                        <span className="text-xs text-blue-800/60 uppercase tracking-wider">Description</span>
                                        <p className="text-blue-950 mt-1">{fineData.description}</p>
                                    </div>
                                )}
                            </div>

                            {/* Officer Info */}
                            {officerData && (
                                <div className="mt-4 pt-4 border-t border-blue-100">
                                    <span className="text-xs text-blue-800/60 uppercase tracking-wider">Issuing Officer</span>
                                    <p className="text-blue-950 font-semibold mt-1">
                                        {officerData.name}
                                        {officerData.officerId && <span className="text-blue-800/60 font-normal ml-2">({officerData.officerId})</span>}
                                    </p>
                                    {officerData.department && (
                                        <p className="text-sm text-blue-800/60">{officerData.department}</p>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Evidence Files */}
                        <div className="bg-white rounded-2xl shadow-sm p-6">
                            <h2 className="text-lg font-bold text-blue-950 mb-4 flex items-center space-x-2">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                                </svg>
                                <span>Police Evidence</span>
                                <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full ml-2">
                                    {evidenceFiles.length} file{evidenceFiles.length !== 1 ? 's' : ''}
                                </span>
                            </h2>

                            {evidenceFiles.length === 0 ? (
                                <div className="text-center py-8 text-blue-800/40">
                                    <svg className="w-12 h-12 mx-auto mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    <p>No evidence files uploaded yet</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {evidenceFiles.map((file: any) => (
                                        <div key={file._id} className="border-2 border-blue-100 rounded-xl overflow-hidden">
                                            {file.file_type === 'image' ? (
                                                <div className="aspect-video bg-blue-50 relative">
                                                    <img
                                                        src={file.file_url}
                                                        alt={file.original_name}
                                                        className="w-full h-full object-cover"
                                                        onError={(e) => {
                                                            const t = e.target as HTMLImageElement;
                                                            t.onerror = null;
                                                            t.src = '/placeholder.png';
                                                            t.className = 'w-full h-full object-contain p-6 opacity-40';
                                                        }}
                                                    />
                                                </div>
                                            ) : file.file_type === 'video' ? (
                                                <div className="aspect-video bg-gray-900 relative flex items-center justify-center">
                                                    <video
                                                        src={file.file_url}
                                                        controls
                                                        className="w-full h-full object-contain"
                                                        onError={(e) => {
                                                            const t = e.target as HTMLVideoElement;
                                                            t.style.display = 'none';
                                                            const parent = t.parentElement;
                                                            if (parent && !parent.querySelector('.video-error')) {
                                                                const msg = document.createElement('p');
                                                                msg.className = 'video-error text-gray-400 text-sm text-center px-4';
                                                                msg.textContent = 'Video file not available';
                                                                parent.appendChild(msg);
                                                            }
                                                        }}
                                                    />
                                                </div>
                                            ) : (
                                                <div className="aspect-video bg-blue-50 flex items-center justify-center">
                                                    <div className="text-center">
                                                        <svg className="w-10 h-10 text-blue-800/40 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                        </svg>
                                                        <p className="text-sm text-blue-800/60">{file.file_type}</p>
                                                    </div>
                                                </div>
                                            )}
                                            <div className="p-3">
                                                <p className="text-sm font-semibold text-blue-950 truncate">{file.original_name}</p>
                                                <div className="flex items-center justify-between mt-1">
                                                    <span className="text-xs text-blue-800/50">{formatFileSize(file.file_size)}</span>
                                                    <span className="text-xs text-blue-800/50">
                                                        {file.uploaded_at ? formatDate(file.uploaded_at) : ''}
                                                    </span>
                                                </div>
                                                {file.description && (
                                                    <p className="text-xs text-blue-800/60 mt-2">{file.description}</p>
                                                )}
                                                {file.uploaded_by && (
                                                    <p className="text-xs text-blue-800/40 mt-1">
                                                        Uploaded by: {file.uploaded_by.name} ({file.uploaded_by.role})
                                                    </p>
                                                )}
                                                {/* Chain of Custody toggle */}
                                                <button
                                                    onClick={() => toggleCustody(file._id)}
                                                    className="mt-3 w-full flex items-center justify-between px-3 py-2 bg-indigo-50 hover:bg-indigo-100 rounded-lg text-xs font-semibold text-indigo-700 transition-colors"
                                                >
                                                    <span className="flex items-center gap-1.5">
                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                                        </svg>
                                                        Chain of Custody
                                                        {custodyLogs[file._id] && custodyLogs[file._id].length > 0 && (
                                                            <span className="bg-indigo-200 text-indigo-800 rounded-full px-1.5 py-0.5 text-[10px]">
                                                                {custodyLogs[file._id].length}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <svg className={`w-3.5 h-3.5 transition-transform ${custodyExpanded[file._id] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                    </svg>
                                                </button>

                                                {/* Custody timeline */}
                                                {custodyExpanded[file._id] && (
                                                    <div className="mt-2 border border-indigo-100 rounded-lg bg-indigo-50/50 p-3">
                                                        {custodyLoading[file._id] ? (
                                                            <p className="text-xs text-indigo-500 text-center py-2">Loading timeline...</p>
                                                        ) : !custodyLogs[file._id] || custodyLogs[file._id].length === 0 ? (
                                                            <p className="text-xs text-indigo-400 text-center py-2">No custody events recorded yet.</p>
                                                        ) : (
                                                            <div className="relative pl-4 border-l-2 border-indigo-200 space-y-3">
                                                                {custodyLogs[file._id].map((log: any) => {
                                                                    const al = ACTION_LABELS[log.action] ?? { label: log.action, color: 'bg-gray-100 text-gray-700', dot: 'bg-gray-400' };
                                                                    return (
                                                                        <div key={log._id} className="relative">
                                                                            <span className={`absolute -left-[1.35rem] top-1 w-2.5 h-2.5 rounded-full border-2 border-white ${al.dot}`} />
                                                                            <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${al.color}`}>{al.label}</span>
                                                                                <span className="text-[10px] text-indigo-600 font-medium">{log.custodian_name}</span>
                                                                                <span className="text-[10px] text-indigo-400 capitalize">({log.custodian_role})</span>
                                                                            </div>
                                                                            {(log.received_from || log.transferred_to) && (
                                                                                <p className="text-[10px] text-indigo-500">
                                                                                    {log.received_from && <>From: {log.received_from} </>}
                                                                                    {log.transferred_to && <>→ To: {log.transferred_to}</>}
                                                                                </p>
                                                                            )}
                                                                            {log.location && <p className="text-[10px] text-indigo-400">Location: {log.location}</p>}
                                                                            {log.notes && <p className="text-[10px] text-indigo-600/70 italic">{log.notes}</p>}
                                                                            <p className="text-[10px] text-indigo-300 mt-0.5">{new Date(log.performed_at).toLocaleString('en-LK')}</p>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Vault Status */}
                        <div className="bg-white rounded-2xl shadow-sm p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <span className="text-xs text-blue-800/60 uppercase tracking-wider">Vault Status</span>
                                    <p className="font-bold text-blue-950 mt-1 capitalize">{vaultData.status?.replace(/_/g, ' ')}</p>
                                </div>
                                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${vaultData.status === 'open' ? 'bg-green-100 text-green-700'
                                    : vaultData.status === 'under_review' ? 'bg-yellow-100 text-yellow-700'
                                        : vaultData.status === 'escalated_to_court' ? 'bg-orange-100 text-orange-700'
                                            : vaultData.status === 'closed' ? 'bg-gray-100 text-gray-700'
                                                : 'bg-blue-100 text-blue-700'
                                    }`}>
                                    {vaultData.status?.replace(/_/g, ' ')}
                                </span>
                            </div>
                        </div>

                        {/* Court Date Prompt — shown when case is escalated to court */}
                        {vaultData.status === 'escalated_to_court' && (
                            <div className="bg-white rounded-2xl shadow-sm border-2 border-orange-200 overflow-hidden">
                                <div className="flex items-center gap-3 px-6 py-4 bg-orange-600">
                                    <svg className="w-5 h-5 text-white flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    <div>
                                        <p className="text-white font-bold text-sm">Court Hearing Required</p>
                                        <p className="text-orange-100/80 text-xs">Your case has been escalated to court — pick your preferred hearing date</p>
                                    </div>
                                </div>
                                <div className="px-6 py-5">
                                    <p className="text-sm text-gray-600 mb-4">
                                        Your challenge has been recorded. You must now select an available court date and time slot for your hearing.
                                    </p>
                                    <button
                                        onClick={() => router.push('/citizen/dashboard?tab=court')}
                                        className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl transition-all flex items-center justify-center space-x-2"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        <span>Pick Court Hearing Date →</span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Decision Buttons (only if pending) */}
                        {(!vaultData.citizen_decision || vaultData.citizen_decision === 'pending') && (
                            <div className="bg-white rounded-2xl shadow-sm p-6">
                                <h2 className="text-lg font-bold text-blue-950 mb-2">Your Decision</h2>
                                <p className="text-blue-800/60 text-sm mb-6">
                                    Review the evidence above and choose how you would like to proceed.
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <button
                                        onClick={() => setStep('accept-confirm')}
                                        className="p-6 border-2 border-green-200 rounded-2xl hover:bg-green-50 hover:border-green-400 transition-all text-left group"
                                    >
                                        <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-4 group-hover:bg-green-200 transition-colors">
                                            <svg className="w-6 h-6 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                        <h3 className="font-bold text-green-900 text-lg mb-1">Accept Fine</h3>
                                        <p className="text-sm text-green-700/70">
                                            I acknowledge the violation and agree to pay the fine amount.
                                        </p>
                                    </button>

                                    <button
                                        onClick={() => setStep('challenge')}
                                        className="p-6 border-2 border-orange-200 rounded-2xl hover:bg-orange-50 hover:border-orange-400 transition-all text-left group"
                                    >
                                        <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mb-4 group-hover:bg-orange-200 transition-colors">
                                            <svg className="w-6 h-6 text-orange-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                                            </svg>
                                        </div>
                                        <h3 className="font-bold text-orange-900 text-lg mb-1">Challenge Fine</h3>
                                        <p className="text-sm text-orange-700/70">
                                            I dispute this violation and want to submit a challenge with evidence.
                                        </p>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ═══════════════ ACCEPT CONFIRMATION MODAL ═══════════════ */}
                {step === 'accept-confirm' && (
                    <div className="max-w-md mx-auto">
                        <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
                            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                <svg className="w-8 h-8 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-bold text-blue-950 mb-2">Confirm Acceptance</h2>
                            <p className="text-blue-800/60 mb-6">
                                By accepting, you acknowledge the traffic violation and agree to pay the fine of{' '}
                                <strong className="text-red-900">
                                    LKR {fineData?.fine_amount?.toLocaleString() || '0'}
                                </strong>.
                            </p>
                            <p className="text-sm text-blue-800/40 mb-8">
                                This action cannot be undone. After acceptance, you will be redirected to the payment page.
                            </p>

                            <div className="flex space-x-3">
                                <button
                                    onClick={() => setStep('vault')}
                                    disabled={loading}
                                    className="flex-1 py-3 border-2 border-blue-200 text-blue-950 font-bold rounded-xl hover:bg-blue-50 transition-all disabled:opacity-50"
                                >
                                    Go Back
                                </button>
                                <button
                                    onClick={handleAccept}
                                    disabled={loading}
                                    className="flex-1 py-3 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-all disabled:opacity-50 flex items-center justify-center"
                                >
                                    {loading ? (
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                        'Yes, Accept Fine'
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ═══════════════ CHALLENGE FORM ═══════════════ */}
                {step === 'challenge' && (
                    <div className="max-w-2xl mx-auto space-y-6">
                        <div className="bg-white rounded-2xl shadow-sm p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-lg font-bold text-blue-950 flex items-center space-x-2">
                                    <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                                    </svg>
                                    <span>Challenge Fine</span>
                                </h2>
                                <button
                                    onClick={() => setStep('vault')}
                                    className="text-sm text-blue-800/60 hover:text-blue-950 transition-colors"
                                >
                                    Back to Details
                                </button>
                            </div>

                            {/* Reason Category */}
                            <div className="mb-6">
                                <label className="block text-sm font-semibold text-blue-950 mb-2">
                                    Reason for Challenge <span className="text-red-500">*</span>
                                </label>
                                <select
                                    value={challengeForm.reason}
                                    onChange={e => setChallengeForm(prev => ({ ...prev, reason: e.target.value }))}
                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none transition-all appearance-none cursor-pointer"
                                >
                                    <option value="">Select a reason...</option>
                                    {CHALLENGE_REASONS.map(r => (
                                        <option key={r.value} value={r.value}>{r.label}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Explanation */}
                            <div className="mb-6">
                                <label className="block text-sm font-semibold text-blue-950 mb-2">
                                    Detailed Explanation <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={challengeForm.explanation}
                                    onChange={e => setChallengeForm(prev => ({ ...prev, explanation: e.target.value }))}
                                    placeholder="Provide a detailed explanation of why you are challenging this fine..."
                                    rows={5}
                                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all resize-none"
                                />
                            </div>

                            {/* Evidence Upload (Dropzone) */}
                            <div className="mb-6">
                                <label className="block text-sm font-semibold text-blue-950 mb-2">
                                    Supporting Evidence
                                </label>
                                <div
                                    {...getRootProps()}
                                    className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${isDragActive
                                        ? 'border-blue-950 bg-blue-100'
                                        : 'border-blue-200 bg-blue-50/50 hover:border-blue-400 hover:bg-blue-50'
                                        }`}
                                >
                                    <input {...getInputProps()} />
                                    <svg className="w-10 h-10 text-blue-800/40 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                    </svg>
                                    {isDragActive ? (
                                        <p className="text-blue-950 font-semibold">Drop files here...</p>
                                    ) : (
                                        <>
                                            <p className="text-blue-800/60 mb-1">
                                                <span className="text-blue-950 font-semibold">Click to upload</span> or drag and drop
                                            </p>
                                            <p className="text-xs text-blue-800/40">
                                                Images, videos, PDFs, documents (max 50MB each)
                                            </p>
                                        </>
                                    )}
                                </div>

                                {/* Uploaded Files List */}
                                {challengeForm.files.length > 0 && (
                                    <div className="mt-4 space-y-2">
                                        {challengeForm.files.map((file, i) => (
                                            <div key={i} className="flex items-center justify-between bg-blue-50 rounded-xl px-4 py-3">
                                                <div className="flex items-center space-x-3 min-w-0">
                                                    <svg className="w-5 h-5 text-blue-800/40 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                    </svg>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold text-blue-950 truncate">{file.name}</p>
                                                        <p className="text-xs text-blue-800/50">{formatFileSize(file.size)}</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => removeFile(i)}
                                                    className="text-red-400 hover:text-red-600 p-1 flex-shrink-0"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                    </svg>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Witness Details */}
                        <div className="bg-white rounded-2xl shadow-sm p-6">
                            <h3 className="text-md font-bold text-blue-950 mb-4 flex items-center space-x-2">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>Witness Details</span>
                                <span className="text-xs text-blue-800/40 font-normal">(Optional)</span>
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-blue-950 mb-1">Witness Name</label>
                                    <input
                                        type="text"
                                        value={challengeForm.witnessName}
                                        onChange={e => setChallengeForm(prev => ({ ...prev, witnessName: e.target.value }))}
                                        placeholder="Full name"
                                        className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-blue-950 mb-1">Phone Number</label>
                                    <input
                                        type="tel"
                                        value={challengeForm.witnessPhone}
                                        onChange={e => setChallengeForm(prev => ({ ...prev, witnessPhone: e.target.value }))}
                                        placeholder="07X XXXX XXX"
                                        className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-sm font-semibold text-blue-950 mb-1">Relationship</label>
                                    <input
                                        type="text"
                                        value={challengeForm.witnessRelationship}
                                        onChange={e => setChallengeForm(prev => ({ ...prev, witnessRelationship: e.target.value }))}
                                        placeholder="e.g., Passenger, Bystander, Family member"
                                        className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none transition-all"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Submit Challenge */}
                        <div className="flex space-x-3">
                            <button
                                onClick={() => setStep('vault')}
                                disabled={loading}
                                className="flex-1 py-3 border-2 border-blue-200 text-blue-950 font-bold rounded-xl hover:bg-blue-50 transition-all disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleChallengeSubmit}
                                disabled={loading}
                                className="flex-1 py-3 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
                            >
                                {loading ? (
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <span>Submit Challenge</span>
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                        </svg>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {/* ═══════════════ COMPLETION SCREEN ═══════════════ */}
                {step === 'complete' && (
                    <div className="max-w-md mx-auto">
                        <div className="bg-white rounded-3xl shadow-sm p-8 sm:p-10 text-center">
                            <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${decisionType === 'accept' ? 'bg-green-100' : 'bg-orange-100'
                                }`}>
                                {decisionType === 'accept' ? (
                                    <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                ) : (
                                    <svg className="w-10 h-10 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                                    </svg>
                                )}
                            </div>

                            <h2 className="text-2xl font-bold text-blue-950 mb-2">
                                {decisionType === 'accept' ? 'Fine Accepted' : 'Challenge Submitted'}
                            </h2>
                            <p className="text-blue-800/60 mb-8">
                                {decisionType === 'accept'
                                    ? 'Your acceptance has been recorded. You can now proceed to make the payment.'
                                    : 'Your challenge has been submitted and the case has been escalated to court. Please now pick your preferred court hearing date.'}
                            </p>

                            {decisionType === 'accept' && (
                                <div className="bg-green-50 border-2 border-green-200 rounded-2xl p-6 mb-6 text-left">
                                    <div className="flex items-center space-x-3 mb-3">
                                        <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                        </svg>
                                        <span className="font-bold text-green-900">Payment Required</span>
                                    </div>
                                    <p className="text-sm text-green-700 mb-3">
                                        Amount: <strong>LKR {fineData?.fine_amount?.toLocaleString() || '0'}</strong>
                                    </p>
                                    <p className="text-xs text-green-700/60">
                                        Please complete the payment within 14 days to avoid additional penalties.
                                    </p>
                                </div>
                            )}

                            {decisionType === 'dispute' && (
                                <div className="bg-orange-50 border-2 border-orange-200 rounded-2xl p-6 mb-6 text-left">
                                    <div className="flex items-center space-x-3 mb-3">
                                        <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        <span className="font-bold text-orange-900">Next Steps</span>
                                    </div>
                                    <ul className="text-sm text-orange-800 space-y-2">
                                        <li className="flex items-start space-x-2">
                                            <span className="w-5 h-5 bg-orange-200 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-orange-800 mt-0.5">1</span>
                                            <span>Your challenge evidence has been recorded and the case escalated to court</span>
                                        </li>
                                        <li className="flex items-start space-x-2">
                                            <span className="w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-white mt-0.5">2</span>
                                            <span className="font-semibold text-orange-900">Pick your preferred court hearing date using the button below</span>
                                        </li>
                                        <li className="flex items-start space-x-2">
                                            <span className="w-5 h-5 bg-orange-200 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-orange-800 mt-0.5">3</span>
                                            <span>You may hire a lawyer through our marketplace to represent you</span>
                                        </li>
                                    </ul>
                                </div>
                            )}

                            <div className="space-y-3">
                                {decisionType === 'accept' && (
                                    <button
                                        onClick={() => router.push(`/citizen/vault/${vaultId}/payment`)}
                                        className="w-full py-3 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-all flex items-center justify-center space-x-2"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                        </svg>
                                        <span>Proceed to Payment</span>
                                    </button>
                                )}
                                {decisionType === 'dispute' && (
                                    <button
                                        onClick={() => router.push('/citizen/dashboard?tab=court')}
                                        className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl transition-all flex items-center justify-center space-x-2"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        <span>Pick Court Hearing Date →</span>
                                    </button>
                                )}
                                <button
                                    onClick={() => router.push('/citizen/dashboard')}
                                    className="w-full py-3 border-2 border-blue-200 text-blue-950 font-bold rounded-xl hover:bg-blue-50 transition-all"
                                >
                                    Go to Dashboard
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer className="text-center py-6 text-sm text-blue-800/40">
                <p>Autonomous Traffic Police Management System</p>
            </footer>
        </div>
    );
}
