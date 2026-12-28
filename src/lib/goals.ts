import type { DailySubmission } from '@/types/database';

export interface BadgeDefinition {
  id: string;
  label: string;
  description: string;
}

export const PORTAL_BADGES: BadgeDefinition[] = [
  { id: 'first_checkin', label: 'First Stride', description: 'Completed your first daily score check-in' },
  { id: 'streak_3', label: '3-Day Momentum', description: 'Maintained a 3-day consecutive practice streak' },
  { id: 'streak_7', label: '7-Day Unstoppable', description: 'Maintained a 7-day consecutive practice streak' },
  { id: 'mastery_80', label: '80%+ Mastery', description: 'Scored 80% or higher on a practice session' },
  { id: 'perfect_100', label: '100% Precision', description: 'Achieved a perfect 100% score' },
  { id: 'daily_goal_hit', label: 'Daily Goal Crusher', description: 'Completed 2+ practice sessions in a single day' },
];

export function getScholarLevel(xp: number): { level: number; title: string; nextXp: number } {
  if (xp >= 1500) return { level: 5, title: 'Giant Scholar', nextXp: 2500 };
  if (xp >= 800) return { level: 4, title: 'Trailblazer', nextXp: 1500 };
  if (xp >= 400) return { level: 3, title: 'Contender', nextXp: 800 };
  if (xp >= 150) return { level: 2, title: 'Strider', nextXp: 400 };
  return { level: 1, title: 'Starter', nextXp: 150 };
}

export function evaluateRewards(params: {
  submissions: DailySubmission[];
  currentStreak: number;
}): { xp: number; badges: string[]; dailyImprovementDelta: number | null } {
  const { submissions, currentStreak } = params;

  // XP: 25 per submission + bonus for >= 70% + streak bonus
  let xp = submissions.length * 25 + currentStreak * 15;
  submissions.forEach((s) => {
    if (Number(s.percentage) >= 80) xp += 20;
    else if (Number(s.percentage) >= 70) xp += 10;
  });

  const badges: string[] = [];
  if (submissions.length >= 1) badges.push('first_checkin');
  if (currentStreak >= 3) badges.push('streak_3');
  if (currentStreak >= 7) badges.push('streak_7');
  if (submissions.some((s) => Number(s.percentage) >= 80)) badges.push('mastery_80');
  if (submissions.some((s) => Number(s.percentage) === 100)) badges.push('perfect_100');

  const today = new Date().toISOString().split('T')[0];
  if (submissions.filter((s) => s.practice_date === today).length >= 2) {
    badges.push('daily_goal_hit');
  }

  // Daily improvement delta (latest vs previous average)
  let dailyImprovementDelta: number | null = null;
  if (submissions.length >= 2) {
    const sorted = [...submissions].sort(
      (a, b) => new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime()
    );
    const latest = Number(sorted[sorted.length - 1].percentage);
    const prevAvg =
      sorted.slice(0, -1).reduce((acc, s) => acc + Number(s.percentage), 0) /
      (sorted.length - 1);
    dailyImprovementDelta = Math.round((latest - prevAvg) * 10) / 10;
  }

  return { xp, badges, dailyImprovementDelta };
}
