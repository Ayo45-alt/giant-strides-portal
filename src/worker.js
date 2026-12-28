import { validateRegistration, STATUSES } from './lib/validation.js';
import { validateInterest } from './lib/interest-validation.js';
import { supabaseRequest, verifyTurnstile, signInAdmin, getAdminSession, clearAuthCookies, authCookies, isAllowedAdmin } from './lib/supabase.js';
import { toCsv, toInterestCsv } from './lib/csv.js';

const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function withCookies(response, cookies) {
  for (const value of cookies || []) response.headers.append('Set-Cookie', value);
  return response;
}

async function requireAdmin(request, env) {
  const session = await getAdminSession(request, env);
  if (!session.user) {
    return { response: json({ error: 'Please sign in.' }, 401), cookies: session.cookies };
  }
  if (!isAllowedAdmin(session.user.email, env.ADMIN_EMAILS)) {
    return { response: json({ error: 'This email is not on the admin allowlist.' }, 403) };
  }
  return { email: session.user.email, cookies: session.cookies };
}

async function loadRegistrations(env, { q = '', status = '' } = {}) {
  const result = await supabaseRequest(env, '/rest/v1/registrations?select=*&order=created_at.desc&limit=2000');
  if (!result.ok) return { error: 'Could not load registrations.', status: 502 };
  let rows = Array.isArray(result.data) ? result.data : [];
  if (status && STATUSES.includes(status)) rows = rows.filter(r => r.status === status);
  const needle = String(q || '').trim().toLowerCase();
  if (needle) {
    rows = rows.filter(r => [
      r.student_full_name, r.student_phone, r.student_email,
      r.guardian_full_name, r.guardian_phone, r.secondary_school,
      r.intended_course, r.state_of_residence
    ].some(v => String(v || '').toLowerCase().includes(needle)));
  }
  return { rows };
}

async function loadInterestLeads(env, { q = '' } = {}) {
  const result = await supabaseRequest(env, '/rest/v1/interest_leads?select=*&order=created_at.desc&limit=5000');
  if (!result.ok) return { error: 'Could not load interest leads.', status: 502 };
  let rows = Array.isArray(result.data) ? result.data : [];
  const needle = String(q || '').trim().toLowerCase();
  if (needle) {
    rows = rows.filter(row => [
      row.full_name, row.email, row.phone, row.location, row.last_school,
      row.payment_option, row.ready_january, row.completed_by
    ].some(value => String(value || '').toLowerCase().includes(needle)));
  }
  return { rows };
}

