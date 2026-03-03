'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface VaultDetails {
  vault_id: string;
  fine_id: {
    _id: string;
    violation_name: string;
    vehicle_number: string;
    fine_amount: number;
    driver_name: string;
  };
  status: string;
  citizen_decision: string;
}

export default function VaultPaymentPage() {
  const params = useParams();
  const router = useRouter();
  const vaultId = params.vaultId as string;

  const [vault, setVault] = useState<VaultDetails | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  const [confirmationCode, setConfirmationCode] = useState('');

  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const userData = localStorage.getItem('user');

      if (!token || !userData) {
        router.push('/login');
        return;
      }

      try {
        const parsedUser = JSON.parse(userData);
        if (parsedUser.role !== 'user') {
          router.push('/login');
          return;
        }
        fetchVault(token);
      } catch {
        router.push('/login');
      }
    };

    checkAuth();
  }, [router]);

  const fetchVault = async (token: string) => {
    try {
      const res = await fetch(`/api/vaults/${vaultId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await res.json();
      if (data.success) {
        setVault(data.vault);
      } else {
        setError(data.message || 'Failed to load vault');
      }
    } catch {
      setError('Failed to load vault details');
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async () => {
    if (!vault || !vault.fine_id) {
      setError('Vault or fine information missing');
      return;
    }

    setProcessing(true);
    setError('');

    try {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      if (!token) {
        router.push('/login');
        return;
      }

      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          vault_id: vaultId,
          fine_id: vault.fine_id._id,
          amount: vault.fine_id.fine_amount,
          payment_method: paymentMethod,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setSuccess(true);
        setTransactionId(data.payment.transaction_id);
        setConfirmationCode(data.payment.confirmation_code);
      } else {
        setError(data.message || 'Payment failed. Please try again.');
      }
    } catch {
      setError('Failed to process payment. Please check your connection and try again.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-blue-50/50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-blue-800/60">Loading vault details...</p>
        </div>
      </div>
    );
  }

  if (!vault) {
    return (
      <div className="min-h-screen bg-blue-50/50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-sm text-center">
          <svg className="w-16 h-16 text-red-200 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-bold text-blue-950 mb-2">Vault Not Found</h2>
          <p className="text-blue-800/60 mb-6">{error}</p>
          <Link href="/citizen/dashboard" className="inline-flex items-center space-x-2 px-6 py-3 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  // Success screen
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50">
        <header className="sticky top-0 z-30 bg-white border-b border-blue-100">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <h1 className="text-xl font-bold text-blue-950">Payment Successful</h1>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex items-center justify-center min-h-[calc(100vh-120px)]">
          <div className="bg-white rounded-3xl p-8 sm:p-12 max-w-lg w-full shadow-lg text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <h2 className="text-2xl font-bold text-blue-950 mb-2">Payment Completed!</h2>
            <p className="text-blue-800/60 mb-8">Your payment has been processed successfully.</p>

            <div className="bg-green-50 border-2 border-green-200 rounded-2xl p-6 mb-6 text-left space-y-3">
              <div>
                <span className="text-sm text-green-800/60">Transaction ID</span>
                <p className="font-mono font-bold text-green-900 text-sm break-all">{transactionId}</p>
              </div>
              <div className="border-t border-green-200 pt-3">
                <span className="text-sm text-green-800/60">Confirmation Code</span>
                <p className="font-mono font-bold text-green-900">{confirmationCode}</p>
              </div>
              <div className="border-t border-green-200 pt-3">
                <span className="text-sm text-green-800/60">Amount Paid</span>
                <p className="font-bold text-green-900 text-lg">LKR {vault.fine_id.fine_amount.toLocaleString()}</p>
              </div>
            </div>

            <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-6 mb-6 text-left">
              <div className="grid grid-cols-1 gap-3 text-sm">
                <div>
                  <span className="text-blue-800/60">Fine</span>
                  <p className="font-semibold text-blue-950">{vault.fine_id.violation_name}</p>
                </div>
                <div>
                  <span className="text-blue-800/60">Vehicle</span>
                  <p className="font-semibold text-blue-950">{vault.fine_id.vehicle_number}</p>
                </div>
                <div>
                  <span className="text-blue-800/60">Status</span>
                  <p className="font-semibold text-blue-950">Paid & Archived</p>
                </div>
              </div>
            </div>

            <p className="text-sm text-blue-800/60 mb-6">
              Your receipt has been sent to your email. You can download it anytime from your dashboard.
            </p>

            <Link
              href="/citizen/dashboard"
              className="block w-full py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors text-center"
            >
              Back to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // Payment form screen
  return (
    <div className="min-h-screen bg-blue-50/50">
      <header className="sticky top-0 z-30 bg-white border-b border-blue-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-blue-950">Payment</h1>
            <p className="text-sm text-blue-800/60">Complete your fine payment</p>
          </div>
          <Link href={`/citizen/vault/${vaultId}`} className="text-sm text-blue-600 hover:text-blue-950 font-semibold">
            Back to Vault
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Payment Form */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              {error && (
                <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6 flex items-start space-x-3">
                  <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-red-800 text-sm">{error}</p>
                </div>
              )}

              <div className="mb-6">
                <h2 className="text-lg font-bold text-blue-950 mb-4">Payment Method</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'card', label: 'Credit/Debit Card', icon: '💳' },
                    { id: 'bank_transfer', label: 'Bank Transfer', icon: '🏦' },
                    { id: 'online', label: 'Online Payment', icon: '💻' },
                    { id: 'wallet', label: 'Digital Wallet', icon: '👛' },
                  ].map((method) => (
                    <label
                      key={method.id}
                      className={`relative flex items-center p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        paymentMethod === method.id
                          ? 'border-blue-950 bg-blue-50'
                          : 'border-blue-100 hover:border-blue-200'
                      }`}
                    >
                      <input
                        type="radio"
                        value={method.id}
                        checked={paymentMethod === method.id}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="sr-only"
                      />
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mr-3 transition-all ${
                        paymentMethod === method.id
                          ? 'bg-blue-950 border-blue-950'
                          : 'border-blue-300'
                      }`}>
                        {paymentMethod === method.id && (
                          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                      <span className="text-lg mr-2">{method.icon}</span>
                      <span className="font-medium text-blue-950">{method.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Card Details (shown if card selected) */}
              {paymentMethod === 'card' && (
                <div className="bg-blue-50 rounded-xl p-6 mb-6 space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Card Number</label>
                    <input
                      type="text"
                      placeholder="1234 5678 9012 3456"
                      disabled
                      className="w-full px-4 py-3 bg-blue-100 border-2 border-transparent rounded-xl text-blue-950 text-sm cursor-not-allowed opacity-60"
                    />
                    <p className="text-xs text-blue-800/60 mt-2">Demo: This is a mock payment form. In production, use Stripe or similar.</p>
                  </div>
                </div>
              )}

              {/* Terms */}
              <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4 mb-6">
                <div className="flex items-start space-x-3">
                  <svg className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="text-sm text-yellow-800">
                      <strong>Mock Payment:</strong> This is a demonstration payment processor. In production, payments would be processed through a real gateway like Stripe or PayPal. All test payments will be simulated.
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={handlePayment}
                disabled={processing}
                className="w-full py-4 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                {processing ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Pay LKR {vault.fine_id.fine_amount.toLocaleString()}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
              <h3 className="text-lg font-bold text-blue-950 mb-4">Payment Summary</h3>

              <div className="space-y-4 mb-6 pb-6 border-b border-blue-100">
                <div className="flex items-start justify-between">
                  <span className="text-blue-800/60">Fine</span>
                  <span className="font-semibold text-right text-blue-950">{vault.fine_id.violation_name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-blue-800/60">Vehicle</span>
                  <span className="font-mono text-sm font-bold text-blue-950">{vault.fine_id.vehicle_number}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-blue-800/60">Driver</span>
                  <span className="text-sm font-semibold text-blue-950">{vault.fine_id.driver_name}</span>
                </div>
              </div>

              <div className="flex items-center justify-between mb-6">
                <span className="text-lg font-semibold text-blue-950">Total</span>
                <span className="text-2xl font-black text-green-600">
                  LKR {vault.fine_id.fine_amount.toLocaleString()}
                </span>
              </div>

              <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
                <div className="flex items-start space-x-2 mb-2">
                  <svg className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-xs text-green-700 font-semibold">Your payment is secure and encrypted</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
