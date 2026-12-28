// Server-side validation for the short /register interest form.
// Client-side checks in public/register.js mirror these rules for speed only;
// the Worker always re-validates every field before writing to Supabase.

export function normaliseNgPhone(input) {
  if (typeof input !== 'string') return null;
  let cleaned = input.replace(/[\s\-().]/g, '');
  let national = null;
  if (cleaned.startsWith('+234')) national = cleaned.slice(4);
  else if (cleaned.startsWith('234')) national = cleaned.slice(3);
  else if (cleaned.startsWith('0')) national = cleaned.slice(1);
  else if (/^[789]\d{9}$/.test(cleaned)) national = cleaned;
  if (!national || !/^[789]\d{9}$/.test(national)) return null;
  return '+234' + national;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value, min, max) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

function oneOf(value, list) {
  return typeof value === 'string' && list.includes(value) ? value : null;
}

export const PAYMENT_OPTIONS = ['monthly_15000', 'full_40000', 'enquire'];
export const READY_JANUARY = ['yes', 'need_information', 'still_considering'];
export const COMPLETED_BY = ['Student', 'Parent', 'Guardian'];

export function validateInterest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: { _form: 'Invalid submission.' } };
  }
  const errors = {};
  const fail = (field, message) => { errors[field] = errors[field] || message; return null; };

  const fullName = text(body.full_name, 2, 120) || fail('full_name', 'Enter the student’s full name.');
  const emailRaw = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const email = emailRaw.length > 0 && emailRaw.length <= 254 && EMAIL_RE.test(emailRaw)
    ? emailRaw : fail('email', 'Enter a valid email address.');
  const phone = normaliseNgPhone(body.phone) || fail('phone', 'Enter a valid Nigerian WhatsApp number, e.g. 0803 123 4567.');
  const location = text(body.location, 2, 160) || fail('location', 'Enter your state and city.');
  const lastSchool = text(body.last_school, 2, 200) || fail('last_school', 'Enter the name of your last school attended.');

  const paymentOption = oneOf(body.payment_option, PAYMENT_OPTIONS)
    || fail('payment_option', 'Choose a payment option.');
  const readyJanuary = oneOf(body.ready_january, READY_JANUARY)
    || fail('ready_january', 'Choose whether you are ready to begin in January 2027.');
  const completedBy = oneOf(body.completed_by, COMPLETED_BY)
    || fail('completed_by', 'Choose who is completing this form.');

  if (body.consent_updates !== true && body.consent_updates !== 'true') {
    fail('consent_updates', 'Please confirm your information and consent to receive updates.');
  }
  const utmSource = text(body.utm_source, 0, 200);
  const utmCampaign = text(body.utm_campaign, 0, 200);

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      full_name: fullName,
      email,
      phone,
      location,
      last_school: lastSchool,
      payment_option: paymentOption,
      ready_january: readyJanuary,
      completed_by: completedBy,
      consent_updates: true,
      consented_at: new Date().toISOString(),
      utm_source: utmSource,
      utm_campaign: utmCampaign,
      source_page: 'register'
    }
  };
}
