'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface BankAccount {
  bank_name: string;
  account_number: string;
  account_holder: string;
  branch: string;
}

interface FineDetails {
  _id: string;
  violation_name: string;
  vehicle_number: string;
  fine_amount: number;
  driver_name: string;
}

interface VaultDetails {
  vault_id: string;
  fine_id: FineDetails;
  status: string;
  citizen_decision: string;
}

type Step = 'loading' | 'details' | 'bank_transfer' | 'submit_proof' | 'pending' | 'approved' | 'rejected' | 'already_paid';

export default function GovPayPaymentPage() {
  const params = useParams();
  const router = useRouter();
  const vaultId = params.vaultId as string;

  const [vault, setVault] = useState<VaultDetails | null>(null);
  const [step, setStep] = useState<Step>('loading');
  const [error, setError] = useState('');

  // GovPay state
  const [govpayRef, setGovpayRef] = useState('');
  const [paymentId, setPaymentId] = useState('');
  const [bankAccount, setBankAccount] = useState<BankAccount | null>(null);
  const [proofRef, setProofRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Existing payment state
  const [existingApprovalStatus, setExistingApprovalStatus] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'user') { router.push('/login'); return; }
      fetchVaultAndStatus(token);
    } catch { router.push('/login'); }
  }, [router]);

  const fetchVaultAndStatus = async (token: string) => {
    try {
      const res = await fetch(`/api/vaults/${vaultId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!data.success) { setError(data.message || 'Failed to load vault'); setStep('details'); return; }

      const v = data.vault as VaultDetails;
      setVault(v);

      if (v.fine_id && (v.fine_id as any).status === 'paid') {
        setStep('already_paid');
        return;
      }

      // Check if there's an existing GovPay payment
      const payRes = await fetch(`/api/payments/govpay/status?vault_id=${vaultId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (payRes.ok) {
        const payData = await payRes.json();
        if (payData.success && payData.payment) {
          const p = payData.payment;
          setGovpayRef(p.govpay_reference || '');
          setPaymentId(p._id || '');
          setBankAccount(p.department_bank_account || null);
          setExistingApprovalStatus(p.approval_status);
          if (p.approval_status === 'approved') { setStep('approved'); return; }
          if (p.approval_status === 'rejected') {
            setRejectionReason(p.rejection_reason || '');
            setStep('rejected');
            return;
          }
          if (p.approval_status === 'pending_review') {
            setStep('pending');
            return;
          }
        }
      }

      setStep('details');
    } catch {
      setError('Failed to load payment details');
      setStep('details');
    }
  };

  const initiateGovPay = async () => {
    if (!vault) return;
    setSubmitting(true);
    setError('');
    const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
    try {
      const res = await fetch('/api/payments/govpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ vault_id: vaultId, fine_id: vault.fine_id._id }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.already_submitted) {
          setGovpayRef(data.payment.govpay_reference);
          setStep('pending');
        } else {
          setGovpayRef(data.govpay_reference);
          setPaymentId(data.payment_id);
          setBankAccount(data.bank_account);
          setStep('bank_transfer');
        }
      } else {
        setError(data.message || 'Failed to initiate payment');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitProof = async () => {
    if (!proofRef.trim()) { setError('Please enter your bank transaction reference number'); return; }
    setSubmitting(true);
    setError('');
    const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
    try {
      const res = await fetch('/api/payments/govpay', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payment_id: paymentId, payment_proof_reference: proofRef }),
      });
      const data = await res.json();
      if (data.success) {
        setStep('pending');
      } else {
        setError(data.message || 'Failed to submit proof');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const retryPayment = async () => {
    setGovpayRef('');
    setPaymentId('');
    setBankAccount(null);
    setProofRef('');
    setError('');
    setStep('details');
  };

  // ── Loading ──
  if (step === 'loading') {
    return (
      <div className="min-h-screen bg-blue-50/50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-blue-800/60">Loading payment details...</p>
        </div>
      </div>
    );
  }

  // ── Already Paid ──
  if (step === 'already_paid') {
    return (
      <PageShell vaultId={vaultId} title="Already Paid">
        <div className="max-w-lg mx-auto bg-white rounded-3xl p-8 shadow-sm text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-blue-950 mb-2">Fine Already Paid</h2>
          <p className="text-blue-800/60 mb-6">This fine has already been paid and settled.</p>
          <Link href="/citizen/dashboard" className="block w-full py-3 bg-blue-950 text-white font-bold rounded-xl text-center">Back to Dashboard</Link>
        </div>
      </PageShell>
    );
  }

  // ── Approved ──
  if (step === 'approved') {
    return (
      <PageShell vaultId={vaultId} title="Payment Approved">
        <div className="max-w-lg mx-auto bg-white rounded-3xl p-8 shadow-sm text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-blue-950 mb-2">Payment Approved!</h2>
          <p className="text-blue-800/60 mb-6">Your payment has been verified and approved by the officer. The fine is now settled.</p>
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-6 text-left">
            <p className="text-xs text-green-700 font-semibold mb-1">GovPay Reference</p>
            <p className="font-mono text-sm text-green-900 break-all">{govpayRef}</p>
          </div>
          <Link href="/citizen/dashboard" className="block w-full py-3 bg-blue-950 text-white font-bold rounded-xl text-center">Back to Dashboard</Link>
        </div>
      </PageShell>
    );
  }

  // ── Rejected ──
  if (step === 'rejected') {
    return (
      <PageShell vaultId={vaultId} title="Payment Rejected">
        <div className="max-w-lg mx-auto bg-white rounded-3xl p-8 shadow-sm text-center">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-blue-950 mb-2">Payment Rejected</h2>
          <p className="text-blue-800/60 mb-4">The officer could not verify your payment.</p>
          {rejectionReason && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 text-left">
              <p className="text-xs text-red-700 font-semibold mb-1">Reason from Officer</p>
              <p className="text-sm text-red-900">{rejectionReason}</p>
            </div>
          )}
          <p className="text-sm text-blue-800/60 mb-6">Please make the payment again and submit a new proof of payment.</p>
          <button onClick={retryPayment} className="w-full py-3 bg-blue-950 text-white font-bold rounded-xl mb-3">Try Again</button>
          <Link href="/citizen/dashboard" className="block w-full py-3 border-2 border-blue-200 text-blue-800 font-semibold rounded-xl text-center">Back to Dashboard</Link>
        </div>
      </PageShell>
    );
  }

  // ── Pending Approval ──
  if (step === 'pending') {
    return (
      <PageShell vaultId={vaultId} title="Awaiting Approval">
        <div className="max-w-lg mx-auto bg-white rounded-3xl p-8 shadow-sm text-center">
          <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-10 h-10 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-blue-950 mb-2">Awaiting Officer Approval</h2>
          <p className="text-blue-800/60 mb-6">Your payment has been submitted and is pending verification by the issuing officer. You will be notified once it is reviewed.</p>
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6 text-left space-y-2">
            <div>
              <p className="text-xs text-yellow-700 font-semibold">GovPay Reference</p>
              <p className="font-mono text-sm text-yellow-900 break-all">{govpayRef}</p>
            </div>
            {vault && (
              <div className="border-t border-yellow-200 pt-2">
                <p className="text-xs text-yellow-700 font-semibold">Fine Amount</p>
                <p className="text-sm font-bold text-yellow-900">LKR {vault.fine_id.fine_amount.toLocaleString()}</p>
              </div>
            )}
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 text-left">
            <p className="text-sm text-blue-800">
              <strong>What happens next?</strong> The police officer who issued this fine will review your bank transfer and approve or reject it. This usually takes 1–3 business days.
            </p>
          </div>
          <Link href="/citizen/dashboard" className="block w-full py-3 bg-blue-950 text-white font-bold rounded-xl text-center">Back to Dashboard</Link>
        </div>
      </PageShell>
    );
  }

  if (!vault) {
    return (
      <div className="min-h-screen bg-blue-50/50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center">
          <p className="text-red-600 mb-4">{error || 'Vault not found'}</p>
          <Link href="/citizen/dashboard" className="px-6 py-3 bg-blue-950 text-white rounded-xl font-semibold inline-block">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  // ── Step: Fine Details + Proceed ──
  if (step === 'details') {
    return (
      <PageShell vaultId={vaultId} title="GovPay — Fine Payment">
        <div className="max-w-2xl mx-auto space-y-5">
          {/* GovPay Header */}
          <div className="bg-blue-950 text-white rounded-2xl p-6 flex items-center space-x-4">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center flex-shrink-0">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-black">GovPay Portal</h2>
              <p className="text-blue-200/70 text-sm">Government Fine Payment System — Sri Lanka</p>
            </div>
          </div>

          {/* Fine Details */}
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-blue-950 mb-4 text-base">Fine Details</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-blue-800/50 text-xs font-semibold uppercase tracking-wide mb-1">Violation</p>
                <p className="font-semibold text-blue-950">{vault.fine_id.violation_name}</p>
              </div>
              <div>
                <p className="text-blue-800/50 text-xs font-semibold uppercase tracking-wide mb-1">Vehicle</p>
                <p className="font-mono font-bold text-blue-950">{vault.fine_id.vehicle_number}</p>
              </div>
              <div>
                <p className="text-blue-800/50 text-xs font-semibold uppercase tracking-wide mb-1">Driver</p>
                <p className="font-semibold text-blue-950">{vault.fine_id.driver_name}</p>
              </div>
              <div>
                <p className="text-blue-800/50 text-xs font-semibold uppercase tracking-wide mb-1">Fine Amount</p>
                <p className="font-black text-green-600 text-lg">LKR {vault.fine_id.fine_amount.toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* How it works */}
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-blue-950 mb-4">How GovPay Works</h3>
            <ol className="space-y-3">
              {[
                { step: '1', title: 'Get Bank Details', desc: 'Receive the police department\'s bank account number for this fine.' },
                { step: '2', title: 'Make the Transfer', desc: 'Transfer the exact fine amount to the provided bank account using your bank or mobile app.' },
                { step: '3', title: 'Submit Proof', desc: 'Enter your bank transaction reference number as proof of payment.' },
                { step: '4', title: 'Officer Approval', desc: 'The issuing officer reviews and approves your payment within 1–3 business days.' },
              ].map(item => (
                <li key={item.step} className="flex items-start space-x-3">
                  <span className="w-7 h-7 rounded-full bg-blue-950 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{item.step}</span>
                  <div>
                    <p className="font-semibold text-blue-950 text-sm">{item.title}</p>
                    <p className="text-blue-800/60 text-xs">{item.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-800 text-sm">{error}</div>
          )}

          {vault.citizen_decision !== 'accept' && (
            <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4 text-yellow-800 text-sm">
              You must <strong>accept the fine</strong> in your vault before making a payment.
            </div>
          )}

          <button
            onClick={initiateGovPay}
            disabled={submitting || vault.citizen_decision !== 'accept'}
            className="w-full py-4 bg-blue-950 text-white font-black rounded-2xl hover:bg-blue-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 text-lg shadow-lg"
          >
            {submitting ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Generating Payment Details...</span>
              </>
            ) : (
              <>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
                <span>Proceed to GovPay</span>
              </>
            )}
          </button>
        </div>
      </PageShell>
    );
  }

  // ── Step: Bank Transfer Details ──
  if (step === 'bank_transfer') {
    return (
      <PageShell vaultId={vaultId} title="GovPay — Transfer Funds">
        <div className="max-w-2xl mx-auto space-y-5">
          {/* GovPay Reference Banner */}
          <div className="bg-blue-950 text-white rounded-2xl p-5">
            <p className="text-blue-200/70 text-xs font-semibold uppercase tracking-widest mb-1">GovPay Reference</p>
            <p className="font-mono text-xl font-black tracking-wider break-all">{govpayRef}</p>
            <p className="text-blue-200/60 text-xs mt-2">Include this reference when making your bank transfer</p>
          </div>

          {/* Bank Account Details */}
          {bankAccount && (
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <div className="flex items-center space-x-3 mb-5">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-bold text-blue-950">Police Department Bank Account</h3>
                  <p className="text-xs text-blue-800/50">Transfer the exact amount to this account</p>
                </div>
              </div>
              <div className="space-y-4">
                <BankRow label="Bank Name" value={bankAccount.bank_name} />
                <BankRow label="Account Number" value={bankAccount.account_number} mono />
                <BankRow label="Account Holder" value={bankAccount.account_holder} />
                <BankRow label="Branch" value={bankAccount.branch} />
                <div className="border-t border-blue-100 pt-4">
                  <BankRow label="Amount to Transfer" value={`LKR ${vault.fine_id.fine_amount.toLocaleString()}`} highlight />
                  <BankRow label="Transfer Reference / Narration" value={govpayRef} mono />
                </div>
              </div>
            </div>
          )}

          {/* Instructions */}
          <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-5">
            <div className="flex items-start space-x-3">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="text-sm text-amber-800 space-y-1">
                <p className="font-bold">Important Instructions</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Transfer the <strong>exact amount</strong> — LKR {vault.fine_id.fine_amount.toLocaleString()}</li>
                  <li>Include the GovPay reference number in the transfer narration/remarks</li>
                  <li>Keep your bank transaction receipt as proof</li>
                  <li>After transferring, click <strong>"I've Made the Transfer"</strong> below</li>
                </ul>
              </div>
            </div>
          </div>

          <button
            onClick={() => setStep('submit_proof')}
            className="w-full py-4 bg-green-600 text-white font-black rounded-2xl hover:bg-green-700 transition-all flex items-center justify-center space-x-2 text-lg shadow-lg"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>I&apos;ve Made the Transfer</span>
          </button>
        </div>
      </PageShell>
    );
  }

  // ── Step: Submit Proof ──
  if (step === 'submit_proof') {
    return (
      <PageShell vaultId={vaultId} title="GovPay — Submit Proof">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-blue-950 mb-2">Submit Payment Proof</h3>
            <p className="text-blue-800/60 text-sm mb-6">
              Enter the transaction reference number from your bank transfer. This will be verified by the officer.
            </p>

            <div className="bg-blue-50 rounded-xl p-4 mb-5">
              <p className="text-xs font-semibold text-blue-800/60 mb-1">GovPay Reference</p>
              <p className="font-mono text-sm font-bold text-blue-950 break-all">{govpayRef}</p>
            </div>

            <label className="block mb-2 text-sm font-semibold text-blue-950">
              Your Bank Transaction Reference Number *
            </label>
            <input
              type="text"
              value={proofRef}
              onChange={e => setProofRef(e.target.value)}
              placeholder="e.g. TRN2025031800001"
              className="w-full px-4 py-3 border-2 border-blue-100 rounded-xl text-blue-950 font-mono focus:outline-none focus:border-blue-500 mb-2"
            />
            <p className="text-xs text-blue-800/50 mb-5">
              Find this reference on your bank transfer receipt, SMS confirmation, or mobile banking app.
            </p>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-800 text-sm mb-4">{error}</div>
            )}

            <button
              onClick={submitProof}
              disabled={submitting || !proofRef.trim()}
              className="w-full py-4 bg-blue-950 text-white font-black rounded-2xl hover:bg-blue-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Submit for Officer Approval</span>
                </>
              )}
            </button>

            <button
              onClick={() => setStep('bank_transfer')}
              className="w-full mt-3 py-3 text-blue-800/60 text-sm hover:text-blue-950 transition-colors"
            >
              ← Back to Bank Details
            </button>
          </div>
        </div>
      </PageShell>
    );
  }

  return null;
}

// ── Helper Components ──

function PageShell({ children, vaultId, title }: { children: React.ReactNode; vaultId: string; title: string }) {
  return (
    <div className="min-h-screen bg-blue-50/50">
      <header className="sticky top-0 z-30 bg-white border-b border-blue-100 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-950 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-blue-950">{title}</h1>
              <p className="text-xs text-blue-800/50">ATPMS · GovPay Portal</p>
            </div>
          </div>
          <Link href={`/citizen/vault/${vaultId}`} className="text-sm text-blue-600 hover:text-blue-950 font-semibold">
            Back to Vault
          </Link>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">{children}</main>
    </div>
  );
}

function BankRow({ label, value, mono = false, highlight = false }: { label: string; value: string; mono?: boolean; highlight?: boolean }) {
  return (
    <div className="flex items-start justify-between py-2 border-b border-blue-50 last:border-0">
      <span className="text-xs text-blue-800/50 font-semibold uppercase tracking-wide w-40 flex-shrink-0 pt-0.5">{label}</span>
      <span className={`text-right ${mono ? 'font-mono' : 'font-semibold'} ${highlight ? 'text-green-600 font-black text-lg' : 'text-blue-950'} text-sm`}>
        {value}
      </span>
    </div>
  );
}
