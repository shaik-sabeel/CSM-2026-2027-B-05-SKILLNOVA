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
import WellbeingHub from './components/WellbeingHub';
import CounsellorDashboard from './components/CounsellorDashboard';
import AuthModal from './components/AuthModal';
import AuthGate from './components/AuthGate';
import NotFound from './components/NotFound';
import { Spinner, Toaster } from './components/ui/Status';
import api, { TOKEN_KEY } from './services/api';
import { PAGE_TITLES, TAB_PATHS, homeFor, tabForPath } from './lib/routes';
import { keys, latestWellbeing, useCheckins } from './lib/queries';

const FEATURE_LABELS = {
  dashboard: 'Student Career Dashboard',
  roadmap: 'Skill Roadmap Generator',
  tutor: 'AI Tutor',
  interview: '30-Minute AI Mock Interview',
  focus: 'AI Deep Focus Mode (Pomodoro + Distraction Guardian)',
  resume: 'AI Resume & ATS Analyzer',
  quizzes: 'Adaptive Technical Quizzes',
  wellbeing: 'Mental Wellbeing Sanctuary',
  counsellor: 'Counsellor View',
};

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(!localStorage.getItem(TOKEN_KEY));
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  // Set right after a new check-in so the band updates before the check-ins reload.
  const [wbOverride, setWbOverride] = useState({});

  const isStudent = user?.role === 'student';
  const checkins = useCheckins(!!user && isStudent);
  const fromCheckins = latestWellbeing(checkins.data);
  const wbiBand = wbOverride.band ?? fromCheckins.band;
  const wbiScore = wbOverride.score !== undefined ? wbOverride.score : fromCheckins.score;

  const activeTab = tabForPath(location.pathname) || 'landing';
  const setActiveTab = useCallback((tab) => navigate(TAB_PATHS[tab] || '/'), [navigate]);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('courseconnect_user');
    setUser(null);
    setWbOverride({});
    queryClient.clear(); // never show one person's cached data to the next
  }, [queryClient]);

  // Who is logged in? (token from a previous visit)
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api.get('/auth/me', { silent: true })
      .then((res) => setUser(res.data))
      .catch(() => clearSession())
      .finally(() => setAuthChecked(true));
  }, [clearSession]);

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
    const allowed = wanted && wanted !== 'landing' && (userData.role === 'counsellor') === (wanted === 'counsellor');
    navigate(allowed ? location.pathname : homeFor(userData));
  };

  const handleLogout = () => {
    clearSession();
    navigate('/');
  };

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
            <Route
              path={TAB_PATHS.wellbeing}
              element={guard('wellbeing', (
                <WellbeingHub wbiBand={wbiBand} setWbiBand={setWbiBand} wbiScore={wbiScore} setWbiScore={setWbiScore} user={user} />
              ))}
            />
            <Route path={TAB_PATHS.counsellor} element={guard('counsellor', <CounsellorDashboard user={user} />)} />
            <Route path="*" element={<NotFound onHome={() => navigate(user ? homeFor(user) : '/')} />} />
          </Routes>
        </main>

        <footer className="bg-slate-950/90 border-t border-slate-800/80 py-5 text-center text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>Skill Nova Student Eco - Unified Career Readiness & Clinical Wellbeing</span>
            <span className="text-slate-400 font-medium">Built with React, FastAPI, Machine Learning & Node.js</span>
          </div>
        </footer>
      </div>

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        initialMode={authMode}
      />
      <Toaster />
    </div>
  );
}
