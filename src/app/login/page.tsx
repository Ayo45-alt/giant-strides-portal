'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [roleTab, setRoleTab] = useState<'student' | 'staff'>('student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!isSupabaseConfigured()) {
      setError('Supabase is not configured yet. Please add your keys to .env.local.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) throw signInErr;

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      const role = profile?.role ?? 'student';
      if (role === 'super_admin') router.push('/admin');
      else if (role === 'programme_manager') router.push('/manager');
      else if (role === 'tutor') router.push('/tutor');
      else router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!isSupabaseConfigured()) {
      setError('Supabase is not configured yet.');
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login`,
      });
      if (resetErr) throw resetErr;
      setMessage('Password reset instructions have been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reset link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-3">
          <span className="inline-flex items-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Giant Strides Online School" className="h-10 w-auto" />
          </span>
          <div>
            <div className="text-lg font-extrabold text-blue-950">GIANT STRIDES</div>
            <div className="text-xs font-medium text-slate-500">Online School Portal</div>
          </div>
        </Link>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-extrabold text-slate-900">
            {resetMode ? 'Reset Password' : 'Welcome Back'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {resetMode
              ? 'Enter your registered email to receive a reset link.'
              : roleTab === 'staff'
                ? 'Programme managers and tutors — sign in with your staff account.'
                : 'Sign in to submit today’s score and check your progress.'}
          </p>

          {!resetMode && (
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-blue-50 p-1" role="tablist" aria-label="Account type">
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'student'}
                onClick={() => setRoleTab('student')}
                className={`rounded-full py-2 text-sm font-bold transition ${roleTab === 'student' ? 'bg-white text-blue-800 shadow-sm' : 'text-slate-500 hover:text-blue-900'}`}
              >
                Student
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'staff'}
                onClick={() => setRoleTab('staff')}
                className={`rounded-full py-2 text-sm font-bold transition ${roleTab === 'staff' ? 'bg-white text-blue-800 shadow-sm' : 'text-slate-500 hover:text-blue-900'}`}
              >
                Staff
              </button>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{message}</span>
            </div>
          )}

          <form onSubmit={resetMode ? handlePasswordReset : handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full rounded-xl border border-slate-300 py-3 pl-11 pr-4 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </div>
            </div>

            {!resetMode && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => setResetMode(true)}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-300 py-3 pl-11 pr-4 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : resetMode
                  ? 'Send Reset Link'
                  : roleTab === 'staff'
                    ? 'Sign in to staff portal'
                    : 'Sign In to Portal'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {resetMode ? (
            <button
              type="button"
              onClick={() => setResetMode(false)}
              className="mt-4 w-full text-center text-sm font-semibold text-blue-700 hover:underline"
            >
              Back to Sign In
            </button>
          ) : (
            roleTab === 'student' ? (
              <p className="mt-6 text-center text-sm text-slate-600">
                New to Giant Strides?{' '}
                <Link href="/register" className="font-bold text-blue-800 hover:underline">
                  Register as a Student
                </Link>
              </p>
            ) : (
              <p className="mt-6 text-center text-sm text-slate-500">
                Staff accounts are created by Giant Strides — use your staff email.
              </p>
            )
          )}
        </div>
      </div>
    </div>
  );
}
