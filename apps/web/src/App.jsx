import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import Navbar from './components/Navbar';
import LandingPage from './components/LandingPage';
import Dashboard from './components/Dashboard';
import RoadmapView from './components/RoadmapView';
import AITutor from './components/AITutor';
import MockInterview from './components/MockInterview';
import FocusModeDojo from './components/FocusModeDojo';
import ResumeAnalyzer from './components/ResumeAnalyzer';
import Quizzes from './components/Quizzes';
import CodingPractice from './components/CodingPractice';
import JobTracker from './components/JobTracker';
import WellbeingHub from './components/WellbeingHub';
import CounsellorDashboard from './components/CounsellorDashboard';
import AuthModal from './components/AuthModal';
import AuthGate from './components/AuthGate';
import NotFound from './components/NotFound';
import Settings from './components/account/Settings';
import { ForgotPassword, ResetPassword, VerifyEmail } from './components/account/AccountPages';
import PrivacyPage from './components/pilot/PrivacyPage';
import PilotConsent from './components/pilot/PilotConsent';
import FeedbackDialog from './components/pilot/FeedbackDialog';
import { Spinner, Toaster, notify } from './components/ui/Status';
import api from './services/api';
import { PAGE_TITLES, PUBLIC_TABS, SHARED_TABS, TAB_PATHS, homeFor, tabForPath } from './lib/routes';
import { keys, latestWellbeing, useCheckins } from './lib/queries';

