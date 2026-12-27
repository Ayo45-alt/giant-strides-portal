// Server-side validation for Stage 1 registrations.
// Client-side checks in public/form.js mirror these rules for speed only;
// the Worker always re-validates every field before writing to Supabase.

export const STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara'
];

export const UTME_SUBJECTS = [
  'English Language', 'Mathematics', 'Biology', 'Chemistry', 'Physics', 'Economics',
  'Government', 'Literature', 'Further Mathematics', 'Accounting', 'Agricultural Science',
  'Commerce', 'Computer Science', 'Christian Religious Studies', 'Islamic Religious Studies',
  'Geography', 'History', 'Yoruba', 'Igbo', 'Hausa', 'French', 'Music', 'Fine Art',
  'Education', 'Health Education', 'Sports Science', 'Marketing', 'Insurance',
  'Business Management', 'Public Administration', 'Sociology', 'Psychology',
  'Statistics', 'Arabic', 'Other'
];

export const CHALLENGING_SUBJECTS = [
  'English Language', 'Mathematics', 'Biology', 'Chemistry', 'Physics',
  'Economics', 'Government', 'Literature', 'Other'
];

export const DEVICES = [
  'Smartphone', 'Tablet', 'Laptop', 'Desktop Computer', 'More than one device'
];

export const PAYMENT_OPTIONS = {
  monthly: 'Monthly ₦20,000',
  full: 'Full three months ₦57,000',
  enquiry: 'I would like to make further enquiries'
};

export const EDUCATIONAL_STATUSES = [
  'SS3 Student', 'Recently Graduated', 'Awaiting Results', 'Other'
];
export const GUARDIAN_RELATIONSHIPS = ['Father', 'Mother', 'Guardian', 'Other'];
export const CBT_PRACTICE = ['Yes regularly', 'Occasionally', 'No'];
export const HEAR_ABOUT_US = ['Facebook', 'Instagram', 'WhatsApp', 'LinkedIn', 'Referral', 'Other'];
export const RELIABLE_INTERNET = ['Yes', 'Sometimes', 'No'];
export const STATUSES = ['new', 'contacted', 'paid'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

function text(value, max) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

function email(value) {
  const trimmed = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return trimmed.length <= 254 && EMAIL_RE.test(trimmed) ? trimmed : null;
}

function oneOf(value, list) {
  return typeof value === 'string' && list.includes(value) ? value : null;
}

function checkboxList(value, list) {
  if (!Array.isArray(value)) return null;
  const unique = [...new Set(value.filter(v => typeof v === 'string' && list.includes(v)))];
  return unique.length > 0 && unique.length === value.length ? unique : null;
}

function validDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1995 || y > 2015) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  if (dt.getTime() > Date.now()) return null;
  return value;
}

