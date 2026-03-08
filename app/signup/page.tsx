'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

type TabType = 'citizen' | 'officer';

export default function SignupPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('citizen');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // ── Officer Access Request state ──
  const [officerName, setOfficerName] = useState('');
  const [officerNic, setOfficerNic] = useState('');
  const [officerMobile, setOfficerMobile] = useState('');
  const [officerLoading, setOfficerLoading] = useState(false);
  const [officerSuccess, setOfficerSuccess] = useState(false);
  const [officerError, setOfficerError] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    nic: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,
  });

  // ── NIC verification state ──────────────────────────────────────────────
  const [nicImage, setNicImage] = useState<string | null>(null);
  const [nicImageFile, setNicImageFile] = useState<File | null>(null);
  const [nicVerifying, setNicVerifying] = useState(false);
  const [nicVerified, setNicVerified] = useState<boolean | null>(null);
  const [nicExtracted, setNicExtracted] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData({ ...formData, [name]: type === 'checkbox' ? checked : value });
  };

  const getPasswordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
  };

  const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const strengthColor = ['', 'bg-red-400', 'bg-yellow-400', 'bg-blue-400', 'bg-green-500'];
  const strength = getPasswordStrength(formData.password);

  const validateStep1 = () => {
    if (!formData.firstName.trim()) return 'First name is required';
    if (!formData.lastName.trim()) return 'Last name is required';
    if (!formData.nic.trim()) return 'NIC number is required';
    const nicPattern = /^(\d{9}[VvXx]|\d{12})$/;
    if (!nicPattern.test(formData.nic.trim())) return 'Enter a valid NIC (e.g. 200012345678 or 990123456V)';
    if (!formData.email.trim()) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return 'Enter a valid email address';
    if (!formData.phone.trim()) return 'Phone number is required';
    if (!/^\d{9,10}$/.test(formData.phone.replace(/\s/g, ''))) return 'Enter a valid phone number';
    return '';
  };

  const validateStep3 = () => {
    if (!formData.password) return 'Password is required';
    if (formData.password.length < 8) return 'Password must be at least 8 characters';
    if (formData.password !== formData.confirmPassword) return 'Passwords do not match';
    if (!formData.agreeTerms) return 'You must agree to the terms and conditions';
    return '';
  };

  const handleStep1Next = () => {
    const err = validateStep1();
    if (err) { setError(err); return; }
    setError('');
    // Reset NIC verification whenever the user goes forward from step 1
    setNicImage(null);
    setNicImageFile(null);
    setNicVerified(null);
    setNicExtracted('');
    setOcrProgress(0);
    setStep(2);
  };

  // ── NIC image selection ─────────────────────────────────────────────────
  const handleNicImageCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNicImageFile(file);
    setNicVerified(null);
    setNicExtracted('');
    setError('');
    const reader = new FileReader();
    reader.onload = (ev) => setNicImage(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const resetNicCapture = () => {
    setNicImage(null);
    setNicImageFile(null);
    setNicVerified(null);
    setNicExtracted('');
    setOcrProgress(0);
    setError('');
  };

  // ── OCR verification ────────────────────────────────────────────────────
  const handleVerifyNic = async () => {
    if (!nicImageFile) return;
    setNicVerifying(true);
    setNicVerified(null);
    setNicExtracted('');
    setOcrProgress(0);
    setError('');

    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, {
        logger: (m: any) => {
          if (m.status === 'recognizing text') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      } as any);

      const { data: { text } } = await worker.recognize(nicImageFile);
      await worker.terminate();

      // Extract NIC number using Sri Lankan NIC pattern
      const nicPattern = /\b(\d{9}[VvXx]|\d{12})\b/;
      const match = text.match(nicPattern);
      const extracted = match ? match[1].toUpperCase() : '';
      setNicExtracted(extracted);

      const expected = formData.nic.trim().toUpperCase();

      if (extracted && extracted === expected) {
        setNicVerified(true);
        setError('');
      } else {
        setNicVerified(false);
        if (!extracted) {
          setError(
            'Could not detect a NIC number in the image. Make sure your NIC card is clearly visible, well-lit, and the number is in focus, then try again.'
          );
        } else {
          setError(
            `NIC mismatch. Detected "${extracted}" but you entered "${expected}". Please capture a photo of your own NIC card.`
          );
        }
      }
    } catch (err) {
      console.error('OCR error:', err);
      setError('Failed to process the image. Please try a clearer photo.');
      setNicVerified(false);
    } finally {
      setNicVerifying(false);
    }
  };

  const handleStep2Next = () => {
    if (!nicVerified) {
      setError('Please verify your NIC card before continuing.');
      return;
    }
    setError('');
    setStep(3);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateStep3();
    if (err) { setError(err); return; }
    setError('');
    setLoading(true);

    try {
      const response = await axios.post('/api/auth/register', {
        name: `${formData.firstName.trim()} ${formData.lastName.trim()}`,
        email: formData.email.toLowerCase().trim(),
        password: formData.password,
        phone: `+94${formData.phone.replace(/\s/g, '')}`,
        nic: formData.nic.trim().toUpperCase(),
      });

      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      setStep(4);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Officer Access Request handler ──
  const handleOfficerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfficerError('');
    if (!officerName.trim()) { setOfficerError('Full name is required'); return; }
    if (!officerNic.trim()) { setOfficerError('NIC number is required'); return; }
    const nicPattern = /^(\d{9}[VvXx]|\d{12})$/;
    if (!nicPattern.test(officerNic.trim())) { setOfficerError('Enter a valid NIC (e.g. 200012345678 or 990123456V)'); return; }
    if (!officerMobile.trim()) { setOfficerError('Mobile number is required'); return; }
    if (!/^\d{9,10}$/.test(officerMobile.replace(/\s/g, ''))) { setOfficerError('Enter a valid mobile number'); return; }

    setOfficerLoading(true);
    try {
      await axios.post('/api/auth/request-access', {
        name: officerName.trim(),
        nic: officerNic.trim().toUpperCase(),
        mobileNumber: officerMobile.trim(),
      });
      setOfficerSuccess(true);
    } catch (err: any) {
      setOfficerError(err.response?.data?.error || 'Request failed. Please try again.');
    } finally {
      setOfficerLoading(false);
    }
  };

  const handleTabSwitch = (tab: TabType) => {
    setActiveTab(tab);
    setError('');
    setOfficerError('');
  };

  const stepLabels = ['Personal Info', 'NIC Verify', 'Security', 'Complete'];

  return (
    <div className="min-h-screen bg-white flex relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="signup-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#172554" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#signup-grid)" />
        </svg>
      </div>

      {/* Left Side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative z-10">
        <div className="w-full max-w-lg">
          {/* Logo */}
          <Link href="/" className="inline-flex items-center space-x-3 mb-8">
            <div className="w-12 h-12 bg-blue-950 rounded-2xl flex items-center justify-center">
              <span className="text-white font-black text-xl">A</span>
            </div>
            <span className="text-blue-950 font-bold text-2xl">ATPMS</span>
          </Link>

          {/* ── Tab Toggle ── */}
          <div className="flex bg-blue-100 rounded-2xl p-1.5 mb-8">
            <button
              type="button"
              onClick={() => handleTabSwitch('citizen')}
              className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all duration-200 flex items-center justify-center space-x-2 ${activeTab === 'citizen'
                  ? 'bg-blue-950 text-white shadow-lg'
                  : 'text-blue-800/60 hover:text-blue-950'
                }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span>Citizen Signup</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('officer')}
              className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all duration-200 flex items-center justify-center space-x-2 ${activeTab === 'officer'
                  ? 'bg-blue-950 text-white shadow-lg'
                  : 'text-blue-800/60 hover:text-blue-950'
                }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span>Officer Access</span>
            </button>
          </div>

          {/* ════════════════ CITIZEN TAB ════════════════ */}
          {activeTab === 'citizen' && (<>
            {/* Progress Steps — 4 steps */}
            <div className="flex items-center justify-between mb-3">
              {[1, 2, 3, 4].map((s) => (
                <div key={s} className="flex items-center">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm transition-all ${step >= s ? 'bg-blue-950 text-white' : 'bg-blue-100 text-blue-800/40'
                    }`}>
                    {step > s ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : s}
                  </div>
                  {s < 4 && (
                    <div className={`w-10 sm:w-16 h-1 mx-1 rounded-full transition-all ${step > s ? 'bg-blue-950' : 'bg-blue-100'
                      }`}></div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-between mb-8">
              {stepLabels.map((label, i) => (
                <span key={i} className={`text-xs font-medium ${step >= i + 1 ? 'text-blue-950 font-semibold' : 'text-blue-800/40'}`}>
                  {label}
                </span>
              ))}
            </div>

            {error && (
              <div className="mb-5 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-start space-x-2">
                <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {/* ─── Step 1: Personal Info ─── */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-4xl font-black text-blue-950">Create Account</h2>
                  <p className="text-blue-800/60 mt-2">Enter your personal details to get started</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">First Name</label>
                    <input
                      type="text"
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleChange}
                      placeholder="John"
                      className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Last Name</label>
                    <input
                      type="text"
                      name="lastName"
                      value={formData.lastName}
                      onChange={handleChange}
                      placeholder="Doe"
                      className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-2">NIC Number</label>
                  <input
                    type="text"
                    name="nic"
                    value={formData.nic}
                    onChange={handleChange}
                    placeholder="200012345678 or 990123456V"
                    className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                  />
                  <p className="text-xs text-blue-800/50 mt-1">Old format: 9 digits + V/X &nbsp;|&nbsp; New format: 12 digits</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-2">Email Address</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="your@email.com"
                      className="w-full pl-12 pr-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-2">Phone Number</label>
                  <div className="flex">
                    <span className="inline-flex items-center px-4 bg-blue-100 border-2 border-r-0 border-transparent rounded-l-xl text-blue-950 font-semibold text-sm whitespace-nowrap">
                      +94
                    </span>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="7X XXX XXXX"
                      className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-r-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStep1Next}
                  className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2 group"
                >
                  <span>Continue</span>
                  <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </button>
              </div>
            )}

            {/* ─── Step 2: NIC Verification ─── */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-4xl font-black text-blue-950">Verify Your NIC</h2>
                  <p className="text-blue-800/60 mt-2">Take a photo of your NIC card to confirm your identity</p>
                </div>

                {/* NIC to verify */}
                <div className="bg-blue-50 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-blue-800/50 mb-1">NIC number entered</p>
                    <p className="font-mono font-bold text-blue-950 text-lg tracking-widest">{formData.nic.toUpperCase()}</p>
                  </div>
                  <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2" />
                    </svg>
                  </div>
                </div>

                {/* Instructions */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
                  <p className="font-semibold mb-2">Tips for a successful scan:</p>
                  <ul className="space-y-1 list-disc list-inside text-amber-700">
                    <li>Place your NIC card on a flat surface</li>
                    <li>Ensure good lighting — avoid glare and shadows</li>
                    <li>Keep the NIC number clearly visible and in focus</li>
                    <li>Capture the front side of the NIC</li>
                  </ul>
                </div>

                {/* Image capture / upload */}
                {!nicImage ? (
                  <label
                    htmlFor="nic-upload"
                    className="flex flex-col items-center justify-center border-2 border-dashed border-blue-200 rounded-2xl p-10 cursor-pointer hover:border-blue-950 hover:bg-blue-50 transition-all group"
                  >
                    <div className="w-16 h-16 bg-blue-100 group-hover:bg-blue-200 rounded-2xl flex items-center justify-center mb-4 transition-colors">
                      <svg className="w-8 h-8 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <p className="font-semibold text-blue-950 text-base">Capture NIC Photo</p>
                    <p className="text-blue-800/50 text-sm mt-1">Click to open camera or select an image file</p>
                    <input
                      id="nic-upload"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handleNicImageCapture}
                    />
                  </label>
                ) : (
                  <div className="space-y-4">
                    {/* Preview */}
                    <div className="relative rounded-2xl overflow-hidden border-2 border-blue-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={nicImage} alt="NIC card" className="w-full object-cover max-h-52" />
                      {nicVerified === true && (
                        <div className="absolute inset-0 bg-green-500/20 flex items-center justify-center">
                          <div className="bg-green-500 rounded-full p-3">
                            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        </div>
                      )}
                      {nicVerified === false && (
                        <div className="absolute inset-0 bg-red-500/20 flex items-center justify-center">
                          <div className="bg-red-500 rounded-full p-3">
                            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* OCR progress */}
                    {nicVerifying && (
                      <div className="bg-blue-50 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-semibold text-blue-950">Scanning NIC...</p>
                          <p className="text-sm font-bold text-blue-950">{ocrProgress}%</p>
                        </div>
                        <div className="w-full bg-blue-200 rounded-full h-2">
                          <div
                            className="bg-blue-950 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${ocrProgress}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-blue-800/60 mt-2">Reading NIC number from image using OCR…</p>
                      </div>
                    )}

                    {/* Verified result banner */}
                    {nicVerified === true && (
                      <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-start space-x-3">
                        <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <div>
                          <p className="font-semibold text-green-800 text-sm">NIC Verified Successfully</p>
                          <p className="text-green-700 text-xs mt-0.5">Detected: <span className="font-mono font-bold">{nicExtracted}</span></p>
                        </div>
                      </div>
                    )}

                    {/* Action buttons under preview */}
                    {!nicVerifying && (
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={resetNicCapture}
                          className="flex-1 py-3 bg-blue-100 text-blue-950 font-semibold rounded-xl hover:bg-blue-200 transition-colors text-sm flex items-center justify-center space-x-2"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          <span>Retake</span>
                        </button>
                        {nicVerified !== true && (
                          <button
                            type="button"
                            onClick={handleVerifyNic}
                            className="flex-1 py-3 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors text-sm flex items-center justify-center space-x-2"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                            </svg>
                            <span>Scan NIC</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => { setStep(1); setError(''); }}
                    className="flex-1 py-4 bg-blue-100 text-blue-950 font-bold rounded-xl hover:bg-blue-200 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleStep2Next}
                    disabled={nicVerified !== true}
                    className="flex-1 py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                  >
                    <span>Continue</span>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </button>
                </div>
              </div>
            )}

            {/* ─── Step 3: Security ─── */}
            {step === 3 && (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <h2 className="text-4xl font-black text-blue-950">Set Password</h2>
                  <p className="text-blue-800/60 mt-2">Create a secure password for your account</p>
                </div>

                {/* Account summary */}
                <div className="bg-blue-50 rounded-2xl p-4 flex items-start space-x-3">
                  <div className="w-10 h-10 bg-blue-950 rounded-xl flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-sm">
                      {formData.firstName.charAt(0).toUpperCase()}{formData.lastName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-blue-950 text-sm">{formData.firstName} {formData.lastName}</p>
                    <p className="text-blue-800/60 text-xs">{formData.email}</p>
                    <p className="text-blue-800/60 text-xs flex items-center space-x-1">
                      <span>NIC: {formData.nic.toUpperCase()}</span>
                      <svg className="w-3.5 h-3.5 text-green-500 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-green-600 font-medium">Verified</span>
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-2">Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Create a strong password"
                      className="w-full pl-12 pr-12 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-4 flex items-center">
                      <svg className="w-5 h-5 text-blue-800/40 hover:text-blue-950 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {showPassword
                          ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                          : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        }
                      </svg>
                    </button>
                  </div>
                  {formData.password && (
                    <div className="mt-2">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map((i) => (
                          <div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i <= strength ? strengthColor[strength] : 'bg-blue-100'}`}></div>
                        ))}
                      </div>
                      <p className={`text-xs mt-1 font-medium ${strength <= 1 ? 'text-red-500' : strength === 2 ? 'text-yellow-600' : strength === 3 ? 'text-blue-600' : 'text-green-600'}`}>
                        {strengthLabel[strength]} password
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-2">Confirm Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Re-enter your password"
                      className={`w-full pl-12 pr-12 py-4 bg-blue-50 border-2 rounded-xl text-blue-950 placeholder-blue-800/40 focus:bg-white transition-all outline-none ${formData.confirmPassword && formData.password !== formData.confirmPassword
                          ? 'border-red-300'
                          : formData.confirmPassword && formData.password === formData.confirmPassword
                            ? 'border-green-400'
                            : 'border-transparent'
                        }`}
                    />
                    <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute inset-y-0 right-0 pr-4 flex items-center">
                      <svg className="w-5 h-5 text-blue-800/40 hover:text-blue-950 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {showConfirm
                          ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                          : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        }
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Terms */}
                <label className="flex items-start space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="agreeTerms"
                    checked={formData.agreeTerms}
                    onChange={handleChange}
                    className="mt-1 w-4 h-4 rounded border-blue-300 text-blue-950 focus:ring-blue-950"
                  />
                  <span className="text-sm text-blue-800/70">
                    I agree to the{' '}
                    <button type="button" className="font-semibold text-blue-950 hover:underline">Terms of Service</button>
                    {' '}and{' '}
                    <button type="button" className="font-semibold text-blue-950 hover:underline">Privacy Policy</button>
                  </span>
                </label>

                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => { setStep(2); setError(''); }}
                    className="flex-1 py-4 bg-blue-100 text-blue-950 font-bold rounded-xl hover:bg-blue-200 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                  >
                    {loading ? (
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                      </svg>
                    ) : 'Create Account'}
                  </button>
                </div>
              </form>
            )}

            {/* ─── Step 4: Complete ─── */}
            {step === 4 && (
              <div className="space-y-6 text-center">
                <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                  <svg className="w-12 h-12 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>

                <div>
                  <h2 className="text-4xl font-black text-blue-950">Welcome Aboard!</h2>
                  <p className="text-blue-800/60 mt-2">
                    Your account has been created successfully, {formData.firstName}!
                  </p>
                </div>

                <div className="bg-blue-50 rounded-2xl p-6 text-left">
                  <h3 className="font-bold text-blue-950 mb-4">What&apos;s next?</h3>
                  <ul className="space-y-3">
                    {[
                      'View your fines & payment status',
                      'Access your case vault',
                      'Connect with a lawyer if needed',
                      'Enable notifications',
                    ].map((item, i) => (
                      <li key={i} className="flex items-center space-x-3">
                        <div className="w-6 h-6 bg-blue-950 rounded-full flex items-center justify-center">
                          <span className="text-white text-xs font-bold">{i + 1}</span>
                        </div>
                        <span className="text-blue-800/80">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={() => router.push('/citizen/dashboard')}
                  className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2 group"
                >
                  <span>Go to Dashboard</span>
                  <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </button>
              </div>
            )}

            {step !== 4 && (
              <p className="text-center mt-8 text-blue-800/60">
                Already have an account?{' '}
                <Link href="/login" className="font-semibold text-blue-950 hover:underline">
                  Sign in
                </Link>
              </p>
            )}
          </>)}

          {/* ════════════════ OFFICER TAB ════════════════ */}
          {activeTab === 'officer' && (
            <div className="space-y-5">
              {officerSuccess ? (
                /* ── Success Banner ── */
                <div className="space-y-6 text-center">
                  <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                    <svg className="w-12 h-12 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-blue-950">Request Submitted!</h2>
                    <p className="text-blue-800/60 mt-3 leading-relaxed">
                      You will receive an SMS with your <span className="font-bold text-blue-950">Badge ID</span> and <span className="font-bold text-blue-950">PIN</span> once Admin approves.
                    </p>
                  </div>
                  <div className="bg-blue-50 rounded-2xl p-5 text-left">
                    <div className="flex items-start space-x-3">
                      <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm text-blue-800/80">Keep your mobile phone accessible. The admin team will review your request and send credentials via SMS.</p>
                    </div>
                  </div>
                  <Link
                    href="/login"
                    className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2 group"
                  >
                    <span>Go to Login</span>
                    <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </Link>
                </div>
              ) : (
                /* ── Officer Form ── */
                <>
                  <div>
                    <h2 className="text-4xl font-black text-blue-950">Officer Access</h2>
                    <p className="text-blue-800/60 mt-2">Request access to the police dashboard</p>
                  </div>

                  {officerError && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-start space-x-2">
                      <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>{officerError}</span>
                    </div>
                  )}

                  <form onSubmit={handleOfficerSubmit} className="space-y-5">
                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-2">Full Name</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </div>
                        <input
                          type="text"
                          value={officerName}
                          onChange={(e) => setOfficerName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full pl-12 pr-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-2">National Identity Card (NIC)</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0" />
                          </svg>
                        </div>
                        <input
                          type="text"
                          value={officerNic}
                          onChange={(e) => setOfficerNic(e.target.value)}
                          placeholder="200012345678 or 990123456V"
                          className="w-full pl-12 pr-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                        />
                      </div>
                      <p className="text-xs text-blue-800/50 mt-1">Old format: 9 digits + V/X &nbsp;|&nbsp; New format: 12 digits</p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-2">Mobile Number</label>
                      <div className="flex">
                        <span className="inline-flex items-center px-4 bg-blue-100 border-2 border-r-0 border-transparent rounded-l-xl text-blue-950 font-semibold text-sm whitespace-nowrap">
                          +94
                        </span>
                        <input
                          type="tel"
                          value={officerMobile}
                          onChange={(e) => setOfficerMobile(e.target.value)}
                          placeholder="7X XXX XXXX"
                          className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-r-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={officerLoading}
                      className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                    >
                      {officerLoading ? (
                        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                        </svg>
                      ) : (
                        <>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          <span>Submit Access Request</span>
                        </>
                      )}
                    </button>
                  </form>

                  <p className="text-center mt-4 text-blue-800/60">
                    Already have credentials?{' '}
                    <Link href="/login" className="font-semibold text-blue-950 hover:underline">
                      Sign in
                    </Link>
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Side - Visual */}
      <div className="hidden lg:block lg:w-1/2 bg-blue-950 relative">
        <div className="absolute inset-0">
          <div className="absolute top-20 right-20 w-96 h-96 border border-white/10 rounded-full"></div>
          <div className="absolute bottom-20 left-20 w-64 h-64 border border-white/5 rounded-full"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] border border-white/5 rounded-full"></div>
        </div>

        <div className="relative z-10 h-full flex flex-col justify-center p-12">
          <h2 className="text-5xl font-black text-white leading-tight mb-6">
            Join Sri Lanka&apos;s
            <span className="block text-blue-200">Digital Traffic</span>
            <span className="block text-blue-300">Platform</span>
          </h2>
          <p className="text-xl text-blue-100/70 max-w-md leading-relaxed mb-12">
            Manage fines, connect with lawyers, and stay updated on your cases — all in one secure place.
          </p>

          <div className="space-y-4">
            {[
              { icon: '🛡️', title: 'Secure & Encrypted', desc: 'Your data is protected with industry-standard security' },
              { icon: '⚡', title: 'Real-time Updates', desc: 'Get instant notifications on fine status changes' },
              { icon: '⚖️', title: 'Legal Support', desc: 'Connect with verified lawyers through our marketplace' },
            ].map((item, i) => (
              <div key={i} className="flex items-start space-x-4 bg-white/10 backdrop-blur-sm rounded-2xl p-4">
                <span className="text-2xl">{item.icon}</span>
                <div>
                  <p className="font-bold text-white text-sm">{item.title}</p>
                  <p className="text-blue-200/70 text-xs mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
