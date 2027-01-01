import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const requestedNext = searchParams.get('next');
  const next =
    requestedNext && requestedNext.startsWith('/') ? requestedNext : '/reset-password';

  const supabase = await createServerSupabaseClient();

  let errorMessage: string | null = null;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) errorMessage = error.message;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) errorMessage = error.message;
  } else {
    errorMessage = 'This reset link is incomplete or has expired.';
  }

  if (errorMessage) {
    const failure = new URL('/reset-password', origin);
    failure.searchParams.set('error', errorMessage);
    return NextResponse.redirect(failure);
  }

  return NextResponse.redirect(new URL(next, origin));
}
