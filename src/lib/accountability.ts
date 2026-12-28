import type {
  AssessmentResult,
  AttendanceRecord,
  DailySubmission,
  PerformanceIndicator,
  SubscriptionPlan,
} from '@/types/database';

export interface AccountabilityBreakdown {
  dailyConsistency: number; // out of 30
  mockParticipation: number; // out of 30
  academicImprovement: number; // out of 25
  classAttendance: number; // out of 15
  totalScore: number; // out of 100
}

export function calculateAccountabilityScore(params: {
  submissions: DailySubmission[];
  assessmentResults: AssessmentResult[];
  totalPublishedAssessments: number;
  attendance: AttendanceRecord[];
  lookbackDays?: number;
}): AccountabilityBreakdown {
  const {
    submissions,
    assessmentResults,
    totalPublishedAssessments,
    attendance,
    lookbackDays = 14,
  } = params;

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - lookbackDays);
  const recentDates = new Set(
    submissions
      .filter((s) => new Date(s.practice_date) >= cutoff)
      .map((s) => s.practice_date)
  );
  const dailyConsistency = Math.min(
    30,
    Math.round((recentDates.size / lookbackDays) * 30 * 10) / 10
  );

  const mockRate =
    totalPublishedAssessments > 0
      ? Math.min(1, assessmentResults.length / totalPublishedAssessments)
      : assessmentResults.length > 0
        ? 1
        : 0;
  const mockParticipation = Math.round(mockRate * 30 * 10) / 10;

  let academicImprovement = 12.5;
  if (submissions.length >= 2) {
    const sorted = [...submissions].sort(
      (a, b) =>
        new Date(a.practice_date).getTime() - new Date(b.practice_date).getTime()
    );
    const mid = Math.floor(sorted.length / 2);
    const earlyAvg =
      sorted.slice(0, mid).reduce((acc, s) => acc + Number(s.percentage), 0) /
      mid;
    const recentAvg =
      sorted.slice(mid).reduce((acc, s) => acc + Number(s.percentage), 0) /
      (sorted.length - mid);
    const delta = recentAvg - earlyAvg;
    const normalized = Math.max(0, Math.min(1, (delta + 15) / 30));
    academicImprovement = Math.round(normalized * 25 * 10) / 10;
  }

  let classAttendance = 15;
  if (attendance.length > 0) {
    const attended = attendance.filter(
      (a) => a.status === 'present' || a.status === 'late' || a.status === 'excused'
    ).length;
    classAttendance = Math.round((attended / attendance.length) * 15 * 10) / 10;
  }

  const totalScore =
    Math.round(
      (dailyConsistency +
        mockParticipation +
        academicImprovement +
        classAttendance) *
        10
    ) / 10;

  return {
    dailyConsistency,
    mockParticipation,
    academicImprovement,
    classAttendance,
    totalScore,
  };
}

export function computeStreak(submissions: DailySubmission[]): {
  currentStreak: number;
  longestStreak: number;
} {
  if (submissions.length === 0) return { currentStreak: 0, longestStreak: 0 };

  const uniqueDates = Array.from(
    new Set(submissions.map((s) => s.practice_date))
  ).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  let currentStreak = 0;
  if (uniqueDates[0] === todayStr || uniqueDates[0] === yesterdayStr) {
    currentStreak = 1;
    for (let i = 1; i < uniqueDates.length; i++) {
      const prev = new Date(uniqueDates[i - 1]);
      const curr = new Date(uniqueDates[i]);
      const diffDays = Math.round(
        (prev.getTime() - curr.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (diffDays === 1) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = new Date(uniqueDates[i - 1]);
    const curr = new Date(uniqueDates[i]);
    const diffDays = Math.round(
      (prev.getTime() - curr.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays === 1) {
      run++;
      longestStreak = Math.max(longestStreak, run);
    } else {
      run = 1;
    }
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
  };
}

export function determinePerformanceIndicator(
  accountabilityScore: number,
  consecutiveMissedDays: number
): PerformanceIndicator {
  if (consecutiveMissedDays >= 2 || accountabilityScore < 50) return 'red';
  if (accountabilityScore < 75 || consecutiveMissedDays === 1) return 'amber';
  return 'green';
}

export const SUBSCRIPTION_PLANS: Record<
  SubscriptionPlan,
  { label: string; months: number; amountNgn: number; description: string }
> = {
  monthly: {
    label: 'Monthly Plan',
    months: 1,
    amountNgn: 20000,
    description: 'Standard 30-day full portal, classes & mock access',
  },
  quarterly: {
    label: 'Quarterly Plan (3 Months)',
    months: 3,
    amountNgn: 60000,
    description: '3 consecutive months of uninterrupted accountability & mocks',
  },
  biannual: {
    label: '6-Month Programme Plan',
    months: 6,
    amountNgn: 120000,
    description: 'Full 6-month UTME preparation cycle coverage',
  },
};

export function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}
