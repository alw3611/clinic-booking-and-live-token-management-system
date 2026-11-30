import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, User, Lock, ArrowRight, AlertCircle, Stethoscope } from 'lucide-react';

export default function PatientLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [loginRole, setLoginRole] = useState<'patient' | 'admin'>('patient');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Clear fields on mount to prevent any lingering state
  useEffect(() => {
    setUsername('');
    setPassword('');
    setError('');
  }, []);

  // Handler to switch tabs and immediately clear credentials and errors
  const handleTabSwitch = (role: 'patient' | 'admin') => {
    setLoginRole(role);
    setUsername('');
    setPassword('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const res = await login(username, password);
    setLoading(false);

    if (res.success) {
      if (res.user?.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } else {
      setError(res.message || 'Login failed. Please check your credentials.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Top Clinic Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#5B50E5] text-white shadow-lg shadow-indigo-200 mb-4">
          <Shield className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 leading-snug">
          Smart Booking and Live Token Management System
        </h2>
        <p className="mt-1 text-sm text-slate-500 font-medium">
          Dr. Rajeev's Skin Clinic
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        {/* Role Tab Selector (Patient vs Admin) */}
        <div className="flex bg-slate-200/70 p-1 rounded-2xl mb-5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => handleTabSwitch('admin')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl transition-all ${loginRole === 'admin'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <Stethoscope className="w-4 h-4 text-[#5B50E5]" />
            Staff / Doctor Sign-In
          </button>

          <button
            type="button"
            onClick={() => handleTabSwitch('patient')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl transition-all ${loginRole === 'patient'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <User className="w-4 h-4 text-[#5B50E5]" />
            Patient Sign-In
          </button>
        </div>

        {/* Form Card */}
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-100 rounded-2xl sm:px-10 space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {loginRole === 'admin' ? 'Clinic Doctor & Staff Console' : 'Patient Consultation Portal'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {loginRole === 'admin'
                ? 'Sign in to access queue advancement, walk-ins, and prescriptions.'
                : 'Sign in to reserve your token and track live consultation queue.'}
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form key={loginRole} className="space-y-4" onSubmit={handleSubmit} autoComplete="off">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {loginRole === 'admin' ? 'Staff Username' : 'Username'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  name="username"
                  id="username"
                  autoComplete="off"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={loginRole === 'admin' ? 'Enter staff username' : 'Enter username'}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  name="password"
                  id="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5] transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[#5B50E5] hover:bg-[#4C41D3] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#5B50E5] shadow-sm transition-all disabled:opacity-50"
            >
              {loading
                ? 'Authenticating...'
                : loginRole === 'admin'
                  ? 'Enter Doctor Console'
                  : 'Sign In to Patient Portal'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {loginRole === 'patient' && (
            <div className="pt-4 border-t border-slate-100 text-center">
              <p className="text-xs text-slate-600">
                New patient?{' '}
                <Link to="/register" className="font-semibold text-[#5B50E5] hover:underline">
                  Create an account
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
