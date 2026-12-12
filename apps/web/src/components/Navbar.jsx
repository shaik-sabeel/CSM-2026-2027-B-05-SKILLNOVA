import React, { useState } from 'react';
import NotificationBell from './ui/NotificationBell';
import { 
  BookOpen, Brain, FileText, Video, Award, HeartPulse, 
  Users, Sparkles, LogIn, LogOut, Home, Flame, Lock, UserPlus,
  Menu, X, ShieldCheck, ChevronRight, Settings, Code2, Briefcase
} from 'lucide-react';

export default function Navbar({ 
  activeTab, 
  setActiveTab, 
  wbiBand = 'Green', 
  user, 
  onOpenAuth, 
  onLogout 
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isCounsellor = user?.role === 'counsellor';

  // Two roles: counsellors get their own area; students get the learning + wellbeing tools.
  const studentNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Sparkles, badge: 'Overview' },
    { id: 'roadmap', label: 'Skill Roadmaps', icon: BookOpen },
    { id: 'tutor', label: 'RAG AI Tutor', icon: Brain, badge: 'Grounded' },
    { id: 'interview', label: '30-Min Interview', icon: Video },
    { id: 'focus', label: 'Deep Focus Mode', icon: Flame, badge: 'Live AI' },
    { id: 'resume', label: 'Resume Analyzer', icon: FileText },
    { id: 'quizzes', label: 'Adaptive Quizzes', icon: Award },
    { id: 'practice', label: 'Coding Practice', icon: Code2 },
    { id: 'applications', label: 'Job Tracker', icon: Briefcase },
    { id: 'wellbeing', label: 'Mental Sanctuary', icon: HeartPulse, badge: 'Wellness' },
    { id: 'settings', label: 'Settings & Privacy', icon: Settings },
  ];
  const counsellorNavItems = [
    { id: 'counsellor', label: 'Counsellor View', icon: Users, badge: 'Counsellor' },
    { id: 'settings', label: 'Settings & Privacy', icon: Settings },
  ];
  const authenticatedNavItems = isCounsellor ? counsellorNavItems : studentNavItems;

  const getBandStyles = (band) => {
    switch (band) {
      case 'Red': 
        return {
          bg: 'bg-red-500/15',
          text: 'text-red-400',
          border: 'border-red-500/30',
          dot: 'bg-red-500',
          label: 'Critical Support'
        };
      case 'Amber': 
        return {
          bg: 'bg-amber-500/15',
          text: 'text-amber-400',
          border: 'border-amber-500/30',
          dot: 'bg-amber-500',
          label: 'Moderate Fatigue'
        };
      case 'Unassessed': 
        return {
          bg: 'bg-slate-800',
          text: 'text-slate-400',
          border: 'border-slate-700',
          dot: 'bg-slate-500',
          label: 'Take Assessment'
        };
      default: 
        return {
          bg: 'bg-emerald-500/15',
          text: 'text-emerald-400',
          border: 'border-emerald-500/30',
          dot: 'bg-emerald-500',
          label: 'Optimal Balance'
        };
    }
  };

  const handleNavClick = (itemId) => {
    if (!user && itemId !== 'landing') {
      onOpenAuth('register');
      setMobileMenuOpen(false);
      return;
    }
    setActiveTab(itemId);
    setMobileMenuOpen(false);
  };

  const bandStyle = getBandStyles(wbiBand);

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4 overflow-y-auto scrollbar-none">
      {/* Top Section: Logo & Platform Identity */}
      <div className="space-y-4">
        {/* Brand Header */}
        <div 
          className="flex items-center space-x-3 cursor-pointer p-2 rounded-2xl hover:bg-slate-800/60 transition group"
          onClick={() => handleNavClick('landing')}
        >
          <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-sky-500 via-indigo-600 to-teal-400 flex items-center justify-center p-2.5 shadow-lg shadow-sky-500/25 group-hover:scale-105 transition-transform shrink-0">
            <Brain className="h-6 w-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <span className="text-lg font-extrabold bg-gradient-to-r from-sky-400 via-indigo-200 to-teal-300 bg-clip-text text-transparent truncate tracking-tight">
                Skill Nova
              </span>
            </div>
            <span className="block text-[10px] text-sky-400/90 font-bold tracking-widest uppercase truncate -mt-0.5">
              Student Eco AI
            </span>
          </div>
        </div>

        {/* Mental Wellbeing Band Quick Pill (students only) */}
        {user && isCounsellor ? (
          <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-xs space-y-1">
            <div className="flex items-center space-x-1.5 text-sky-300 font-bold text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Counsellor Account</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight">Aggregated wellbeing and consented alerts only.</p>
          </div>
        ) : user ? (
          <div 
            onClick={() => handleNavClick('wellbeing')}
            className={`p-3 rounded-2xl border ${bandStyle.bg} ${bandStyle.border} cursor-pointer transition hover:opacity-90 shadow-sm`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-semibold text-[11px] flex items-center space-x-1.5">
                <HeartPulse className={`h-3.5 w-3.5 ${bandStyle.text} animate-pulse`} />
                <span>Wellbeing Index</span>
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${bandStyle.bg} ${bandStyle.text} border ${bandStyle.border}`}>
                {wbiBand}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className={`text-xs font-bold ${bandStyle.text} truncate`}>
                {bandStyle.label}
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 text-xs text-slate-400 space-y-1">
            <div className="flex items-center space-x-1.5 text-amber-400 font-bold text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Student Ecosystem</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight">
              EdTech Career Readiness & Clinical Wellbeing platform.
            </p>
          </div>
        )}

        {/* Navigation Section */}
        <div className="space-y-1 pt-1">
          <div className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Navigation Menu
          </div>

          {/* Home Button */}
          <button
            id="nav-btn-landing"
            onClick={() => handleNavClick('landing')}
            className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'landing'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm shadow-sky-500/10 font-bold'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
            }`}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Home Overview</span>
          </button>

          {/* Authenticated Feature List */}
          {user ? (
            authenticatedNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              
              let activeColorClass = 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm';
              if (item.id === 'wellbeing') {
                activeColorClass = 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm';
              } else if (item.id === 'focus') {
                activeColorClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm';
              } else if (item.id === 'tutor') {
                activeColorClass = 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-sm';
              }

              return (
                <button
                  key={item.id}
                  id={`nav-btn-${item.id}`}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                    isActive 
                      ? `${activeColorClass} font-bold` 
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center space-x-3 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider ${
                      isActive ? 'bg-white/10 text-white' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            /* Unauthenticated Teaser List */
            <div className="pt-2 space-y-2">
              <div className="p-3 rounded-2xl bg-slate-900/90 border border-amber-500/30 space-y-2">
                <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>Platform Modules Locked</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Register free to unlock RAG AI Tutor, Deep Focus Guardian, Mock Interviews & Mental Health Sanctuary.
                </p>
                <button
                  onClick={() => onOpenAuth('register')}
                  className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-extrabold text-xs shadow-md shadow-sky-500/20 transition flex items-center justify-center space-x-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Register to Unlock</span>
                </button>
              </div>

              {/* Disabled feature items preview */}
              {authenticatedNavItems.slice(0, 5).map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    onClick={() => onOpenAuth('register')}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-400 cursor-pointer hover:bg-slate-800/40 transition"
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </div>
                    <Lock className="h-3 w-3 text-slate-600" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section: User Profile & Authentication */}
      <div className="pt-4 border-t border-slate-800/80 space-y-3">
        {user ? (
          <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-xs shrink-0 shadow-sm">
                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate leading-tight">
                  {user.name}
                </span>
                <span className="text-[10px] text-sky-400 capitalize font-medium truncate block">
                  {user.role} • {user.email ? user.email.split('@')[0] : 'Student'}
                </span>
              </div>
            </div>
            <div className="hidden md:block"><NotificationBell align="up" /></div>
            <button 
              onClick={onLogout}
              title="Log Out"
              className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 p-2 rounded-xl transition shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button 
              onClick={() => onOpenAuth('login')}
              className="w-full flex items-center justify-center space-x-2 text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 py-2.5 rounded-xl border border-slate-700 transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Log In</span>
            </button>
            <button 
              onClick={() => onOpenAuth('register')}
              className="w-full flex items-center justify-center space-x-2 text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 py-2.5 rounded-xl shadow-lg shadow-sky-500/20 transition"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Register Account</span>
            </button>
          </div>
        )}

        <div className="text-[10px] text-slate-400 text-center font-medium">
          Skill Nova v2.0 • Student Eco
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Header (Screens < md) */}
      <header className="md:hidden bg-slate-900/95 backdrop-blur-md border-b border-slate-800 sticky top-0 z-40 px-4 py-3 flex items-center justify-between">
        <div 
          className="flex items-center space-x-2.5 cursor-pointer"
          onClick={() => setActiveTab('landing')}
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center p-2 shadow-md">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-base font-extrabold bg-gradient-to-r from-sky-400 to-indigo-300 bg-clip-text text-transparent">
              Skill Nova
            </span>
            <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-wider -mt-1">
              Student Eco
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {user && <NotificationBell align="right" />}
          {user && !isCounsellor && (
            <div className={`px-2.5 py-1 rounded-full border text-[10px] font-bold flex items-center space-x-1 ${bandStyle.bg} ${bandStyle.text} ${bandStyle.border}`}>
              <HeartPulse className="h-3 w-3 animate-pulse" />
              <span>{wbiBand}</span>
            </div>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white border border-slate-700 transition"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div 
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity" 
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-slate-900 border-r border-slate-800 h-full shadow-2xl z-10">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Desktop Left Sidebar (Fixed on md+ screens) */}
      <aside className="hidden md:flex md:w-64 lg:w-72 flex-col fixed left-0 top-0 bottom-0 h-screen z-40 bg-slate-900/95 border-r border-slate-800 backdrop-blur-xl shadow-xl">
        {sidebarContent}
      </aside>
    </>
  );
}
