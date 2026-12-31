export type UserRole =
  | 'super_admin'
  | 'programme_manager'
  | 'admin'
  | 'tutor'
  | 'referral_partner'
  | 'student';
export type ApprovalStatus = 'pending' | 'approved' | 'suspended' | 'inactive';
export type SubscriptionPlan = 'monthly' | 'full';
export type SubscriptionStatus = 'pending_payment' | 'active' | 'payment_due' | 'grace_period' | 'suspended';
export type SubmissionStatus = 'submitted' | 'flagged' | 'corrected';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type PerformanceIndicator = 'green' | 'amber' | 'red';
export type NotificationChannel = 'in_app' | 'email' | 'whatsapp';

export interface Cohort {
  id: string;
  name: string;
  programme_type: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  daily_deadline_time: string;
  daily_target_minutes?: number;
  morning_reminder_time: string;
  afternoon_reminder_time: string;
  evening_reminder_time: string;
  grace_period_days: number;
  monthly_fee_ngn: number;
  leaderboard_enabled: boolean;
  require_screenshot: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  referral_code?: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Subject {
  id: string;
  cohort_id: string | null;
  name: string;
  code: string | null;
  is_active: boolean;
}

export interface StudentRecord {
  id: string;
  user_id: string;
  cohort_id: string | null;
  student_id_number: string;
  parent_name: string;
  parent_phone: string;
  parent_email: string;
  intended_course: string | null;
  preferred_subjects: string[];
  approval_status: ApprovalStatus;
  performance_status: PerformanceIndicator;
  current_streak: number;
  longest_streak: number;
  accountability_score: number;
  registration_date: string;
  created_at: string;
  profile?: Profile;
  cohort?: Cohort;
  subscription?: Subscription;
}

export interface DailySubmission {
  id: string;
  student_id: string;
  cohort_id: string | null;
  subject_id: string;
  practice_date: string;
  score_obtained: number;
  total_questions: number;
  percentage: number;
  time_spent_minutes: number | null;
  practice_source: string | null;
  screenshot_url: string | null;
  status: SubmissionStatus;
  flag_reason: string | null;
  submitted_at: string;
  subject?: Subject;
  student?: StudentRecord;
}

export interface ClassSession {
  id: string;
  cohort_id: string;
  subject_id: string | null;
  tutor_id: string | null;
  title: string;
  description: string | null;
  class_date: string;
  start_time: string;
  end_time: string;
  meeting_platform: string | null;
  meeting_link: string | null;
  resources_url: string | null;
  is_cancelled: boolean;
  subject?: Subject;
  tutor?: Profile;
}

export interface AttendanceRecord {
  id: string;
  class_id: string;
  student_id: string;
  status: AttendanceStatus;
  notes: string | null;
  recorded_at: string;
}

export interface Assessment {
  id: string;
  cohort_id: string;
  title: string;
  assessment_date: string;
  platform_name: string | null;
  platform_link: string | null;
  max_score: number;
  is_published: boolean;
}

export interface AssessmentResult {
  id: string;
  assessment_id: string;
  student_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  subject_scores: Record<string, number>;
  rank_in_cohort: number | null;
  remarks: string | null;
  recorded_at: string;
  assessment?: Assessment;
  student?: StudentRecord;
}

export interface Subscription {
  id: string;
  student_id: string;
  plan_type: SubscriptionPlan;
  amount_ngn: number;
  status: SubscriptionStatus;
  start_date: string | null;
  expiry_date: string | null;
  next_renewal_date: string | null;
  grace_period_days: number;
  auto_renew: boolean;
  created_at: string;
}

export interface Payment {
  id: string;
  subscription_id: string | null;
  student_id: string;
  amount_ngn: number;
  paystack_reference: string | null;
  payment_channel: string | null;
  status: string;
  paid_at: string | null;
  created_at: string;
}

export interface PortalNotification {
  id: string;
  recipient_user_id: string | null;
  cohort_id: string | null;
  title: string;
  message: string;
  notification_type: string;
  channel: NotificationChannel;
  delivery_status: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  target_table: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  actor?: Profile;
}

export interface ExternalRegistration {
  id: string;
  cohort: string | null;
  status: string | null;
  student_full_name: string;
  student_phone: string | null;
  student_email: string;
  intended_course: string | null;
  preferred_institution: string | null;
  guardian_full_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  utme_subject_1: string | null;
  utme_subject_2: string | null;
  utme_subject_3: string | null;
  utme_subject_4: string | null;
  payment_option: string | null;
  created_at: string;
  provisioned?: boolean;
}

export interface PracticeQuestion {
  id: string;
  subject_id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: 'A' | 'B' | 'C' | 'D';
  explanation: string | null;
  difficulty: 'easy' | 'medium' | 'hard';
  is_active: boolean;
  subject?: Subject;
}

export interface StudentGoal {
  id: string;
  student_id: string;
  daily_target_sessions: number;
  daily_target_score: number;
  xp_points: number;
  badges: string[];
  updated_at: string;
}

export interface TopicQuestion {
  id: string;
  student_id: string;
  cohort_id: string | null;
  subject_id: string;
  domain: string;
  topic_title: string;
  description: string;
  status: 'open' | 'scheduled_for_class' | 'resolved';
  tutor_reply: string | null;
  answered_by: string | null;
  upvotes: number;
  created_at: string;
  subject?: Subject;
  student?: StudentRecord;
  answered_by_profile?: Profile;
}

export interface ReferralRecord {
  id: string;
  referrer_user_id: string;
  referred_student_id: string;
  referral_code_used: string;
  status: 'pending_payment' | 'paid' | 'settled';
  payment_amount_ngn: number;
  reward_amount_ngn: number;
  paid_at: string | null;
  settled_at: string | null;
  created_at: string;
  referrer?: Profile;
  referred_student?: StudentRecord;
}
