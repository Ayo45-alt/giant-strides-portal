'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { Profile, StudentRecord, Subscription, Cohort } from '@/types/database';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  student: StudentRecord | null;
  subscription: Subscription | null;
  activeCohort: Cohort | null;
  loading: boolean;
  configured: boolean;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  student: null,
  subscription: null,
  activeCohort: null,
  loading: true,
  configured: false,
  refreshSession: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [activeCohort, setActiveCohort] = useState<Cohort | null>(null);
  const [loading, setLoading] = useState(true);
  const configured = isSupabaseConfigured();

  const loadUserContext = useCallback(async (authUser: User | null) => {
    if (!authUser || !configured) {
      setProfile(null);
      setStudent(null);
      setSubscription(null);
      setActiveCohort(null);
      setLoading(false);
      return;
    }

    const supabase = createClient();
    try {
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();

      setProfile(prof ?? null);

      if (prof?.role === 'student') {
        const { data: stud } = await supabase
          .from('students')
          .select('*, cohort:cohorts(*)')
          .eq('user_id', authUser.id)
          .single();

        setStudent(stud ?? null);
        setActiveCohort(stud?.cohort ?? null);

        if (stud) {
          const { data: sub } = await supabase
            .from('subscriptions')
            .select('*')
            .eq('student_id', stud.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          setSubscription(sub ?? null);
        }
      } else {
        const { data: cohort } = await supabase
          .from('cohorts')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();

        setActiveCohort(cohort ?? null);
      }
    } catch (err) {
      console.error('Error loading user context:', err);
    } finally {
      setLoading(false);
    }
  }, [configured]);

  const refreshSession = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    setUser(data.user ?? null);
    await loadUserContext(data.user ?? null);
  }, [configured, loadUserContext]);

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      loadUserContext(data.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      loadUserContext(session?.user ?? null);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [configured, loadUserContext]);

  const signOut = useCallback(async () => {
    if (configured) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setStudent(null);
    setSubscription(null);
  }, [configured]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        student,
        subscription,
        activeCohort,
        loading,
        configured,
        refreshSession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
