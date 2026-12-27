# Build brief: UTME Success Bootcamp 2027 registration page

> **Living document:** This brief can still change. Check with the founder before assuming a requirement is final.

## Goal
A public registration page for Giant Strides Online School, to be used in paid ads from Monday 28 December 2026. This is stage 1 of the student portal described in `project-brief.md`. In this stage, build only what is listed here.

## How to work
- Start with a short plan, then build in the order under "Build order". Stop after each step and tell me how to test it.
- Ask me before deploying, creating cloud resources or running anything that deletes data.
- Never put secrets in the code or in git. Use `.dev.vars` locally (gitignored) and Cloudflare secrets in production. Tell me which keys to add; I will add them.
- Do not add frameworks or features I did not ask for.

## Stack
- One Cloudflare Worker serving static HTML, CSS and vanilla JavaScript (static assets) and the API
- Supabase (PostgreSQL, plus Auth for the admin)
- Cloudflare Turnstile for spam protection

## Design
- Mobile first. Most visitors come from Facebook and Instagram on Android phones, inside the in-app browser.
- **Design revision:** Keep the original Giant Strides logo unchanged. Use deep navy `#173B72`, warm gold `#E5AD24`, soft grey `#F5F7FA`, white `#FFFFFF`, and muted slate `#526174` for the website theme.
- Fast: no heavy libraries or large images
- Split the form into the 5 sections below, with a progress indicator and Next/Back. Keep answers if the page reloads (sessionStorage, cleared after success).
- Logo: use a placeholder at `public/logo.png`

## Page intro
Title: UTME Success Bootcamp 2027

"Are you preparing for the 2027 UTME? Don't prepare alone. Join our structured three-month preparation programme designed to help candidates build consistency, improve their performance and prepare confidently for the examination."

What the programme offers:
- Daily CBT practice and score submission
- Weekly online teaching sessions
- Weekly mock examinations
- Continuous monitoring of students' performance
- Identification of subject weaknesses and learning gaps
- Structured revision and examination preparation
- Student accountability and progress tracking

Duration: January to March 2027
Fees: ₦20,000 monthly, or ₦57,000 for all three months
Note: "Complete this form to register your interest. Our programme team will contact you with further information about payment and onboarding."

## Fields
All required unless marked optional.

**1. Student information**
- Full name
- Phone number
- Email address
- Date of birth
- Gender (optional): Male, Female
- State of residence (dropdown: 36 states and FCT)
- Current or most recent secondary school
- Educational status: SS3 Student, Recently Graduated, Awaiting Results, Other

**2. Parent/guardian**
- Full name
- Phone number
- Email address (optional)
- Relationship: Father, Mother, Guardian, Other

**3. UTME preparation**
- First time writing UTME? Yes, No
- Intended course
- Preferred university or institution
- Four UTME subjects
- Most challenging subject(s), checkboxes: English Language, Mathematics, Biology, Chemistry, Physics, Economics, Government, Literature, Other
- Target UTME score (number, 0 to 400)
- Biggest challenge with UTME preparation (long text)
- Do you practise on a CBT platform? Yes regularly, Occasionally, No

**4. Programme and payment**
- Payment option: Monthly ₦20,000; Full three months ₦57,000; I would like to make further enquiries
- How did you hear about us? Facebook, Instagram, WhatsApp, LinkedIn, Referral, Other
- Devices (checkboxes): Smartphone, Tablet, Laptop, Desktop Computer, More than one device
- Reliable internet? Yes, Sometimes, No

**5. Consent** (all four must be ticked)
- I understand that this is a three-month UTME preparation programme.
- I understand that completing this form does not automatically confirm my enrolment.
- I agree to receive programme updates and registration information through WhatsApp or email.
- If I am registering a minor, I confirm that I am the parent or authorised guardian.

## Success screen
"Thank you for registering for the Giant Strides Online School UTME Success Bootcamp 2027! Your registration details have been received successfully. Our programme team will contact you with further information on payment, enrolment and onboarding."

"To receive programme updates and interact with our enrolment team, kindly join our General Enquiries WhatsApp Group."

Button: join link from the `WHATSAPP_LINK` setting.

"Access to the Registered Students WhatsApp Group and the Student Accountability Portal will be provided after payment verification."

## Data and security
- One `registrations` table with a `cohort` column (default `utme-2027`), `status` (new, contacted, paid), `created_at`, `consented_at`, and UTM source and campaign from the URL.
- Row Level Security ON with no public policies. The browser never talks to Supabase for registrations. The Worker validates every field server-side, verifies Turnstile, then inserts with the service role key.
- Normalise Nigerian phone numbers to +234 format.
- Block duplicates on cohort + student phone + lowercased name, with a friendly message.
- Disable the submit button while sending. On failure, keep the answers and show a retry message.
- A short privacy notice page: what is collected, why, who sees it, how long it is kept, how to ask for deletion. Mark it DRAFT for the founder to approve.

## Admin page (`/admin`)
- Supabase Auth email and password. Public sign-up disabled.
- The API checks the session AND that the email is in an `ADMIN_EMAILS` allowlist.
- List, search, filter by status, change status, total count
- CSV export that opens in Excel, with cells starting with = + - @ escaped
- Escape all submitted text when displaying it

## Ads tracking
- Meta Pixel ID from a `META_PIXEL_ID` setting; skip the pixel if empty
- `PageView` on load, `Lead` only after a successful save
- Send no personal details to Meta

## Build order
1. Database migration SQL
2. Form page and validation
3. Submit API with Turnstile
4. Success screen
5. Admin page and export
6. Privacy notice and pixel
7. Deploy, then test

## Done when
- A full submission from a real Android phone, opened from inside Instagram or Facebook, appears in the admin page
- Missing consent, bad phone numbers and duplicates are rejected by the server, not only the browser
- The public anon key cannot read or insert registrations
- The CSV opens correctly in Excel
- Test records are deleted before the ads start (ask me first)