const FEATURE_LABELS = {
  dashboard: 'Student Career Dashboard',
  roadmap: 'Skill Roadmap Generator',
  tutor: 'AI Tutor',
  interview: '30-Minute AI Mock Interview',
  focus: 'AI Deep Focus Mode (Pomodoro + Distraction Guardian)',
  resume: 'AI Resume & ATS Analyzer',
  quizzes: 'Adaptive Technical Quizzes',
  practice: 'Coding Practice',
  applications: 'Job & Internship Tracker',
  wellbeing: 'Mental Wellbeing Sanctuary',
  counsellor: 'Counsellor View',
  settings: 'Settings & Privacy',
};

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [user, setUser] = useState(null);
  // The login cookie is httpOnly, so we ask the API who is logged in.
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  // Set right after a new check-in so the band updates before the check-ins reload.
  const [wbOverride, setWbOverride] = useState({});
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const closeFeedback = useCallback(() => setFeedbackOpen(false), []);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const isStudent = user?.role === 'student';
  const checkins = useCheckins(!!user && isStudent);
  const fromCheckins = latestWellbeing(checkins.data);
  const wbiBand = wbOverride.band ?? fromCheckins.band;
  const wbiScore = wbOverride.score !== undefined ? wbOverride.score : fromCheckins.score;

  const activeTab = tabForPath(location.pathname) || 'landing';
  const setActiveTab = useCallback((tab) => navigate(TAB_PATHS[tab] || '/'), [navigate]);

  const clearSession = useCallback(() => {
    // Journal drafts are kept in this browser; remove them so the next person on a shared computer cannot read them.
    try { localStorage.removeItem('courseconnect_journal_entries'); } catch { /* storage blocked */ }
    setUser(null);
    setWbOverride({});
    queryClient.clear(); // never show one person's cached data to the next
  }, [queryClient]);

  // Who is logged in? (the cookie from a previous visit)
  const refreshUser = useCallback(() => api.get('/auth/session', { silent: true })
    .then((res) => setUser(res.data.user))
    .catch(() => setUser(null)), []);
  useEffect(() => {
    refreshUser().finally(() => setAuthChecked(true));
  }, [refreshUser]);

  // Session ended on the server (expired token, deleted account).
  useEffect(() => {
    const onExpired = () => {
      clearSession();
      setAuthMode('login');
      setIsAuthOpen(true);
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clearSession]);

  useEffect(() => {
    document.title = `${PAGE_TITLES[activeTab] || 'Page not found'} · Skill Nova`;
  }, [activeTab]);

  const handleOpenAuth = (mode = 'login') => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  };

  const handleAuthSuccess = (userData) => {
    queryClient.clear();
    setWbOverride({});
    setUser(userData);
    setAuthChecked(true);
    // Stay on the page they were trying to open, else go to their home page.
    const wanted = tabForPath(location.pathname);
    const allowed = wanted && !PUBLIC_TABS.includes(wanted)
      && (SHARED_TABS.includes(wanted) || (userData.role === 'counsellor') === (wanted === 'counsellor'));
    navigate(allowed ? location.pathname : homeFor(userData));
  };

  const handleLogout = async () => {
    try { await api.post('/auth/logout', {}, { silent: true }); } catch { /* still log out here */ }
    clearSession();
    navigate('/');
  };

  /** After "log out everywhere" or deleting the account (the server already ended the session). */
  const handleLoggedOut = useCallback((message) => {
    clearSession();
    navigate('/');
    if (message) notify(message);
  }, [clearSession, navigate]);

  // WellbeingHub reports a new result right away; then reload the saved data.
  const setWbiBand = useCallback((band) => {
    setWbOverride((o) => ({ ...o, band }));
    queryClient.invalidateQueries({ queryKey: keys.checkins });
    queryClient.invalidateQueries({ queryKey: keys.dashboard });
  }, [queryClient]);
  const setWbiScore = useCallback((score) => setWbOverride((o) => ({ ...o, score })), []);

  /** Wrap a page: wait for the login check, ask guests to log in, keep each role in its area. */
  const guard = useMemo(() => (tab, element) => {
    if (!authChecked) return <Spinner label="Checking your session…" />;
    if (!user) return <AuthGate onOpenAuth={handleOpenAuth} featureName={FEATURE_LABELS[tab]} />;
    if (SHARED_TABS.includes(tab)) return element;
    if (tab === 'counsellor' && user.role !== 'counsellor') return <Navigate to={TAB_PATHS.dashboard} replace />;
    if (tab !== 'counsellor' && user.role === 'counsellor') return <Navigate to={TAB_PATHS.counsellor} replace />;
    return element;
  }, [authChecked, user]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        wbiBand={wbiBand}
        user={user}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      {/* Main content, offset by the left sidebar on md+ screens */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64 lg:pl-72 transition-all">
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {offline && (
            <div role="alert" className="mb-4 bg-amber-500/10 border border-amber-500/40 rounded-xl px-4 py-2.5 text-xs text-amber-100">
              You are offline: your data cannot load until the connection is back. If you need help right now, call <strong>Tele-MANAS 14416</strong> (24/7, free) or <strong>112</strong>.
            </div>
          )}
          {user && !user.emailVerified && activeTab !== 'settings' && activeTab !== 'verifyEmail' && (
            <div role="status" className="mb-4 bg-sky-500/10 border border-sky-500/30 rounded-xl px-4 py-2.5 text-xs text-sky-100 flex flex-wrap items-center justify-between gap-2">
              <span>Please confirm your email ({user.email}) using the link we sent you.</span>
              <button onClick={() => navigate(TAB_PATHS.settings)} className="font-semibold text-sky-300 hover:text-sky-200">Resend link</button>
            </div>
          )}
          {activeTab !== 'landing' && <h1 className="sr-only">{PAGE_TITLES[activeTab] || 'Page not found'}</h1>}
          <Routes>
            <Route
              path="/"
              element={<LandingPage onGetStarted={() => navigate(user ? homeFor(user) : TAB_PATHS.dashboard)} onOpenAuth={handleOpenAuth} user={user} />}
            />
            <Route
              path={TAB_PATHS.dashboard}
              element={guard('dashboard', <Dashboard setActiveTab={setActiveTab} wbiBand={wbiBand} wbiScore={wbiScore} user={user} onOpenAuth={handleOpenAuth} />)}
            />
            <Route path={TAB_PATHS.roadmap} element={guard('roadmap', <RoadmapView wbiBand={wbiBand} user={user} />)} />
            <Route path={TAB_PATHS.tutor} element={guard('tutor', <AITutor user={user} />)} />
            <Route path={TAB_PATHS.interview} element={guard('interview', <MockInterview user={user} />)} />
            <Route path={TAB_PATHS.focus} element={guard('focus', <FocusModeDojo user={user} />)} />
            <Route path={TAB_PATHS.resume} element={guard('resume', <ResumeAnalyzer user={user} />)} />
            <Route path={TAB_PATHS.quizzes} element={guard('quizzes', <Quizzes user={user} />)} />
            <Route path={TAB_PATHS.practice} element={guard('practice', <CodingPractice />)} />
            <Route path={TAB_PATHS.applications} element={guard('applications', <JobTracker />)} />
            <Route
              path={TAB_PATHS.wellbeing}
              element={guard('wellbeing', (
                <WellbeingHub wbiBand={wbiBand} setWbiBand={setWbiBand} wbiScore={wbiScore} setWbiScore={setWbiScore} user={user} onUserChange={setUser} />
              ))}
            />
            <Route path={TAB_PATHS.counsellor} element={guard('counsellor', <CounsellorDashboard user={user} />)} />
            <Route
              path={TAB_PATHS.settings}
              element={guard('settings', <Settings user={user} onUserChange={setUser} onLoggedOut={handleLoggedOut} />)}
            />
            <Route path={TAB_PATHS.forgotPassword} element={<ForgotPassword onLogin={() => { navigate('/'); handleOpenAuth('login'); }} />} />
            <Route path={TAB_PATHS.resetPassword} element={<ResetPassword onLogin={() => { clearSession(); navigate('/'); handleOpenAuth('login'); }} />} />
            <Route path={TAB_PATHS.verifyEmail} element={<VerifyEmail onDone={refreshUser} />} />
            <Route path={TAB_PATHS.privacy} element={<PrivacyPage />} />
            <Route path="*" element={<NotFound onHome={() => navigate(user ? homeFor(user) : '/')} />} />
          </Routes>
        </main>

        <footer className="bg-slate-950/90 border-t border-slate-800/80 py-5 text-center text-xs text-slate-400">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>Skill Nova Student Eco - Unified Career Readiness & Clinical Wellbeing</span>
            <nav aria-label="Footer" className="flex items-center gap-4">
              <button onClick={() => navigate(TAB_PATHS.privacy)} className="text-slate-300 hover:text-white underline-offset-2 hover:underline">Privacy</button>
              {user && <button onClick={() => setFeedbackOpen(true)} className="text-sky-300 hover:text-sky-200 font-semibold">Send feedback</button>}
              <span className="text-slate-400">Crisis? Tele-MANAS 14416</span>
            </nav>
          </div>
        </footer>
      </div>

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onForgotPassword={() => { setIsAuthOpen(false); navigate(TAB_PATHS.forgotPassword); }}
        initialMode={authMode}
      />
      {user && <PilotConsent user={user} onUserChange={setUser} />}
      <FeedbackDialog open={feedbackOpen} onClose={closeFeedback} page={location.pathname} />
      <Toaster />
    </div>
  );
}
