'use client';

import { use } from 'react';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

export default function SignupPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    nic: '',
    phone: '',
    role: 'user',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const validate = () => {
    if (!formData.name.trim()) return 'Name is required';
    if (!formData.nic.trim()) return 'NIC number is required';
    const nicPattern = /^(\d{9}[VvXx]|\d{12})$/;
    if (!nicPattern.test(formData.nic.trim())) return 'Enter a valid NIC (e.g. 200012345678 or 990123456V)';
    if (!formData.phone.trim()) return 'Phone number is required';
    if (!/^\d{9,10}$/.test(formData.phone.replace(/\s/g, '').replace('+94', ''))) return 'Enter a valid phone number';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }
    setError('');
    setLoading(true);

    try {
      await axios.post('/api/auth/register', {
        name: formData.name.trim(),
        phone: formData.phone.startsWith('+94') ? formData.phone : `+94${formData.phone.replace(/^0/, '')}`,
        nic: formData.nic.trim().toUpperCase(),
        role: formData.role,
        status: 'pending'
      });

      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-blue-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[2.5rem] p-10 text-center shadow-2xl">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-3xl font-black text-blue-950 mb-4">Registration Sent!</h2>
          <p className="text-blue-800/60 leading-relaxed mb-8">
            Your registration request for a <span className="font-bold text-blue-950 uppercase">{formData.role}</span> account has been submitted. 
            <br/><br/>
            An administrator will review your details. Once approved, you will receive your <b>Username</b> and <b>Password</b> via SMS to <span className="font-mono font-bold text-blue-950">{formData.phone}</span>.
          </p>
          <Link href={`/${locale}`} className="inline-flex items-center justify-center w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-all">
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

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
          <Link href={`/${locale}`} className="inline-flex items-center space-x-3 mb-8">
            <div className="w-12 h-12 bg-blue-950 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-950/20">
              <span className="text-white font-black text-xl">A</span>
            </div>
            <span className="text-blue-950 font-bold text-2xl tracking-tight">ATPMS</span>
          </Link>

          <div className="mb-10">
            <h1 className="text-5xl font-black text-blue-950 tracking-tighter">Join the System</h1>
            <p className="text-blue-800/50 mt-3 text-lg">Enter your details to request access to the portal.</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm flex items-start space-x-3">
              <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-blue-950 mb-2 ml-1">Full Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter your full name"
                className="w-full px-5 py-4 bg-blue-50/50 border-2 border-transparent rounded-2xl text-blue-950 placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-blue-950 mb-2 ml-1">NIC Number</label>
                <input
                  type="text"
                  name="nic"
                  value={formData.nic}
                  onChange={handleChange}
                  placeholder="200012345678"
                  className="w-full px-5 py-4 bg-blue-50/50 border-2 border-transparent rounded-2xl text-blue-950 placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none uppercase"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-blue-950 mb-2 ml-1">Phone Number</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="077 123 4567"
                  className="w-full px-5 py-4 bg-blue-50/50 border-2 border-transparent rounded-2xl text-blue-950 placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-blue-950 mb-2 ml-1">Account Role</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { id: 'user', label: 'Citizen', icon: '👤' },
                  { id: 'police', label: 'Police', icon: '👮' },
                  { id: 'lawyer', label: 'Lawyer', icon: '⚖️' },
                  { id: 'court_staff', label: 'Court', icon: '🏛️' },
                ].map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, role: role.id })}
                    className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all ${
                      formData.role === role.id
                        ? 'border-blue-950 bg-blue-950 text-white'
                        : 'border-blue-100 bg-blue-50/50 text-blue-950 hover:border-blue-300'
                    }`}
                  >
                    <span className="text-2xl mb-1">{role.icon}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider">{role.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-5 bg-blue-950 text-white font-black text-lg rounded-2xl hover:bg-blue-900 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none shadow-xl shadow-blue-950/20 flex items-center justify-center space-x-3"
              >
                {loading ? (
                  <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                  </svg>
                ) : (
                  <>
                    <span>Submit Registration</span>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </>
                )}
              </button>
            </div>
          </form>

          <p className="text-center mt-10 text-blue-800/50 font-medium">
            Already have credentials?{' '}
            <Link href={`/${locale}/login`} className="text-blue-950 font-bold hover:underline decoration-2 underline-offset-4">
              Sign in here
            </Link>
          </p>
        </div>
      </div>

      {/* Right Side - Visual */}
      <div className="hidden lg:block lg:w-1/2 bg-blue-950 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-[-10%] right-[-10%] w-[60%] h-[60%] bg-blue-800/20 rounded-full blur-[120px]"></div>
          <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[100px]"></div>
          <div className="absolute inset-0 opacity-10">
             <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid-large" width="80" height="80" patternUnits="userSpaceOnUse">
                  <path d="M 80 0 L 0 0 0 80" fill="none" stroke="white" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid-large)" />
            </svg>
          </div>
        </div>

        <div className="relative z-10 h-full flex flex-col justify-center p-20">
          <div className="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-md border border-white/20 rounded-full px-4 py-2 mb-8 w-fit">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
            <span className="text-white text-xs font-bold tracking-widest uppercase">Official Registration</span>
          </div>

          <h2 className="text-6xl font-black text-white leading-tight mb-8 tracking-tighter">
            One Secure Identity.
            <br />
            <span className="text-blue-300">Infinite Possibilities.</span>
          </h2>
          
          <p className="text-xl text-blue-100/60 max-w-lg leading-relaxed mb-12 font-medium">
            Join Sri Lanka&apos;s most advanced traffic management ecosystem. Your identity is verified against national records to ensure maximum security.
          </p>

          <div className="grid gap-4 max-w-md">
            {[
              { icon: '🛡️', title: 'Admin Approved', desc: 'Every account is manually verified by staff' },
              { icon: '📱', title: 'SMS Credentials', desc: 'Securely receive your login via encrypted SMS' },
              { icon: '🔒', title: 'First-Login Reset', desc: 'Mandatory password reset for your protection' },
            ].map((item, i) => (
              <div key={i} className="flex items-center space-x-5 bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] p-6 hover:bg-white/10 transition-colors">
                <span className="text-3xl bg-white/10 w-14 h-14 flex items-center justify-center rounded-2xl">
                  {i === 0 ? '🛡️' : i === 1 ? '📱' : '🔒'}
                </span>
                <div>
                  <p className="font-bold text-white text-lg">{item.title}</p>
                  <p className="text-blue-200/50 text-sm font-medium">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
