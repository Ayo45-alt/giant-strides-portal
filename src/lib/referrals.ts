export interface ArmyBadgeTier {
  id: string;
  threshold: number;
  name: string;
  rankTitle: string;
  insignia: string;
  gradient: string;
  glow: string;
  description: string;
}

export const ARMY_REFERRAL_BADGES: ArmyBadgeTier[] = [
  {
    id: 'starter',
    threshold: 1,
    name: 'Starter Badge',
    rankTitle: 'Private / Recruit',
    insignia: '★',
    gradient: 'from-slate-600 to-slate-800',
    glow: 'shadow-slate-500/30',
    description: '1st paid & active referee recruited into Giant Strides',
  },
  {
    id: 'consistency_key',
    threshold: 10,
    name: 'Consistency Key Badge',
    rankTitle: 'Corporal',
    insignia: '★★',
    gradient: 'from-emerald-600 to-teal-800',
    glow: 'shadow-emerald-500/40',
    description: '10 paid referees in total — unlocking steady momentum',
  },
  {
    id: 'soldier',
    threshold: 50,
    name: 'The Soldier Badge',
    rankTitle: 'Sergeant',
    insignia: '⚔',
    gradient: 'from-blue-600 to-indigo-900',
    glow: 'shadow-blue-500/50',
    description: '50 paid referees in total — frontline battalion builder',
  },
  {
    id: 'captain_100',
    threshold: 100,
    name: 'The Captain of 100s Badge',
    rankTitle: 'Captain',
    insignia: '♛',
    gradient: 'from-amber-400 via-yellow-500 to-amber-700',
    glow: 'shadow-amber-400/60',
    description: '100 paid referees in total — commanding a full company',
  },
  {
    id: 'major_250',
    threshold: 250,
    name: 'Major of Strides Badge',
    rankTitle: 'Major',
    insignia: '⚜',
    gradient: 'from-purple-600 to-fuchsia-900',
    glow: 'shadow-purple-500/50',
    description: '250 paid referees in total — elite command tier',
  },
  {
    id: 'general_500',
    threshold: 500,
    name: 'General of the Cohort Badge',
    rankTitle: 'General',
    insignia: '✦♛✦',
    gradient: 'from-rose-500 via-amber-400 to-red-800',
    glow: 'shadow-rose-500/60',
    description: '500+ paid referees — supreme Giant Strides commander',
  },
];

export function getArmyReferralRank(paidCount: number) {
  const unlocked = ARMY_REFERRAL_BADGES.filter((b) => paidCount >= b.threshold);
  const current = unlocked.length > 0 ? unlocked[unlocked.length - 1] : null;
  const next = ARMY_REFERRAL_BADGES.find((b) => paidCount < b.threshold) || null;
  const progressPct = next
    ? Math.min(100, Math.round((paidCount / next.threshold) * 100))
    : 100;

  return { current, next, unlocked, progressPct };
}

export function calculateTenPercentReward(amountNgn: number): number {
  return Math.round(Number(amountNgn || 0) * 0.1 * 100) / 100;
}