export function validateRegistration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: { _form: 'Invalid submission.' } };
  }
  const errors = {};
  const fail = (field, message) => { errors[field] = errors[field] || message; return null; };

  const studentFullName = text(body.student_full_name, 120) || fail('student_full_name', 'Enter the student’s full name (2–120 characters).');
  if (studentFullName && studentFullName.length < 2) fail('student_full_name', 'Enter the student’s full name (2–120 characters).');

  const studentPhone = normaliseNgPhone(body.student_phone) || fail('student_phone', 'Enter a valid Nigerian phone number, e.g. 0803 123 4567.');
  const studentEmail = email(body.student_email) || fail('student_email', 'Enter a valid email address.');
  const dateOfBirth = validDate(body.date_of_birth) || fail('date_of_birth', 'Enter a valid date of birth.');
  const gender = body.gender === '' || body.gender == null ? null : oneOf(body.gender, ['Male', 'Female']);
  if (body.gender && gender === null) fail('gender', 'Choose Male or Female.');
  const stateOfResidence = oneOf(body.state_of_residence, STATES) || fail('state_of_residence', 'Choose your state of residence.');
  const secondarySchool = text(body.secondary_school, 200) || fail('secondary_school', 'Enter your current or most recent secondary school.');
  if (secondarySchool && secondarySchool.length < 2) fail('secondary_school', 'Enter your current or most recent secondary school.');
  const educationalStatus = oneOf(body.educational_status, EDUCATIONAL_STATUSES) || fail('educational_status', 'Choose your educational status.');

  const guardianFullName = text(body.guardian_full_name, 120) || fail('guardian_full_name', 'Enter the parent/guardian’s full name.');
  if (guardianFullName && guardianFullName.length < 2) fail('guardian_full_name', 'Enter the parent/guardian’s full name.');
  const guardianPhone = normaliseNgPhone(body.guardian_phone) || fail('guardian_phone', 'Enter a valid Nigerian parent/guardian phone number.');
  let guardianEmail = null;
  if (body.guardian_email !== undefined && body.guardian_email !== null && String(body.guardian_email).trim() !== '') {
    guardianEmail = email(body.guardian_email) || fail('guardian_email', 'Enter a valid parent/guardian email address.');
  }
  const guardianRelationship = oneOf(body.guardian_relationship, GUARDIAN_RELATIONSHIPS) || fail('guardian_relationship', 'Choose a relationship.');

  const firstTimeRaw = body.first_time_utme;
  const firstTimeUtme = firstTimeRaw === 'Yes' ? true : firstTimeRaw === 'No' ? false : fail('first_time_utme', 'Choose Yes or No.');
  const intendedCourse = text(body.intended_course, 200) || fail('intended_course', 'Enter your intended course.');
  const preferredInstitution = text(body.preferred_institution, 200) || fail('preferred_institution', 'Enter your preferred university or institution.');

  const subjects = [1, 2, 3, 4].map(n => oneOf(body[`utme_subject_${n}`], UTME_SUBJECTS));
  for (let i = 0; i < 4; i++) {
    if (!subjects[i]) fail(`utme_subject_${i + 1}`, 'Choose four UTME subjects.');
  }
  if (subjects.every(Boolean) && new Set(subjects).size !== 4) {
    fail('utme_subject_4', 'Choose four different UTME subjects.');
  }
  const challengingSubjects = checkboxList(body.challenging_subjects, CHALLENGING_SUBJECTS)
    || fail('challenging_subjects', 'Choose at least one challenging subject.');

  const scoreRaw = body.target_score;
  const score = scoreRaw === '' || scoreRaw === null || scoreRaw === undefined ? NaN : Number(scoreRaw);
  const targetScore = Number.isInteger(score) && score >= 0 && score <= 400
    ? score : fail('target_score', 'Enter a target score between 0 and 400.');
  const biggestChallenge = text(body.biggest_challenge, 2000) || fail('biggest_challenge', 'Describe your biggest challenge with UTME preparation.');
  if (biggestChallenge && biggestChallenge.length < 5) fail('biggest_challenge', 'Describe your biggest challenge with UTME preparation (at least 5 characters).');
  const cbtPractice = oneOf(body.cbt_practice, CBT_PRACTICE) || fail('cbt_practice', 'Choose how often you practise on a CBT platform.');

  const paymentOption = oneOf(body.payment_option, Object.keys(PAYMENT_OPTIONS)) || fail('payment_option', 'Choose a payment option.');
  const hearAboutUs = oneOf(body.hear_about_us, HEAR_ABOUT_US) || fail('hear_about_us', 'Choose how you heard about us.');
  const devices = checkboxList(body.devices, DEVICES) || fail('devices', 'Choose at least one device.');
  const reliableInternet = oneOf(body.reliable_internet, RELIABLE_INTERNET) || fail('reliable_internet', 'Choose your internet reliability.');

  const consents = {
    consent_programme: body.consent_programme === true || body.consent_programme === 'true',
    consent_no_auto_enrolment: body.consent_no_auto_enrolment === true || body.consent_no_auto_enrolment === 'true',
    consent_updates: body.consent_updates === true || body.consent_updates === 'true',
    consent_minor: body.consent_minor === true || body.consent_minor === 'true'
  };
  if (!Object.values(consents).every(Boolean)) {
    errors.consent = 'All four consent boxes must be ticked before submitting.';
  }

  const utmSource = text(body.utm_source, 200);
  const utmCampaign = text(body.utm_campaign, 200);

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      student_full_name: studentFullName,
      student_phone: studentPhone,
      student_email: studentEmail,
      date_of_birth: dateOfBirth,
      gender,
      state_of_residence: stateOfResidence,
      secondary_school: secondarySchool,
      educational_status: educationalStatus,
      guardian_full_name: guardianFullName,
      guardian_phone: guardianPhone,
      guardian_email: guardianEmail,
      guardian_relationship: guardianRelationship,
      first_time_utme: firstTimeUtme,
      intended_course: intendedCourse,
      preferred_institution: preferredInstitution,
      utme_subject_1: subjects[0],
      utme_subject_2: subjects[1],
      utme_subject_3: subjects[2],
      utme_subject_4: subjects[3],
      challenging_subjects: challengingSubjects,
      target_score: targetScore,
      biggest_challenge: biggestChallenge,
      cbt_practice: cbtPractice,
      payment_option: paymentOption,
      hear_about_us: hearAboutUs,
      devices,
      reliable_internet: reliableInternet,
      ...consents,
      consented_at: new Date().toISOString(),
      utm_source: utmSource,
      utm_campaign: utmCampaign
    }
  };
}
