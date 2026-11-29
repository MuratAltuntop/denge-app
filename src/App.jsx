import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';
import { toLocalDateString } from './lib/date.js';
import SetupBanner from './components/common/SetupBanner.jsx';
import BottomNav from './components/common/BottomNav.jsx';
import Toast from './components/common/Toast.jsx';
import AuthPage from './pages/AuthPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import TodayPage from './pages/TodayPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('today');
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateString());
  const [toast, setToast] = useState(null);
  const loadedUserIdRef = useRef(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadOrCreateProfile = useCallback(async (user) => {
    if (!user || !supabase) return;
    setProfileLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setProfile(data);
        return;
      }

      // Safe fallback if the auth trigger did not create a row yet
      const { data: created, error: createError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            full_name: user.user_metadata?.full_name || null,
          },
          { onConflict: 'id' }
        )
        .select()
        .single();

      if (createError) throw createError;
      setProfile(created);
    } catch (err) {
      notify(err?.message || 'Kullanıcı profili yüklenemedi.', 'error');
    } finally {
      setProfileLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const currentSession = data?.session || null;
      setSession(currentSession);
      setAuthReady(true);
      if (currentSession?.user) {
        loadedUserIdRef.current = currentSession.user.id;
        loadOrCreateProfile(currentSession.user);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        if (loadedUserIdRef.current !== nextSession.user.id) {
          loadedUserIdRef.current = nextSession.user.id;
          loadOrCreateProfile(nextSession.user);
        }
      } else {
        loadedUserIdRef.current = null;
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription?.subscription?.unsubscribe();
    };
  }, [loadOrCreateProfile]);

  if (!isSupabaseConfigured) {
    return <SetupBanner />;
  }

  if (!authReady || (session?.user && profileLoading && !profile)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        <span className="text-sm font-medium">Denge hazırlanıyor...</span>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
        <AuthPage />
      </>
    );
  }

  if (!profile?.onboarding_completed) {
    return (
      <>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
        <OnboardingPage
          user={session.user}
          initialProfile={profile}
          onCompleted={(savedProfile) => {
            setProfile(savedProfile);
            notify('Kişisel planın hazır!');
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/55 via-slate-50 to-slate-50 pb-28">
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <main className="max-w-lg mx-auto px-4 pt-5">
        {activeTab === 'today' && (
          <TodayPage
            user={session.user}
            profile={profile}
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            onNotify={notify}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsPage
            user={session.user}
            profile={profile}
            onJumpToDate={(dateStr) => {
              setSelectedDate(dateStr);
              setActiveTab('today');
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            user={session.user}
            profile={profile}
            onProfileUpdated={setProfile}
            onNotify={notify}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />
    </div>
  );
}
