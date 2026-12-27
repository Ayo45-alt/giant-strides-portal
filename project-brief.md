# Giant Strides Student Accountability and Programme Management Portal

> **Living document:** This brief can still change. Check with the founder before assuming a requirement is final, and do not build on undecided items.

## Goal
A simple, mobile-first portal for UTME candidates (about 15 to 19). It is not a learning management system. It should cut the Programme Manager's manual work. A student's daily check-in should take under a minute.

## Rules for the agent
- Read this file and `registration-page-brief.md` first. Give a plan before writing code.
- Build one stage at a time. After each, tell me how to test it and wait.
- Ask before deploying, creating cloud resources or deleting data.
- Secrets go in `.dev.vars` (gitignored) and Cloudflare secrets, never in code or git.
- Use clearly fake test data. No real student data until access rules are tested.
- Keep a short README with setup steps, and database changes as migration files.

## Stack
- One Cloudflare Worker: static HTML, CSS, vanilla JavaScript, the API and Cron Triggers
- Supabase: PostgreSQL, Auth, private Storage
- Resend for email, also set as Supabase's custom SMTP (needs a verified domain)
- Royal blue (#4169E1), yellow (#FFD100), white
- **Design revision:** Keep the original Giant Strides logo unchanged, but use a restrained website theme: deep navy `#173B72`, warm gold `#E5AD24`, soft grey `#F5F7FA`, white `#FFFFFF`, and muted slate `#526174`.

## Roles
`student`, `manager`, `tutor`, `super_admin`. Include all four in the schema. Build screens for student and manager only for now; super_admin uses the manager screens.

## Data model (starting point, improve if needed)
- cohorts: name, start and end dates, daily deadline, reminder times
- profiles: auth user, role, full name, phone
- registrations: as in the registration brief
- students: profile, cohort, registration, student code, active flag
- subjects
- submissions: student, subject, practice date, score, total questions, minutes (optional), source, screenshot path, late flag, review status
- classes: cohort, title, subject, start, end, meeting link
- assessments and assessment_results
- subscriptions: student, plan, start, expiry, status (pending, active, due, grace, suspended)
- notifications: recipient, type, sent time, delivery status
- audit_log: who changed what and when

## Rules
- Percentage is calculated, not typed. Score cannot exceed total.
- One submission per student, subject and date.
- "Missed" is worked out from the absence of a submission, not stored.
- All dates and deadlines use Africa/Lagos. Cron runs in UTC.
- Row Level Security on every table. Students read only their own records and cannot edit submissions. Corrections are made by the manager and logged.

## Working defaults (may change)
- One subject submission counts for the day
- Deadline 11:59pm; late accepted until noon next day and marked late
- Screenshot required; compress on the phone before upload
- Login with a 6-digit code sent by email (works better than links inside in-app browsers)

## Pages
Student: register, login, dashboard (today's status, streak, average, next class), submit score, history.
Manager: registrations (approve, mark paid), today (submitted and pending), students and each student's record, review screenshots, classes and mocks, CSV export.

## Stages
1. Registration page and admin list (`registration-page-brief.md`)
2. Login, roles, approval (creates the student account)
3. Score submission, student dashboard, history
4. Manager dashboard
5. Class and mock schedule
6. Email reminders: 6pm and 9pm for missing scores, class reminders, alert after 2 missed days. Log every send and never send the same reminder twice.
7. Subscriptions and Paystack (verify the webhook signature; enforce suspension in the server and database, not only the screen)
8. Mock results, reports, attendance, parent reports, tutor screens, leaderboard

## Not decided yet (do not build on guesses)
- Manual or automatic renewal
- Grace period: 3, 5 or 7 days
- Separate portal or part of the website or app
- WhatsApp reminders (later)

## Stage 3 and 4 done when
- A test student submits a score with a screenshot in under a minute on a phone
- The manager sees who has and has not submitted
- One student cannot read another's records or screenshots, even by calling the API directly
