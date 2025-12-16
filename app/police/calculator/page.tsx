'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';

interface ViolationType {
  id: number;
  code: string;
  description: string;
  base_fine: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export default function CalculateFinePage() {
  const router = useRouter();
  const [violations, setViolations] = useState<ViolationType[]>([]);
  const [selectedViolation, setSelectedViolation] = useState<ViolationType | null>(null);
  const [multiplier, setMultiplier] = useState(1);
  const [additionalPenalty, setAdditionalPenalty] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const severityColors: Record<string, string> = {
    low: 'bg-green-100 text-green-800 border-green-300',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    high: 'bg-orange-100 text-orange-800 border-orange-300',
    critical: 'bg-red-100 text-red-800 border-red-300',
  };

  const severityIcons: Record<string, string> = {
    low: '○',
    medium: '◐',
    high: '◑',
    critical: '●',
  };

  useEffect(() => {
    /*const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const user = localStorage.getItem('user');
    if (user) {
      const userData = JSON.parse(user);
      if (userData.role !== 'police') {
        router.push('/');
        return;
      }
    }*/

    fetchViolations();
  }, []);

  const fetchViolations = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/violations');
      setViolations(response.data.violations);
    } catch (err: any) {
      console.error('Failed to fetch violations:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateFine = (): number => {
    if (!selectedViolation) return 0;
    let fine = selectedViolation.base_fine;
    fine *= multiplier;
    fine += additionalPenalty;
    return Math.round(fine);
  };

  const baseFine = selectedViolation?.base_fine || 0;
  const calculatedFine = calculateFine();
  const breakdown = {
    base: baseFine,
    afterMultiplier: Math.round(baseFine * multiplier),
    final: calculatedFine,
  };

  if (loading) {
    return (
      <>
        <Header />
        <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-50 py-16 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block">
              <div className="w-16 h-16 border-4 border-yellow-500 border-t-blue-900 rounded-full animate-spin"></div>
            </div>
            <p className="mt-4 text-gray-600 font-medium">Loading violations...</p>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-50 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-10">
            <Link href="/police/dashboard" className="inline-flex items-center text-blue-900 hover:text-blue-700 font-semibold mb-4 group">
              <svg className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Dashboard
            </Link>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-yellow-500 to-yellow-600 bg-clip-text text-transparent mb-2">
              Fine Amount Calculator
            </h1>
            <p className="text-gray-600">Automatically calculate appropriate fine amounts based on violation type and circumstances</p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Violations List - Left Side */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="px-6 py-6 bg-gradient-to-r from-blue-900 to-blue-800">
                  <h2 className="text-xl font-bold text-white flex items-center space-x-2">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span>Traffic Violations</span>
                  </h2>
                </div>

                <div className="max-h-96 overflow-y-auto">
                  {violations.map((violation) => (
                    <button
                      key={violation.id}
                      onClick={() => {
                        setSelectedViolation(violation);
                        setMultiplier(1);
                        setAdditionalPenalty(0);
                      }}
                      className={`w-full text-left px-6 py-4 border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                        selectedViolation?.id === violation.id ? 'bg-blue-50' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2 py-1 rounded">
                              {violation.code}
                            </span>
                            <span className={`text-xs font-bold px-2 py-1 rounded border ${severityColors[violation.severity]}`}>
                              {severityIcons[violation.severity]}
                            </span>
                          </div>
                          <p className="font-semibold text-gray-900 text-sm line-clamp-2">
                            {violation.description}
                          </p>
                          <p className="text-sm font-bold text-blue-900 mt-1">
                            Base: LKR {violation.base_fine.toLocaleString()}
                          </p>
                        </div>
                        {selectedViolation?.id === violation.id && (
                          <svg className="w-5 h-5 text-blue-900 flex-shrink-0 mt-1" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Calculator - Right Side */}
            <div className="lg:col-span-2">
              {!selectedViolation ? (
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-12 text-center">
                  <svg className="w-20 h-20 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">No Violation Selected</h3>
                  <p className="text-gray-600">Choose a violation from the list to calculate the fine amount</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Selected Violation Card */}
                  <div className={`rounded-2xl border-2 p-8 bg-gradient-to-br ${
                    selectedViolation.severity === 'low' ? 'border-green-300 from-green-50 to-green-50' :
                    selectedViolation.severity === 'medium' ? 'border-yellow-300 from-yellow-50 to-yellow-50' :
                    selectedViolation.severity === 'high' ? 'border-orange-300 from-orange-50 to-orange-50' :
                    'border-red-300 from-red-50 to-red-50'
                  }`}>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-3 py-1 rounded-full text-sm font-bold border ${severityColors[selectedViolation.severity]}`}>
                            {selectedViolation.severity.toUpperCase()}
                          </span>
                          <span className="text-sm font-bold text-gray-600 bg-white px-3 py-1 rounded-full border border-gray-200">
                            CODE: {selectedViolation.code}
                          </span>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mt-2">
                          {selectedViolation.description}
                        </h3>
                      </div>
                      <button
                        onClick={() => setSelectedViolation(null)}
                        className="text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Fine Calculation Card */}
                  <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
                    <h3 className="text-2xl font-bold text-gray-900 mb-6">Calculate Fine Amount</h3>

                    {/* Base Fine Display */}
                    <div className="mb-6 p-6 bg-blue-50 border-2 border-blue-300 rounded-xl">
                      <p className="text-sm text-blue-600 font-semibold mb-1">BASE FINE AMOUNT</p>
                      <p className="text-4xl font-bold text-blue-900">
                        LKR {breakdown.base.toLocaleString()}
                      </p>
                      <p className="text-sm text-blue-700 mt-2">Standard fine for {selectedViolation.code}</p>
                    </div>

                    {/* Severity Multiplier */}
                    <div className="mb-8">
                      <label className="block text-gray-700 font-bold mb-4">
                        <span className="flex items-center">
                          <svg className="w-5 h-5 text-blue-900 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3v-6" />
                          </svg>
                          Severity Multiplier
                        </span>
                      </label>
                      <div className="grid grid-cols-5 gap-3">
                        {[1, 1.25, 1.5, 2, 2.5].map((factor) => (
                          <button
                            key={factor}
                            onClick={() => setMultiplier(factor)}
                            className={`py-3 rounded-lg font-bold transition-all transform hover:scale-105 ${
                              multiplier === factor
                                ? 'bg-blue-900 text-white shadow-lg scale-105'
                                : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                            }`}
                          >
                            {factor}x
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                        <p className="text-xs text-gray-600">
                          {multiplier === 1 && '✓ First offense or minor circumstances'}
                          {multiplier === 1.25 && '✓ Minor aggravating factors'}
                          {multiplier === 1.5 && '✓ Moderate aggravating factors'}
                          {multiplier === 2 && '✓ Serious aggravating factors'}
                          {multiplier === 2.5 && '✓ Critical/repeat offense'}
                        </p>
                      </div>
                    </div>

                    {/* Additional Penalty */}
                    <div className="mb-8">
                      <label className="block text-gray-700 font-bold mb-3">
                        <span className="flex items-center">
                          <svg className="w-5 h-5 text-blue-900 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Additional Penalties (LKR)
                        </span>
                      </label>
                      <div className="flex gap-2 mb-3">
                        <input
                          type="number"
                          value={additionalPenalty}
                          onChange={(e) => setAdditionalPenalty(Math.max(0, Number(e.target.value)))}
                          placeholder="Enter additional penalty amount"
                          step="100"
                          min="0"
                          className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[0, 1000, 5000].map((amount) => (
                          <button
                            key={amount}
                            onClick={() => setAdditionalPenalty(amount)}
                            className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                              additionalPenalty === amount
                                ? 'bg-blue-100 text-blue-900 border-2 border-blue-900'
                                : 'bg-gray-100 text-gray-700 border-2 border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            {amount === 0 ? 'None' : `+LKR ${(amount / 1000)}k`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Breakdown Toggle */}
                    <button
                      onClick={() => setShowBreakdown(!showBreakdown)}
                      className="w-full mb-6 p-3 bg-gray-50 hover:bg-gray-100 rounded-lg text-gray-700 font-semibold transition-colors flex items-center justify-between"
                    >
                      <span>View Calculation Breakdown</span>
                      <svg className={`w-5 h-5 transition-transform ${showBreakdown ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                      </svg>
                    </button>

                    {/* Breakdown */}
                    {showBreakdown && (
                      <div className="mb-6 p-6 bg-gray-50 rounded-xl space-y-3 border border-gray-200">
                        <h4 className="font-bold text-gray-900">Calculation Details</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-700">Base Fine Amount:</span>
                            <span className="font-semibold text-gray-900">LKR {breakdown.base.toLocaleString()}</span>
                          </div>
                          <div className="border-t border-gray-300 pt-2">
                            <div className="flex justify-between mb-2">
                              <span className="text-gray-700">Multiplier Applied ({multiplier}x):</span>
                              <span className="font-semibold text-gray-900">
                                LKR {breakdown.afterMultiplier.toLocaleString()}
                              </span>
                            </div>
                            {additionalPenalty > 0 && (
                              <div className="flex justify-between mb-2">
                                <span className="text-gray-700">Additional Penalty:</span>
                                <span className="font-semibold text-gray-900">
                                  LKR {additionalPenalty.toLocaleString()}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="border-t border-gray-300 pt-2 flex justify-between">
                            <span className="font-bold text-gray-900">Total Fine:</span>
                            <span className="font-bold text-red-600 text-lg">
                              LKR {calculatedFine.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Final Amount Display */}
                    <div className="bg-gradient-to-r from-red-600 to-orange-600 rounded-xl p-8 text-white shadow-lg">
                      <p className="text-white/80 font-semibold mb-2">TOTAL FINE AMOUNT</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-5xl font-bold">LKR</span>
                        <span className="text-6xl font-black">{calculatedFine.toLocaleString()}</span>
                      </div>
                      <p className="text-white/70 mt-4 text-sm">
                        This is the calculated fine amount. It can be adjusted based on driver's circumstances.
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-6 grid grid-cols-2 gap-4">
                      <button
                        onClick={() => {
                          setSelectedViolation(null);
                          setMultiplier(1);
                          setAdditionalPenalty(0);
                        }}
                        className="px-6 py-3 border-2 border-gray-300 text-gray-900 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
                      >
                        Clear
                      </button>
                      <Link
                        href={`/police/record-fine?violation=${selectedViolation.id}&amount=${calculatedFine}`}
                        className="px-6 py-3 bg-blue-900 text-white rounded-lg font-semibold hover:bg-blue-800 transition-colors text-center flex items-center justify-center space-x-2"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <span>Use This Amount</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Information Cards */}
          <div className="mt-12 grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">●</span>
                </div>
                <h3 className="font-bold text-gray-900">Critical</h3>
              </div>
              <p className="text-sm text-gray-600">Most serious violations (2.5x multiplier max)</p>
            </div>

            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">◑</span>
                </div>
                <h3 className="font-bold text-gray-900">High</h3>
              </div>
              <p className="text-sm text-gray-600">Serious violations (2x multiplier)</p>
            </div>

            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">◐</span>
                </div>
                <h3 className="font-bold text-gray-900">Medium</h3>
              </div>
              <p className="text-sm text-gray-600">Moderate violations (1.5x multiplier)</p>
            </div>

            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">○</span>
                </div>
                <h3 className="font-bold text-gray-900">Low</h3>
              </div>
              <p className="text-sm text-gray-600">Minor violations (1x multiplier)</p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
