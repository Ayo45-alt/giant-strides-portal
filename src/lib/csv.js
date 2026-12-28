// Excel-safe CSV output.

export const CSV_COLUMNS = [
  ['id', 'ID'],
  ['created_at', 'Submitted at'],
  ['cohort', 'Cohort'],
  ['status', 'Status'],
  ['whatsapp_joined_at', 'WhatsApp group link clicked at'],
  ['student_full_name', 'Student full name'],
  ['student_phone', 'Student phone'],
  ['student_email', 'Student email'],
  ['date_of_birth', 'Date of birth'],
  ['gender', 'Gender'],
  ['state_of_residence', 'State of residence'],
  ['secondary_school', 'Secondary school'],
  ['educational_status', 'Educational status'],
  ['guardian_full_name', 'Parent/guardian full name'],
  ['guardian_phone', 'Parent/guardian phone'],
  ['guardian_email', 'Parent/guardian email'],
  ['guardian_relationship', 'Relationship'],
  ['first_time_utme', 'First time writing UTME'],
  ['intended_course', 'Intended course'],
  ['preferred_institution', 'Preferred institution'],
  ['utme_subject_1', 'UTME subject 1'],
  ['utme_subject_2', 'UTME subject 2'],
  ['utme_subject_3', 'UTME subject 3'],
  ['utme_subject_4', 'UTME subject 4'],
  ['challenging_subjects', 'Most challenging subjects'],
  ['target_score', 'Target UTME score'],
  ['biggest_challenge', 'Biggest challenge'],
  ['cbt_practice', 'CBT practice'],
  ['payment_option', 'Payment option'],
  ['hear_about_us', 'How did you hear about us'],
  ['devices', 'Devices'],
  ['reliable_internet', 'Reliable internet'],
  ['utm_source', 'UTM source'],
  ['utm_campaign', 'UTM campaign']
];

export const INTEREST_CSV_COLUMNS = [
  ['id', 'ID'],
  ['created_at', 'Submitted at'],
  ['cohort', 'Cohort'],
  ['full_name', 'Student full name'],
  ['email', 'Email'],
  ['phone', 'Phone / WhatsApp'],
  ['location', 'Location'],
  ['last_school', 'Last school attended'],
  ['payment_option', 'Payment option'],
  ['ready_january', 'Ready for January 2027'],
  ['completed_by', 'Completed by'],
  ['consent_updates', 'Updates consent'],
  ['whatsapp_joined_at', 'WhatsApp group clicked at'],
  ['utm_source', 'UTM source'],
  ['utm_campaign', 'UTM campaign']
];

const PAYMENT_LABELS = {
  monthly: 'Monthly ₦20,000',
  full: 'Full three months ₦50,000',
  enquiry: 'I would like to make further enquiries'
};

export function csvCell(value) {
  if (value === null || value === undefined) return '';
  let s;
  if (Array.isArray(value)) s = value.join('; ');
  else if (typeof value === 'boolean') s = value ? 'Yes' : 'No';
  else s = String(value);

  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;

  if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function toCsv(rows) {
  const lines = [CSV_COLUMNS.map(([, label]) => csvCell(label)).join(',')];
  for (const row of rows) {
    lines.push(CSV_COLUMNS.map(([key]) => {
      const value = key === 'payment_option' && PAYMENT_LABELS[row[key]]
        ? PAYMENT_LABELS[row[key]] : row[key];
      return csvCell(value);
    }).join(','));
  }
  // BOM so Excel reads ₦ and other Unicode correctly.
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

export function toInterestCsv(rows) {
  const labels = {
    monthly_15000: '₦20,000 monthly for three months',
    full_40000: '₦50,000 upfront for the full programme',
    enquire: 'Further enquiries'
  };
  const lines = [INTEREST_CSV_COLUMNS.map(([, label]) => csvCell(label)).join(',')];
  for (const row of rows) {
    lines.push(INTEREST_CSV_COLUMNS.map(([key]) => {
      const value = key === 'payment_option' && labels[row[key]] ? labels[row[key]] : row[key];
      return csvCell(value);
    }).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
