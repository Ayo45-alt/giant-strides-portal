// Creates a local-only Supabase Auth admin user (public sign-up stays disabled).
// Usage (PowerShell):
//   $env:ADMIN_PASSWORD = 'FakeLocalPassword!2027'
//   npm run admin:create-local -- admin@example.test
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

function loadDevVars() {
  const out = {};
  for (const line of readFileSync('.dev.vars', 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

const vars = loadDevVars();
const email = (process.argv[2] || (vars.ADMIN_EMAILS || '').split(',')[0] || '').trim().toLowerCase();
if (!email) throw new Error('Pass an admin email or set ADMIN_EMAILS in .dev.vars.');

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question('Local admin password (use an obviously fake test password): ');
  rl.close();
}
if (!password || password.length < 8) throw new Error('Password must be at least 8 characters.');

const response = await fetch(`${vars.SUPABASE_URL}/auth/v1/admin/users`, {
  method: 'POST',
  headers: {
    apikey: vars.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${vars.SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ email, password, email_confirm: true })
});

const data = await response.json();
if (!response.ok) {
  console.error('Could not create local admin:', response.status, data.msg || data.error || data);
  process.exitCode = 1;
} else {
  console.log(`Local admin ready: ${data.email || email}`);
  console.log('Sign in at http://127.0.0.1:8787/admin');
}
