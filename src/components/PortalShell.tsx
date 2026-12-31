'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  PlusCircle,
  TrendingUp,
  History,
  Calendar,
  Award,
  Bell,
  CreditCard,
  User,
  Users,
  CheckSquare,
  FileBarChart2,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ClipboardList,
  AlertTriangle,
  BookOpen,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { SubscriptionBadge } from './BrandUI';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  highlight?: boolean;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const { profile, student, subscription, signOut, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const role = profile?.role ?? 'student';
  const displayName = profile?.full_name || (role === 'student' ? 'Scholar' : 'Portal User');
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const roleLabel =
    role === 'super_admin'
      ? 'Super Admin'
      : role === 'programme_manager'
        ? 'Programme Manager'
        : role === 'admin'
          ? 'Operations Admin'
          : role === 'referral_partner'
            ? 'Referral Partner'
            : role === 'tutor'
              ? 'Tutor'
              : 'Student';

  const studentSections: NavSection[] = [
    {
      label: 'Overview',
      items: [
        { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Practice',
      items: [
        { label: 'Submit Score', href: '/submit-score', icon: <PlusCircle className="h-5 w-5" />, highlight: true },
        { label: 'Practice & Goals', href: '/practice', icon: <Sparkles className="h-5 w-5" /> },
        { label: 'Question Forum', href: '/forum', icon: <MessageSquare className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Progress',
      items: [
        { label: 'My Performance', href: '/performance', icon: <TrendingUp className="h-5 w-5" /> },
        { label: 'Score History', href: '/history', icon: <History className="h-5 w-5" /> },
        { label: 'Mock Results', href: '/mocks', icon: <Award className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Schedule',
      items: [
        { label: 'Timetable', href: '/timetable', icon: <Calendar className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Account',
      items: [
        { label: 'Referrals & Rewards', href: '/referrals', icon: <Award className="h-5 w-5" /> },
        { label: 'Notifications', href: '/notifications', icon: <Bell className="h-5 w-5" /> },
        { label: 'Subscription', href: '/subscription', icon: <CreditCard className="h-5 w-5" /> },
        { label: 'Profile', href: '/profile', icon: <User className="h-5 w-5" /> },
      ],
    },
  ];

  const managerSections: NavSection[] = [
    {
      label: 'Overview',
      items: [
        { label: 'Overview', href: '/manager', icon: <LayoutDashboard className="h-5 w-5" /> },
      ],
    },
    {
      label: 'People',
      items: [
        { label: 'Students', href: '/manager/students', icon: <Users className="h-5 w-5" /> },
        { label: 'Tutors', href: '/manager/tutors', icon: <User className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Academics',
      items: [
        { label: 'Courses & Bank', href: '/manager/subjects', icon: <BookOpen className="h-5 w-5" /> },
        { label: 'Daily Monitor', href: '/manager/submissions', icon: <CheckSquare className="h-5 w-5" /> },
        { label: 'Classes & Attendance', href: '/manager/classes', icon: <Calendar className="h-5 w-5" /> },
        { label: 'Topic Struggles', href: '/tutor/forum', icon: <MessageSquare className="h-5 w-5" /> },
        { label: 'Mock Exams', href: '/manager/assessments', icon: <Award className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Operations',
      items: [
        { label: 'Subscriptions', href: '/manager/subscriptions', icon: <CreditCard className="h-5 w-5" /> },
        { label: 'Referral Growth', href: '/manager/referrals', icon: <TrendingUp className="h-5 w-5" /> },
        { label: 'Reminders & Alerts', href: '/manager/notifications', icon: <Bell className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Insights',
      items: [
        { label: 'Reports & Analytics', href: '/manager/reports', icon: <FileBarChart2 className="h-5 w-5" /> },
        { label: 'My Referrals', href: '/referrals', icon: <Sparkles className="h-5 w-5" /> },
      ],
    },
  ];

  const adminOpsSections: NavSection[] = [
    {
      label: 'Operations',
      items: [
        { label: 'Tutors & Operations', href: '/manager/tutors', icon: <Users className="h-5 w-5" /> },
        { label: 'Approved Students', href: '/manager/students', icon: <User className="h-5 w-5" /> },
        { label: 'Courses & Bank', href: '/manager/subjects', icon: <BookOpen className="h-5 w-5" /> },
        { label: '4hr Daily Monitor', href: '/manager/submissions', icon: <CheckSquare className="h-5 w-5" /> },
        { label: 'Classes & Attendance', href: '/manager/classes', icon: <Calendar className="h-5 w-5" /> },
        { label: 'Topic Struggles', href: '/tutor/forum', icon: <MessageSquare className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Insights & Account',
      items: [
        { label: 'Referrals & Rewards', href: '/referrals', icon: <Award className="h-5 w-5" /> },
        { label: 'Analytics & Reports', href: '/manager/reports', icon: <FileBarChart2 className="h-5 w-5" /> },
      ],
    },
  ];

  const tutorSections: NavSection[] = [
    {
      label: 'Teaching',
      items: [
        { label: 'Tutor Home', href: '/tutor', icon: <LayoutDashboard className="h-5 w-5" /> },
        { label: 'Classes & Attendance', href: '/tutor/classes', icon: <Calendar className="h-5 w-5" /> },
        { label: 'My Students', href: '/tutor/students', icon: <Users className="h-5 w-5" /> },
        { label: 'Topic Struggles', href: '/tutor/forum', icon: <MessageSquare className="h-5 w-5" /> },
      ],
    },
    {
      label: 'Account',
      items: [
        { label: 'Referrals & Rewards', href: '/referrals', icon: <Award className="h-5 w-5" /> },
      ],
    },
  ];

  const referralPartnerSections: NavSection[] = [
    {
      label: 'Account',
      items: [
        { label: 'Referrals & Rewards', href: '/referrals', icon: <Award className="h-5 w-5" />, highlight: true },
      ],
    },
  ];

  const adminSections: NavSection[] = [
    {
      label: 'Administration',
      items: [
        { label: 'Founder Overview', href: '/admin', icon: <ShieldCheck className="h-5 w-5" /> },
        { label: 'Users & Roles', href: '/admin/users', icon: <Users className="h-5 w-5" /> },
        { label: 'Programme Settings', href: '/admin/settings', icon: <Settings className="h-5 w-5" /> },
        { label: 'Audit Logs', href: '/admin/audit-logs', icon: <ClipboardList className="h-5 w-5" /> },
      ],
    },
    ...managerSections,
  ];

  const navSections: NavSection[] =
    role === 'super_admin'
      ? adminSections
      : role === 'programme_manager'
        ? managerSections
        : role === 'admin'
          ? adminOpsSections
          : role === 'referral_partner'
            ? referralPartnerSections
            : role === 'tutor'
              ? tutorSections
              : studentSections;

  const navItems = navSections.flatMap((section) => section.items);
  const mobileQuickTabs = navItems.slice(0, 4);

  const isSuspendedStudent =
    role === 'student' &&
    subscription &&
    (subscription.status === 'suspended' || subscription.status === 'pending_payment');

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-700 border-t-yellow-400" />
          <p className="text-sm font-medium text-slate-600">Loading Giant Strides Portal...</p>
        </div>
      </div>
    );
  }

  const renderNavItem = (item: NavItem, onNavigate?: () => void) => {
    const active = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
          item.highlight
            ? active
              ? 'bg-yellow-400 font-bold text-blue-950 shadow-sm'
              : 'bg-yellow-400/95 font-bold text-blue-950 hover:bg-yellow-300'
            : active
              ? 'bg-blue-800 text-white shadow-sm'
              : 'text-blue-100 hover:bg-blue-900/70 hover:text-white'
        }`}
      >
        {item.icon}
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-50 lg:h-screen lg:overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="sidebar-waves hidden w-64 shrink-0 flex-col bg-gradient-to-b from-[#0033E0] via-[#002CFF] to-[#001BB4] text-white lg:flex lg:h-screen">
        <div className="flex items-center gap-3 border-b border-white/15 px-5 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-yellow-400 text-sm font-extrabold text-blue-950">
            {initials}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-medium text-blue-100">Welcome back,</div>
            <div className="truncate font-bold text-white">{displayName}</div>
            <div className="text-[11px] text-blue-100/80">
              {roleLabel}
              {student?.student_id_number ? ` • ${student.student_id_number}` : ''}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
          <div className="space-y-5">
            {navSections.map((section) => (
              <div key={section.label}>
                <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-blue-200/70">
                  {section.label}
                </div>
                <div className="space-y-1">
                  {section.items.map((item) => renderNavItem(item))}
                </div>
              </div>
            ))}
          </div>
        </nav>

        <div className="border-t border-white/15 p-4">
          <button
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/25 px-3 py-2 text-xs font-semibold text-blue-100 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex flex-1 flex-col min-w-0 lg:h-screen lg:overflow-y-auto">
        {/* Mobile & Tablet Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Giant Strides Online School" className="h-8 w-auto" />
              <span className="font-bold text-blue-950 text-sm">Giant Strides</span>
            </div>
            <div className="hidden lg:block">
              <h1 className="text-base font-bold text-slate-900">
                {navItems.find((i) => i.href === pathname)?.label || 'Giant Strides Portal'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {role === 'student' && subscription && (
              <Link href="/subscription" className="hidden sm:inline-flex">
                <SubscriptionBadge status={subscription.status} />
              </Link>
            )}
            {role === 'student' && (
              <Link
                href="/submit-score"
                className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-3.5 py-2 text-xs font-bold text-blue-950 shadow-sm hover:bg-yellow-300"
              >
                <PlusCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Submit Score</span>
                <span className="sm:hidden">Score</span>
              </Link>
            )}
            <Link
              href={role === 'student' ? '/notifications' : '/manager/notifications'}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
            </Link>
          </div>
        </header>

        {/* Subscription Restriction Banner */}
        {isSuspendedStudent && pathname !== '/subscription' && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 lg:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>
                  {subscription.status === 'pending_payment'
                    ? 'Complete your subscription payment (₦20,000/month) to activate full learning access.'
                    : 'Your subscription is currently suspended. Renew now to restore daily submissions, classes & mocks.'}
                </span>
              </div>
              <Link
                href="/subscription"
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                Pay / Renew Now
              </Link>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 px-4 py-6 pb-24 lg:px-8 lg:pb-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-2 shadow-lg lg:hidden">
          {mobileQuickTabs.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium ${
                  item.highlight
                    ? 'text-blue-900 font-bold'
                    : active
                      ? 'text-blue-700 font-semibold'
                      : 'text-slate-500'
                }`}
              >
                <div
                  className={`rounded-lg p-1 ${
                    item.highlight
                      ? 'bg-yellow-400 text-blue-950'
                      : active
                        ? 'bg-blue-50 text-blue-700'
                        : ''
                  }`}
                >
                  {item.icon}
                </div>
                <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="sidebar-waves relative flex h-full w-72 max-w-[85vw] flex-col bg-gradient-to-b from-[#0033E0] via-[#002CFF] to-[#001BB4] text-white shadow-xl">
            <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-yellow-400 text-sm font-extrabold text-blue-950">
                  {initials}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-blue-100">Welcome back,</div>
                  <div className="truncate text-sm font-bold text-white">{displayName}</div>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-blue-200 hover:bg-blue-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
              <div className="space-y-5">
                {navSections.map((section) => (
                  <div key={section.label}>
                    <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-blue-200/70">
                      {section.label}
                    </div>
                    <div className="space-y-1">
                      {section.items.map((item) => renderNavItem(item, () => setMobileMenuOpen(false)))}
                    </div>
                  </div>
                ))}
              </div>
            </nav>
            <div className="border-t border-blue-900 p-4">
              <button
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-800 px-3 py-2.5 text-xs font-semibold text-blue-100 hover:bg-blue-900"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