async function serveAsset(request, env, pathname) {
  const pageMap = {
    '/': '/portal.html',
    '/register': '/index.html',
    '/register/form': '/register.html',
    '/portal': '/portal.html',
    '/enrollment': '/enrollment.html',
    '/register/admin': '/admin.html',
    '/register/admin/registration': '/admin-detail.html',
    '/admin': '/admin.html',
    '/admin/registration': '/admin-detail.html',
    '/admin-detail': '/admin-detail.html',
    '/privacy': '/privacy.html'
  };
  const registrationPageMatch = pathname.match(/^\/(?:register\/)?admin\/registration\/([0-9a-f-]{36})$/i);
  const target = registrationPageMatch
    ? `/admin-detail.html?id=${encodeURIComponent(registrationPageMatch[1])}`
    : (pageMap[pathname] || pathname);
  const assetRequest = target === pathname
    ? request
    : new Request(new URL(target, request.url), request);
  const response = await env.ASSETS.fetch(assetRequest);
  if (response.status === 404 && !pathname.includes('.')) {
    return new Response('Not found', { status: 404, headers: BASE_HEADERS });
  }
  return response;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    if ((pathname === '/admin' || pathname.startsWith('/admin/registration')) && (method === 'GET' || method === 'HEAD')) {
      const target = new URL(`/register${pathname}`, url);
      target.search = url.search;
      return Response.redirect(target.toString(), 302);
    }

    if (pathname === '/form' && (method === 'GET' || method === 'HEAD')) {
      const target = new URL('/register/form', url);
      target.search = url.search;
      return Response.redirect(target.toString(), 302);
    }

    if (pathname === '/api/page-view' && method === 'POST') {
      const allowedPaths = ['/', '/register', '/register/form', '/form', '/portal', '/enrollment'];
      let body;
      try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }

      const path = typeof body.path === 'string' ? body.path : '';
      const userAgent = request.headers.get('User-Agent') || '';
      const isBot = /(bot|crawler|spider|headless|preview|monitor|pingdom|uptimerobot|facebookexternalhit|whatsapp)/i.test(userAgent);
      if (!allowedPaths.includes(path) || isBot) return new Response(null, { status: 204 });

      const cleanShort = (value, max = 200) => {
        if (typeof value !== 'string') return null;
        const trimmed = value.trim().slice(0, max);
        return trimmed || null;
      };

      let referrer = null;
      if (typeof body.referrer === 'string' && body.referrer.trim()) {
        try {
          const ref = new URL(body.referrer);
          referrer = `${ref.origin}${ref.pathname}`.slice(0, 300);
        } catch { referrer = null; }
      }

      const countryRaw = (request.headers.get('CF-IPCountry') || '').toUpperCase();
      const country = /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : null;
      const device_type = /ipad|tablet/i.test(userAgent) ? 'tablet'
        : /mobile|android.*mobile|iphone|ipod/i.test(userAgent) ? 'mobile'
        : userAgent ? 'desktop' : 'unknown';

      try {
        const result = await supabaseRequest(env, '/rest/v1/page_views', {
          method: 'POST',
          body: {
            path,
            referrer,
            utm_source: cleanShort(body.utm_source),
            utm_campaign: cleanShort(body.utm_campaign),
            country,
            device_type
          },
          extraHeaders: { Prefer: 'return=minimal' }
        });
        if (!result.ok) console.error('Page view insert failed:', result.status, result.data?.code || 'unknown error');
      } catch (error) {
        console.error('Page view insert failed:', error.message);
      }
      return new Response(null, { status: 204 });
    }

    if (pathname === '/api/config' && method === 'GET') {
      return json({
        turnstileSiteKey: env.TURNSTILE_SITE_KEY || '',
        whatsappLink: env.WHATSAPP_LINK || '',
        metaPixelId: env.META_PIXEL_ID || ''
      });
    }

    if (pathname === '/api/admin/password-reset' && method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
      const token = typeof body.accessToken === 'string' ? body.accessToken : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!token || password.length < 10 || password.length > 128) {
        return json({ error: 'Use a password between 10 and 128 characters.' }, 400);
      }
      const updated = await supabaseRequest(env, '/auth/v1/user', {
        method: 'PUT',
        token,
        body: { password }
      });
      if (!updated.ok) return json({ error: 'This reset link is invalid or has expired. Request a new one.' }, 400);
      return json({ ok: true });
    }

    if (pathname === '/api/registrations' && method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }

      const validation = validateRegistration(body);
      if (!validation.ok) {
        return json({ error: 'Please check the highlighted fields.', errors: validation.errors }, 400);
      }

      const turnstileOk = await verifyTurnstile(env, body.turnstileToken, request.headers.get('CF-Connecting-IP'));
      if (!turnstileOk) {
        return json({ error: 'Robot check failed. Please refresh the page and try again.' }, 400);
      }

      const result = await supabaseRequest(env, '/rest/v1/registrations', {
        method: 'POST',
        body: validation.data,
        extraHeaders: { Prefer: 'return=representation' }
      });
      if (result.ok) {
        const registration = Array.isArray(result.data) ? result.data[0] : result.data;
        return json({ ok: true, registrationId: registration?.id || null }, 201);
      }

      const pgCode = result.data?.code;
      if (result.status === 409 || pgCode === '23505') {
        return json({
          error: 'This registration has already been submitted with the same student name and phone number. Please contact our programme team if you need to make a correction.'
        }, 409);
      }
      console.error('Registration insert failed:', result.status, pgCode || 'unknown error');
      return json({ error: 'We could not save your details right now. Please try again.' }, 502);
    }

    if (pathname === '/api/interests' && method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }

      const validation = validateInterest(body);
      if (!validation.ok) {
        return json({ error: 'Please check the highlighted fields.', errors: validation.errors }, 400);
      }

      const turnstileOk = await verifyTurnstile(env, body.turnstileToken, request.headers.get('CF-Connecting-IP'));
      if (!turnstileOk) {
        return json({ error: 'Robot check failed. Please refresh the page and try again.' }, 400);
      }

      const result = await supabaseRequest(env, '/rest/v1/interest_leads', {
        method: 'POST',
        body: validation.data,
        extraHeaders: { Prefer: 'return=representation' }
      });
      if (result.ok) {
        const lead = Array.isArray(result.data) ? result.data[0] : result.data;
        return json({ ok: true, leadId: lead?.id || null }, 201);
      }

      const pgCode = result.data?.code;
      if (result.status === 409 || pgCode === '23505') {
        return json({
          error: 'This phone number has already been registered for updates. Please use the WhatsApp group button if you still need to join.'
        }, 409);
      }
      console.error('Interest insert failed:', result.status, pgCode || 'unknown error');
      return json({ error: 'We could not save your details right now. Please try again.' }, 502);
    }

    if (pathname === '/api/admin/login' && method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
      let result;
      try {
        result = await signInAdmin(request, env, body.email, body.password);
      } catch (error) {
        console.error('Admin sign-in request failed:', error.message);
        return json({ error: 'We could not sign you in right now. Please try again.' }, 502);
      }
      if (!result.ok || !result.data?.access_token) {
        return json({ error: 'Incorrect email or password.' }, 401);
      }
      if (!isAllowedAdmin(result.data.user?.email, env.ADMIN_EMAILS)) {
        return json({ error: 'This email is not on the admin allowlist.' }, 403);
      }
      return withCookies(
        json({ email: result.data.user.email }),
        authCookies(request, result.data.access_token, result.data.refresh_token)
      );
    }

    if (pathname === '/api/admin/logout' && method === 'POST') {
      return withCookies(json({ ok: true }), clearAuthCookies(request));
    }

    if (pathname === '/api/admin/me' && method === 'GET') {
      const admin = await requireAdmin(request, env);
      if (admin.response) return withCookies(admin.response, admin.cookies);
      return withCookies(json({ email: admin.email }), admin.cookies);
    }

    if (pathname.startsWith('/api/admin/')) {
      const admin = await requireAdmin(request, env);
      if (admin.response) return withCookies(admin.response, admin.cookies);

      if (pathname === '/api/admin/page-views' && method === 'GET') {
        const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const result = await supabaseRequest(env, `/rest/v1/page_views?select=*&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=10000`);
        if (!result.ok) return json({ error: 'Could not load website visits.' }, 502);
        const rows = Array.isArray(result.data) ? result.data : [];
        const todayUtc = new Date().toISOString().slice(0, 10);
        const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const byPath = {};
        const bySource = {};
        let today = 0;
        let last7 = 0;
        for (const row of rows) {
          if (row.created_at?.startsWith(todayUtc)) today += 1;
          if (new Date(row.created_at).getTime() >= weekAgo) last7 += 1;
          byPath[row.path || '(unknown)'] = (byPath[row.path || '(unknown)'] || 0) + 1;
          let source = row.utm_source || '';
          if (!source && row.referrer) {
            try { source = new URL(row.referrer).hostname; } catch { source = ''; }
          }
          const key = source || 'Direct / WhatsApp / unknown';
          bySource[key] = (bySource[key] || 0) + 1;
        }
        const sorted = (obj) => Object.entries(obj).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
        return withCookies(json({
          total30: rows.length,
          today,
          last7,
          byPath: sorted(byPath),
          bySource: sorted(bySource),
          recent: rows.slice(0, 100)
        }), admin.cookies);
      }

      if (pathname === '/api/admin/interests' && method === 'GET') {
        const loaded = await loadInterestLeads(env, { q: url.searchParams.get('q') || '' });
        if (loaded.error) return json({ error: loaded.error }, loaded.status);
        return withCookies(json({ rows: loaded.rows, total: loaded.rows.length }), admin.cookies);
      }

      if (pathname === '/api/admin/interests.csv' && method === 'GET') {
        const loaded = await loadInterestLeads(env, { q: url.searchParams.get('q') || '' });
        if (loaded.error) return json({ error: loaded.error }, loaded.status);
        return withCookies(new Response(toInterestCsv(loaded.rows), {
          status: 200,
          headers: {
            ...BASE_HEADERS,
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="interest-leads.csv"',
            'Cache-Control': 'no-store'
          }
        }), admin.cookies);
      }

      const interestMatch = pathname.match(/^\/api\/admin\/interests\/([0-9a-f-]{36})$/i);
      if (interestMatch && method === 'DELETE') {
        const deleted = await supabaseRequest(env, `/rest/v1/interest_leads?id=eq.${interestMatch[1]}`, {
          method: 'DELETE',
          extraHeaders: { Prefer: 'return=representation' }
        });
        if (!deleted.ok) return json({ error: 'Could not delete interest lead.' }, 502);
        const row = Array.isArray(deleted.data) ? deleted.data[0] : null;
        if (!row) return json({ error: 'Interest lead not found.' }, 404);

        await supabaseRequest(env, '/rest/v1/audit_log', {
          method: 'POST',
          body: {
            actor_email: admin.email,
            action: 'delete',
            table_name: 'interest_leads',
            record_id: interestMatch[1],
            details: { full_name: row.full_name, phone: row.phone }
          }
        });
        return withCookies(json({ ok: true }), admin.cookies);
      }

      if (pathname === '/api/admin/registrations' && method === 'GET') {
        const loaded = await loadRegistrations(env, {
          q: url.searchParams.get('q') || '',
          status: url.searchParams.get('status') || ''
        });
        if (loaded.error) return json({ error: loaded.error }, loaded.status);
        return withCookies(json({ rows: loaded.rows, total: loaded.rows.length }), admin.cookies);
      }

      if (pathname === '/api/admin/registrations.csv' && method === 'GET') {
        const loaded = await loadRegistrations(env, {
          q: url.searchParams.get('q') || '',
          status: url.searchParams.get('status') || ''
        });
        if (loaded.error) return json({ error: loaded.error }, loaded.status);
        return withCookies(new Response(toCsv(loaded.rows), {
          status: 200,
          headers: {
            ...BASE_HEADERS,
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="registrations.csv"',
            'Cache-Control': 'no-store'
          }
        }), admin.cookies);
      }

      const match = pathname.match(/^\/api\/admin\/registrations\/([0-9a-f-]{36})$/i);
      if (match && method === 'GET') {
        const loaded = await supabaseRequest(env, `/rest/v1/registrations?id=eq.${match[1]}&limit=1`);
        const row = Array.isArray(loaded.data) ? loaded.data[0] : null;
        if (!loaded.ok) return json({ error: 'Could not load registration.' }, 502);
        if (!row) return json({ error: 'Registration not found.' }, 404);
        return withCookies(json({ row }), admin.cookies);
      }
      if (match && method === 'PATCH') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
        const status = body.status;
        if (!STATUSES.includes(status)) return json({ error: 'Invalid status.' }, 400);

        const existing = await supabaseRequest(env, `/rest/v1/registrations?id=eq.${match[1]}&select=status`);
        const previous = Array.isArray(existing.data) ? existing.data[0]?.status : null;
        if (!previous) return json({ error: 'Registration not found.' }, 404);

        const updated = await supabaseRequest(env, `/rest/v1/registrations?id=eq.${match[1]}`, {
          method: 'PATCH',
          body: { status },
          extraHeaders: { Prefer: 'return=representation' }
        });
        if (!updated.ok) return json({ error: 'Could not update status.' }, 502);
        const row = Array.isArray(updated.data) ? updated.data[0] : null;
        if (!row) return json({ error: 'Registration not found.' }, 404);

        await supabaseRequest(env, '/rest/v1/audit_log', {
          method: 'POST',
          body: {
            actor_email: admin.email,
            action: 'status_change',
            table_name: 'registrations',
            record_id: match[1],
            details: { from: previous, to: status }
          }
        });
        return withCookies(json({ row }), admin.cookies);
      }
      if (match && method === 'DELETE') {
        const deleted = await supabaseRequest(env, `/rest/v1/registrations?id=eq.${match[1]}`, {
          method: 'DELETE',
          extraHeaders: { Prefer: 'return=representation' }
        });
        if (!deleted.ok) return json({ error: 'Could not delete registration.' }, 502);
        const row = Array.isArray(deleted.data) ? deleted.data[0] : null;
        if (!row) return json({ error: 'Registration not found.' }, 404);

        await supabaseRequest(env, '/rest/v1/audit_log', {
          method: 'POST',
          body: {
            actor_email: admin.email,
            action: 'delete',
            table_name: 'registrations',
            record_id: match[1],
            details: { student_full_name: row.student_full_name, student_phone: row.student_phone }
          }
        });
        return withCookies(json({ ok: true }), admin.cookies);
      }

      return json({ error: 'Not found.' }, 404);
    }

    const whatsappMatch = pathname.match(/^\/api\/registrations\/([0-9a-f-]{36})\/whatsapp-click$/i);
    if (whatsappMatch && method === 'POST') {
      const updated = await supabaseRequest(env, `/rest/v1/registrations?id=eq.${whatsappMatch[1]}`, {
        method: 'PATCH',
        body: { whatsapp_joined_at: new Date().toISOString() },
        extraHeaders: { Prefer: 'return=minimal' }
      });
      if (!updated.ok) return json({ error: 'Could not record the click.' }, 502);
      return json({ ok: true });
    }

    const interestWhatsappMatch = pathname.match(/^\/api\/interests\/([0-9a-f-]{36})\/whatsapp-click$/i);
    if (interestWhatsappMatch && method === 'POST') {
      const updated = await supabaseRequest(env, `/rest/v1/interest_leads?id=eq.${interestWhatsappMatch[1]}`, {
        method: 'PATCH',
        body: { whatsapp_joined_at: new Date().toISOString() },
        extraHeaders: { Prefer: 'return=minimal' }
      });
      if (!updated.ok) return json({ error: 'Could not record the click.' }, 502);
      return json({ ok: true });
    }

    return serveAsset(request, env, pathname);
  }
};
