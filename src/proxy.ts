import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Supabase can fall back to the Site URL and append ?code=... to it.
// Forward that code to the auth callback so the recovery flow still works.
export function proxy(request: NextRequest) {
  const { nextUrl } = request;
  const hasCode = nextUrl.searchParams.has('code');
  const hasTokenHash = nextUrl.searchParams.has('token_hash');
  const isEntry = nextUrl.pathname === '/' || nextUrl.pathname === '/login';

  if (isEntry && (hasCode || hasTokenHash)) {
    const target = new URL('/auth/callback', nextUrl.origin);
    const code = nextUrl.searchParams.get('code');
    const tokenHash = nextUrl.searchParams.get('token_hash');
    const type = nextUrl.searchParams.get('type');
    if (code) target.searchParams.set('code', code);
    if (tokenHash) target.searchParams.set('token_hash', tokenHash);
    if (type) target.searchParams.set('type', type);
    target.searchParams.set('next', '/reset-password');
    return NextResponse.redirect(target);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login'],
};
