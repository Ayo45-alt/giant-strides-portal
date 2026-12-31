export interface TimetableSlot {
  /** 24-hour start time (WAT) */
  start: string;
  /** 24-hour end time (WAT) */
  end: string;
  /** Subject options available at this time slot */
  subjects: string[];
}

export interface TimetableDay {
  day: string;
  short: string;
  slots: TimetableSlot[];
  note?: string;
}

export const TIMETABLE_TITLE = 'UTME Success Bootcamp 2027';
export const TIMETABLE_TIMEZONE = 'WAT – Nigerian Time';

export const WEEKLY_TIMETABLE: TimetableDay[] = [
  {
    day: 'Monday',
    short: 'Mon',
    slots: [
      { start: '18:00', end: '19:00', subjects: ['Biology', 'Commerce'] },
      { start: '19:15', end: '20:15', subjects: ['Chemistry', 'Principles of Accounts'] },
    ],
  },
  {
    day: 'Tuesday',
    short: 'Tue',
    slots: [
      { start: '18:00', end: '19:00', subjects: ['Physics', 'Christian Religious Studies (CRS)'] },
      { start: '19:15', end: '20:15', subjects: ['Economics'] },
    ],
  },
  {
    day: 'Wednesday',
    short: 'Wed',
    slots: [
      { start: '18:00', end: '19:00', subjects: ['Government', 'Agricultural Science'] },
      { start: '19:15', end: '20:15', subjects: ['Literature-in-English'] },
    ],
  },
  {
    day: 'Thursday',
    short: 'Thu',
    slots: [
      { start: '18:00', end: '19:00', subjects: ['Geography'] },
    ],
  },
  {
    day: 'Friday',
    short: 'Fri',
    slots: [],
    note: 'No Live Classes — Personal Study & CBT Practice',
  },
  {
    day: 'Saturday',
    short: 'Sat',
    slots: [
      { start: '18:00', end: '19:00', subjects: ['Use of English'] },
      { start: '19:15', end: '20:15', subjects: ['Mathematics'] },
    ],
  },
];

export const MOCK_EXAM_SESSIONS = [
  { day: 'Wednesday', time: '16:00' },
  { day: 'Saturday', time: '10:00' },
];

export const PROGRAMME_ACTIVITIES = [
  'Daily CBT Practice',
  'Daily Score Submission',
  'Weekly Mock Examination',
  'Performance Tracking (Continuous)',
  'Learning Gap Identification (Weekly)',
  'Parent Progress Updates (Weekly)',
];

/**
 * Maps timetable subject labels to alternative names that may exist in the
 * database `subjects` table (e.g. seeded names).
 */
export const SUBJECT_ALIASES: Record<string, string[]> = {
  'Use of English': ['English Language', 'English'],
  'Principles of Accounts': ['Accounting'],
  'Christian Religious Studies (CRS)': ['Christian Religious Studies', 'CRS'],
};

export function normalizeSubjectName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '');
}

export function getTimetableSubjectKeys(label: string): string[] {
  const candidates = [label, ...(SUBJECT_ALIASES[label] ?? [])];
  return Array.from(
    new Set(candidates.map(normalizeSubjectName).filter(Boolean))
  );
}

export function formatTime12(time: string): string {
  const [hoursStr, minutesStr] = time.split(':');
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr ?? 0);
  const suffix = hours >= 12 ? 'pm' : 'am';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}
