// One place for every page's URL. Screens still call setActiveTab('roadmap');
// the app turns that into navigate('/roadmaps').

export const TAB_PATHS = {
  landing: '/',
  dashboard: '/dashboard',
  roadmap: '/roadmaps',
  tutor: '/tutor',
  interview: '/interview',
  focus: '/focus',
  resume: '/resume',
  quizzes: '/quizzes',
  practice: '/practice',
  applications: '/applications',
  wellbeing: '/wellbeing',
  counsellor: '/counsellor',
  settings: '/settings',
  // Public pages reached from emails
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  verifyEmail: '/verify-email',
  privacy: '/privacy',
};

/** Pages anyone can open without logging in. */
export const PUBLIC_TABS = ['landing', 'forgotPassword', 'resetPassword', 'verifyEmail', 'privacy'];
/** Pages both roles may open. */
export const SHARED_TABS = ['settings'];

/** '/roadmaps/abc' -> 'roadmap'; unknown -> null */
export function tabForPath(pathname) {
  if (pathname === '/') return 'landing';
  const entry = Object.entries(TAB_PATHS).find(([, p]) => p !== '/' && (pathname === p || pathname.startsWith(p + '/')));
  return entry ? entry[0] : null;
}

export const PAGE_TITLES = {
  landing: 'Home',
  dashboard: 'Dashboard',
  roadmap: 'Skill Roadmaps',
  tutor: 'AI Tutor',
  interview: 'Mock Interview',
  focus: 'Deep Focus Mode',
  resume: 'Resume Analyzer',
  quizzes: 'Quizzes',
  practice: 'Coding Practice',
  applications: 'Job Tracker',
  wellbeing: 'Mental Wellbeing',
  counsellor: 'Counsellor View',
  settings: 'Settings & Privacy',
  forgotPassword: 'Forgot password',
  resetPassword: 'Reset password',
  verifyEmail: 'Confirm email',
  privacy: 'Privacy notice',
};

/** Where each role lands after logging in. */
export const homeFor = (user) => (user?.role === 'counsellor' ? TAB_PATHS.counsellor : TAB_PATHS.dashboard);
