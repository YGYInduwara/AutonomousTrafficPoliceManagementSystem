'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';

export default function RegisterPage() {
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname?.split('/')[1] || 'en';
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    name: '',
    phone: '',
    nic: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const validateForm = (): string | null => {
    const name  = formData.name.trim();
    const email = formData.email.trim().toLowerCase();
    const phone = formData.phone.trim();
    const nic   = formData.nic.trim().toUpperCase();

    if (!name) return 'Full name is required.';
    if (name.length < 2) return 'Name must be at least 2 characters.';
    if (name.length > 100) return 'Name must not exceed 100 characters.';
    if (!/^[a-zA-Z\s'\-\.]+$/.test(name)) return 'Name may only contain letters, spaces, hyphens, or apostrophes.';

    if (!email) return 'Email is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Enter a valid email address.';

    if (nic && !/^(\d{9}[VX]|\d{12})$/.test(nic)) return 'Enter a valid NIC (e.g. 200012345678 or 991234567V).';

    if (phone) {
      const digits = phone.replace(/[\s\-()]/g, '');
      if (!/^(0[1-9]\d{8}|\+?94[1-9]\d{8})$/.test(digits)) return 'Enter a valid Sri Lanka phone number (e.g. 0771234567).';
    }

    if (!formData.password) return 'Password is required.';
    if (formData.password.length < 8) return 'Password must be at least 8 characters.';
    if (formData.password.length > 128) return 'Password must not exceed 128 characters.';
    if (!/[A-Z]/.test(formData.password)) return 'Password must contain at least one uppercase letter.';
    if (!/[a-z]/.test(formData.password)) return 'Password must contain at least one lowercase letter.';
    if (!/[0-9]/.test(formData.password)) return 'Password must contain at least one number.';
    if (!/[^A-Za-z0-9]/.test(formData.password)) return 'Password must contain at least one special character (e.g. @, #, !).';

    if (formData.password !== formData.confirmPassword) return 'Passwords do not match.';

    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validationError = validateForm();
    if (validationError) { setError(validationError); return; }

    setLoading(true);

    try {
      const response = await axios.post('/api/auth/register', {
        email: formData.email,
        password: formData.password,
        name: formData.name,
        phone: formData.phone,
        nic: formData.nic,
      });

      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      router.push(`/${user.role}/dashboard`);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800 flex items-center justify-center px-4 py-20 relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-800/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-blue-900/30 rounded-full blur-3xl"></div>
      </div>

      <div className="relative z-10 bg-white rounded-[2rem] shadow-2xl p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <Link href={`/${locale}`} className="inline-flex items-center space-x-3 mb-6">
            <div className="w-12 h-12 bg-blue-950 rounded-2xl flex items-center justify-center">
              <span className="text-white font-black text-xl">A</span>
            </div>
            <span className="text-blue-950 font-bold text-xl">ATPMS</span>
          </Link>
          <h1 className="text-3xl font-black text-blue-950">Create Account</h1>
          <p className="text-blue-800/60 mt-2">Join as a citizen to manage your fines</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-xl text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-2">
              Full Name
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="John Doe"
              className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-2">
              Email Address
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="your@email.com"
              className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-2">
              NIC Number <span className="text-blue-800/40 font-normal text-xs">(optional)</span>
            </label>
            <input
              type="text"
              name="nic"
              value={formData.nic}
              onChange={handleChange}
              placeholder="200012345678 or 991234567V"
              maxLength={12}
              className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none font-mono"
            />
            <p className="text-xs text-blue-800/40 mt-1">9 digits + V/X (old) or 12 digits (new)</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-2">
              Phone Number <span className="text-blue-800/40 font-normal text-xs">(optional)</span>
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="0771234567"
              maxLength={15}
              className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
            />
            <p className="text-xs text-blue-800/40 mt-1">Sri Lanka format: 07XXXXXXXX or +94XXXXXXXXX</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-2">
              Password
            </label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              maxLength={128}
              className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
              required
            />
            <p className="text-xs text-blue-800/40 mt-1">Min 8 chars · uppercase · lowercase · number · special char (e.g. @#!)</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-2">
              Confirm Password
            </label>
            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="••••••••"
              className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-6"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-blue-800/60 mt-6">
          Already have an account?{' '}
          <Link href={`/${locale}/login`} className="font-semibold text-blue-950 hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
