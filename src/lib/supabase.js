// Supabase REST + Auth helpers. Only the Worker calls these; the browser never
// talks to Supabase directly.

export function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function cookie(name, value, request, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

export function authCookies(request, accessToken, refreshToken) {
  return [
    cookie('gs_admin_token', accessToken, request, 3600),
    cookie('gs_admin_refresh', refreshToken, request, 60 * 60 * 24 * 7)
  ];
}

export function clearAuthCookies(request) {
  return [
    cookie('gs_admin_token', '', request, 0),
    cookie('gs_admin_refresh', '', request, 0)
  ];
}

function headers(env, token, extra = {}) {
  return {
    apikey: env.SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...extra
  };
}

export async function supabaseRequest(env, path, { method = 'GET', token = env.SUPABASE_SERVICE_ROLE_KEY, body, extraHeaders = {} } = {}) {
  const response = await fetch(`${env.SUPABASE_URL}${path}`, {
    method,
    headers: headers(env, token, extraHeaders),
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data = null;
  try { data = await response.json(); } catch { /* non-JSON response */ }
  return { status: response.status, ok: response.ok, data, headers: response.headers };
}

export async function verifyTurnstile(env, token, remoteIp) {
  if (!token || typeof token !== 'string') return false;
  const form = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token
  });
  if (remoteIp) form.set('remoteip', remoteIp);
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString()
    });
    const result = await response.json();
    return response.ok && result.success === true;
  } catch (error) {
    console.error('Turnstile verification failed:', error.message);
    return false;
  }
}

export async function signInAdmin(request, env, email, password) {
  return supabaseRequest(env, '/auth/v1/token?grant_type=password', {
    method: 'POST',
    token: env.SUPABASE_ANON_KEY,
    body: { email: String(email || '').trim().toLowerCase(), password: String(password || '') }
  });
}

export async function getAdminSession(request, env) {
  const token = readCookie(request, 'gs_admin_token');
  if (token) {
    const result = await supabaseRequest(env, '/auth/v1/user', { token });
    if (result.ok && result.data?.email) {
      return { user: result.data, cookies: [] };
    }
  }

  const refresh = readCookie(request, 'gs_admin_refresh');
  if (!refresh) return { user: null, cookies: [] };

  const refreshed = await supabaseRequest(env, '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: { refresh_token: refresh }
  });
  if (!refreshed.ok || !refreshed.data?.access_token) {
    return { user: null, cookies: clearAuthCookies(request) };
  }
  const user = await supabaseRequest(env, '/auth/v1/user', { token: refreshed.data.access_token });
  if (!user.ok || !user.data?.email) return { user: null, cookies: clearAuthCookies(request) };
  return {
    user: user.data,
    cookies: authCookies(request, refreshed.data.access_token, refreshed.data.refresh_token)
  };
}

export function isAllowedAdmin(email, adminEmails) {
  if (!email || !adminEmails) return false;
  const allowed = adminEmails.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(String(email).trim().toLowerCase());
}
