/**
 * Migrates all portal data from SOURCE Supabase to DEST (Client) Supabase
 * while preserving existing DEST records (registrations, interest_leads, audit_log, auth.users).
 *
 * Prerequisite: Run `supabase/migrations/001_initial_schema.sql` on DEST first.
 */

const SRC_URL = process.env.SRC_URL || 'https://neuvcdfbvgswxeozrioa.supabase.co';
const SRC_KEY = process.env.SRC_KEY;
const DST_URL = process.env.DST_URL || 'https://fwsukbzbaxmajgqjylrd.supabase.co';
const DST_KEY = process.env.DST_KEY;

if (!SRC_KEY || !DST_KEY) {
  console.error('Missing SRC_KEY or DST_KEY environment variables.');
  process.exit(1);
}

async function api(baseUrl, key, path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(`${options.method || 'GET'} ${path} failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

async function main() {
  // 0. Verify DEST schema exists
  const spec = await api(DST_URL, DST_KEY, '/rest/v1/');
  const dstTables = Object.keys(spec.definitions || {});
  if (!dstTables.includes('students') || !dstTables.includes('cohorts')) {
    console.error(
      'DEST database does not have the portal schema yet.\n' +
        'Please run supabase/migrations/001_initial_schema.sql in the client Supabase SQL Editor first, then re-run this script.'
    );
    process.exit(1);
  }

  // 1. Fetch source data
  const [srcUsersRes, srcProfiles, srcCohorts, srcSubjects, srcStudents, srcSubs, srcPayments, srcAudit] =
    await Promise.all([
      api(SRC_URL, SRC_KEY, '/auth/v1/admin/users?page=1&per_page=200'),
      api(SRC_URL, SRC_KEY, '/rest/v1/profiles?select=*'),
      api(SRC_URL, SRC_KEY, '/rest/v1/cohorts?select=*'),
      api(SRC_URL, SRC_KEY, '/rest/v1/subjects?select=*'),
      api(SRC_URL, SRC_KEY, '/rest/v1/students?select=*'),
      api(SRC_URL, SRC_KEY, '/rest/v1/subscriptions?select=*'),
      api(SRC_URL, SRC_KEY, '/rest/v1/payments?select=*'),
      api(SRC_URL, SRC_KEY, '/rest/v1/audit_logs?select=*'),
    ]);

  const srcUsers = srcUsersRes.users || [];
  const dstUsersRes = await api(DST_URL, DST_KEY, '/auth/v1/admin/users?page=1&per_page=200');
  const dstUsers = dstUsersRes.users || [];

  // Map email -> dst user id
  const userIdMap = new Map();
  for (const du of dstUsers) {
    if (du.email) userIdMap.set(du.email.toLowerCase(), du.id);
  }

  // 2. Migrate auth.users (remap old user_id -> new user_id)
  const oldToNewUserId = new Map();
  for (const su of srcUsers) {
    const email = (su.email || '').toLowerCase();
    if (!email) continue;
    if (userIdMap.has(email)) {
      oldToNewUserId.set(su.id, userIdMap.get(email));
      console.log(`Auth user exists in DEST: ${email}`);
    } else {
      const created = await api(DST_URL, DST_KEY, '/auth/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          id: su.id,
          email: su.email,
          email_confirm: true,
          password: `TempGS-${Math.random().toString(36).slice(2, 10)}!`,
          user_metadata: su.user_metadata || {},
        }),
      });
      const newId = created.id || created.user?.id || su.id;
      oldToNewUserId.set(su.id, newId);
      console.log(`Migrated auth user: ${email} (${su.id} -> ${newId})`);
    }
  }

  // 3. Ensure existing DEST auth users (like giantstridesonlineschool1@gmail.com) have a profile
  for (const du of dstUsers) {
    await api(DST_URL, DST_KEY, '/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        id: du.id,
        full_name: du.user_metadata?.full_name || 'Giant Strides Founder',
        email: du.email,
        role: 'super_admin',
      }),
    });
  }

  // 4. Upsert profiles from SOURCE
  for (const p of srcProfiles) {
    const mappedId = oldToNewUserId.get(p.id) || p.id;
    await api(DST_URL, DST_KEY, '/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ ...p, id: mappedId }),
    });
  }
  console.log(`Migrated ${srcProfiles.length} profiles.`);

  // 5. Upsert cohorts (avoid duplicating default seeded cohort)
  const dstCohorts = await api(DST_URL, DST_KEY, '/rest/v1/cohorts?select=*');
  const cohortIdMap = new Map();
  for (const c of srcCohorts) {
    const existing = dstCohorts.find((dc) => dc.name === c.name);
    if (existing) {
      cohortIdMap.set(c.id, existing.id);
    } else {
      await api(DST_URL, DST_KEY, '/rest/v1/cohorts?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(c),
      });
      cohortIdMap.set(c.id, c.id);
    }
  }
  console.log(`Synced ${srcCohorts.length} cohorts.`);

  // 6. Sync subjects
  const dstSubjects = await api(DST_URL, DST_KEY, '/rest/v1/subjects?select=*');
  const subjectIdMap = new Map();
  for (const s of srcSubjects) {
    const mappedCohort = cohortIdMap.get(s.cohort_id) || s.cohort_id;
    const existing = dstSubjects.find((ds) => ds.name === s.name && ds.cohort_id === mappedCohort);
    if (existing) {
      subjectIdMap.set(s.id, existing.id);
    } else {
      await api(DST_URL, DST_KEY, '/rest/v1/subjects?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ ...s, cohort_id: mappedCohort }),
      });
      subjectIdMap.set(s.id, s.id);
    }
  }
  console.log(`Synced ${srcSubjects.length} subjects.`);

  // 7. Migrate students
  for (const st of srcStudents) {
    await api(DST_URL, DST_KEY, '/rest/v1/students?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        ...st,
        user_id: oldToNewUserId.get(st.user_id) || st.user_id,
        cohort_id: cohortIdMap.get(st.cohort_id) || st.cohort_id,
      }),
    });
  }
  console.log(`Migrated ${srcStudents.length} students.`);

  // 8. Migrate subscriptions
  for (const sub of srcSubs) {
    await api(DST_URL, DST_KEY, '/rest/v1/subscriptions?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(sub),
    });
  }
  console.log(`Migrated ${srcSubs.length} subscriptions.`);

  // 9. Migrate payments
  for (const pay of srcPayments) {
    await api(DST_URL, DST_KEY, '/rest/v1/payments?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(pay),
    });
  }
  console.log(`Migrated ${srcPayments.length} payments.`);

  // 10. Migrate audit_logs
  for (const log of srcAudit) {
    await api(DST_URL, DST_KEY, '/rest/v1/audit_logs?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        ...log,
        actor_id: log.actor_id ? oldToNewUserId.get(log.actor_id) || log.actor_id : null,
      }),
    });
  }
  console.log(`Migrated ${srcAudit.length} audit_logs.`);

  console.log('MIGRATION COMPLETE!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
