'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!isSupabaseConfigured()) {
        if (active) {
          setError('Supabase is not configured yet.');
          setChecking(false);
        }
        return;
      }
      const urlError = new URLSearchParams(window.location.search).get('error');
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (urlError) setError(urlError);
      else if (!data.user) setError('This reset link is invalid or has expired. Please request a new one.');
      else setHasSession(true);
      setChecking(false);
    };
    run();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;
      setMessage('Your password has been updated. You can now sign in.');
      setPassword('');
      setConfirm('');
      setTimeout(() => router.push('/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-[18px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <Link href="/login" className="mb-5 inline-block text-sm font-bold text-slate-500 hover:text-blue-900">
            ← Back to login
          </Link>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Giant Strides Online School" className="mb-4 h-11 w-auto" />
          <h1 className="text-2xl font-extrabold text-slate-900">Set a New Password</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter a new password for your account.
          </p>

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

          {checking ? (
            <p className="mt-6 text-sm text-slate-500">Checking your reset link...</p>
          ) : hasSession ? (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">New password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full rounded-xl border border-slate-300 py-3 px-4 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">Confirm password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-slate-300 py-3 px-4 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#002CFF] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0033E0] disabled:opacity-60"
              >
                {loading ? 'Please wait...' : 'Update Password'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <Link
              href="/login"
              className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#002CFF] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0033E0]"
            >
              Request a new reset link
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
