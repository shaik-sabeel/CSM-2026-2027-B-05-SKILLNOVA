// Settings & Privacy: profile, email confirmation, consent (students),
// password, log out everywhere, download my data, delete my account.
import React, { useState } from 'react';
import { Bell, Download, FlaskConical, KeyRound, LogOut, MailWarning, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import api, { errorMessage } from '../../services/api';
import { Field, Notice, SubmitButton } from './AccountPages';

function Section({ icon: Icon, title, description, children, danger }) {
  return (
    <section className={`bg-slate-800 border rounded-2xl p-5 sm:p-6 space-y-4 ${danger ? 'border-red-500/40' : 'border-slate-700'}`}>
      <div className="flex items-start gap-3">
        <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${danger ? 'text-red-400' : 'text-sky-400'}`} aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-white">{title}</h2>
          {description && <p className="text-xs text-slate-400 mt-0.5">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Small hook for one form: loading flag + success / error message. */
function useAction() {
  const [state, setState] = useState({ loading: false, ok: '', error: '' });
  const run = async (fn) => {
    setState({ loading: true, ok: '', error: '' });
    try {
      const ok = await fn();
      setState({ loading: false, ok: ok || 'Saved.', error: '' });
      return true;
    } catch (err) {
      setState({ loading: false, ok: '', error: errorMessage(err) });
      return false;
    }
  };
  const message = (state.ok && <Notice>{state.ok}</Notice>) || (state.error && <Notice tone="error">{state.error}</Notice>);
  return [state, run, message];
}

function Toggle({ checked, onChange, label, description, disabled }) {
  return (
    <label className="flex items-start justify-between gap-4 py-3 border-t border-slate-700/60 first:border-t-0 cursor-pointer">
      <span>
        <span className="block text-sm font-semibold text-slate-100">{label}</span>
        <span className="block text-xs text-slate-400 mt-0.5">{description}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-9 shrink-0 appearance-none rounded-full bg-slate-600 checked:bg-emerald-500 relative cursor-pointer transition
          before:content-[''] before:absolute before:top-0.5 before:left-0.5 before:h-4 before:w-4 before:rounded-full before:bg-white before:transition
          checked:before:translate-x-4 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
      />
    </label>
  );
}

export default function Settings({ user, onUserChange, onLoggedOut }) {
  const isStudent = user.role === 'student';

  // Profile
  const [profile, setProfile] = useState({
    name: user.name || '',
    targetRole: user.targetRole || '',
    level: user.level || 'beginner',
    weeklyHours: user.weeklyHours || 10,
  });
  const [profileState, runProfile, profileMsg] = useAction();
  const saveProfile = (e) => {
    e.preventDefault();
    runProfile(async () => {
      const body = isStudent ? { ...profile, weeklyHours: Number(profile.weeklyHours) } : { name: profile.name };
      const res = await api.patch('/users/profile', body, { silent: true });
      onUserChange(res.data.user);
      return 'Profile saved.';
    });
  };

  // Email confirmation
  const [emailState, runEmail, emailMsg] = useAction();

  // Consent
  const [consentState, runConsent, consentMsg] = useAction();
  const setConsent = (key, value) => runConsent(async () => {
    const res = await api.patch('/users/profile', { consent: { [key]: value } }, { silent: true });
    onUserChange(res.data.user);
    return 'Your choice is saved.';
  });

  // Pilot study choice
  const [pilotState, runPilot, pilotMsg] = useAction();

  // Notification choices
  const [notifState, runNotif, notifMsg] = useAction();
  const setNotif = (key, value) => runNotif(async () => {
    const res = await api.patch('/users/profile', { notifications: { [key]: value } }, { silent: true });
    onUserChange(res.data.user);
    return 'Saved.';
  });

  // Password
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', again: '' });
  const [pwState, runPw, pwMsg] = useAction();
  const changePassword = (e) => {
    e.preventDefault();
    runPw(async () => {
      if (pw.newPassword !== pw.again) throw new Error('The two new passwords are not the same.');
      const res = await api.post('/users/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword }, { silent: true });
      setPw({ currentPassword: '', newPassword: '', again: '' });
      return res.data.message;
    });
  };

  // Sessions
  const [allState, runAll, allMsg] = useAction();
  const logoutEverywhere = () => runAll(async () => {
    await api.post('/auth/logout-all', {}, { silent: true });
    onLoggedOut();
  });

  // My data
  const [exportState, runExport, exportMsg] = useAction();
  const downloadData = () => runExport(async () => {
    const res = await api.get('/users/me/export', { silent: true });
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skillnova-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return 'Your data file has been downloaded.';
  });

  // Delete
  const [del, setDel] = useState({ password: '', confirm: '' });
  const [delState, runDel, delMsg] = useAction();
  const deleteAccount = (e) => {
    e.preventDefault();
    runDel(async () => {
      await api.delete('/users/me', { data: del, silent: true });
      onLoggedOut('Your account and all your data have been deleted.');
    });
  };

  const consentDate = user.consent?.updatedAt ? new Date(user.consent.updatedAt).toLocaleString() : null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h2 className="text-2xl font-bold text-white">Settings & Privacy</h2>
        <p className="text-sm text-slate-400">{user.email} · {isStudent ? 'Student' : 'Counsellor'} account</p>
      </header>

      {!user.emailVerified && (
        <Section icon={MailWarning} title="Confirm your email" description="We sent a link when you signed up. Confirming lets you reset your password if you forget it.">
          <button
            onClick={() => runEmail(async () => (await api.post('/auth/resend-verification', {}, { silent: true })).data.message)}
            disabled={emailState.loading}
            className="text-sm font-semibold text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/40 rounded-xl px-4 py-2 disabled:opacity-60"
          >
            Send a new confirmation link
          </button>
          {emailMsg}
        </Section>
      )}

      <Section icon={UserCog} title="Profile">
        <form onSubmit={saveProfile} className="space-y-3">
          <Field label="Your name" required maxLength={80} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          {isStudent && (
            <div className="grid sm:grid-cols-3 gap-3">
              <Field label="Target role" maxLength={80} value={profile.targetRole} onChange={(e) => setProfile({ ...profile, targetRole: e.target.value })} />
              <label className="block space-y-1">
                <span className="block text-xs font-semibold text-slate-300">Level</span>
                <select
                  value={profile.level}
                  onChange={(e) => setProfile({ ...profile, level: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </label>
              <Field label="Study hours per week" type="number" min={1} max={80} value={profile.weeklyHours}
                onChange={(e) => setProfile({ ...profile, weeklyHours: e.target.value })} />
            </div>
          )}
          {profileMsg}
          <SubmitButton loading={profileState.loading}>Save profile</SubmitButton>
        </form>
      </Section>

      {isStudent && (
        <Section
          icon={ShieldCheck}
          title="Privacy & consent"
          description="You decide what happens with your wellbeing information. You can change these at any time."
        >
          <div>
            <Toggle
              label="Save my wellbeing check-ins"
              description="Keeps your check-in history so we can show trends, warn early about burnout and lighten your study plan when you are stressed. If off, each check-in is shown to you and then not stored."
              checked={!!user.consent?.wellbeing}
              disabled={consentState.loading}
              onChange={(v) => setConsent('wellbeing', v)}
            />
            <Toggle
              label="Share my name with the campus counsellor if I may be in crisis"
              description="If something you write suggests you may be unsafe, the counsellor sees your name and the date so they can reach out. Without this, counsellors only see anonymous totals (from groups of 5 or more students). Your journal text is never shown."
              checked={!!user.consent?.counsellorShare}
              disabled={consentState.loading}
              onChange={(v) => setConsent('counsellorShare', v)}
            />
            <Toggle
              label="Mental Guru: use AI replies"
              description="Your Guru messages are sent to an AI service (Groq) to write a personal reply; they are not stored by Skill Nova. If off, Guru uses prepared offline replies. Crisis messages always get the safety screen with helplines, never an AI reply."
              checked={!!user.consent?.guruAi}
              disabled={consentState.loading}
              onChange={(v) => setConsent('guruAi', v)}
            />
          </div>
          {consentMsg}
          {consentDate && <p className="text-[11px] text-slate-400">Last changed: {consentDate}</p>}
          <p className="text-[11px] text-slate-400">
            If you are in crisis, helpline numbers are always shown to you, whatever you choose here. Tele-MANAS: 14416 (24/7, free).
          </p>
        </Section>
      )}

      <Section icon={Bell} title="Notifications" description="The bell in the menu always shows your notifications. Choose what we also send by email.">
        <div>
          <Toggle
            label="Email me reminders"
            description="Counselling sessions (a day and an hour before), application deadlines, and for counsellors new or overdue crisis alerts. Emails never contain private details."
            checked={user.notifications?.emailReminders !== false}
            disabled={notifState.loading}
            onChange={(v) => setNotif('emailReminders', v)}
          />
          {isStudent && (
            <Toggle
              label="Remind me to check in"
              description="A gentle note in the app if you have not done a wellbeing check-in for 3 days."
              checked={!!user.notifications?.checkinReminders}
              disabled={notifState.loading}
              onChange={(v) => setNotif('checkinReminders', v)}
            />
          )}
        </div>
        {notifMsg}
      </Section>

      {user.pilot?.active && (
        <Section icon={FlaskConical} title="Pilot study" description="Help us learn whether Skill Nova works. Only totals for the whole group are used, never your name or wellbeing answers.">
          <Toggle
            label="Take part in the pilot study"
            description="You can change this any time. Saying no changes nothing in the app."
            checked={user.pilot.consent === true}
            disabled={pilotState.loading}
            onChange={(v) => runPilot(async () => {
              const res = await api.patch('/users/profile', { pilotConsent: v }, { silent: true });
              onUserChange(res.data.user);
              return 'Saved.';
            })}
          />
          <a href="/privacy#pilot" className="text-xs text-sky-300 underline">What the pilot study means</a>
          {pilotMsg}
        </Section>
      )}

      <Section icon={KeyRound} title="Password">
        <form onSubmit={changePassword} className="space-y-3">
          <Field label="Current password" type="password" required autoComplete="current-password"
            value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="New password" type="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters."
              value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            <Field label="Type the new password again" type="password" required minLength={8} autoComplete="new-password"
              value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} />
          </div>
          {pwMsg}
          <SubmitButton loading={pwState.loading}>Change password</SubmitButton>
        </form>
      </Section>

      <Section icon={LogOut} title="Log out everywhere" description="Used a shared or lab computer? This logs you out on every device, including this one.">
        <button
          onClick={logoutEverywhere}
          disabled={allState.loading}
          className="text-sm font-semibold text-slate-100 bg-slate-700 hover:bg-slate-600 border border-slate-600 rounded-xl px-4 py-2 disabled:opacity-60"
        >
          Log out on all devices
        </button>
        {allMsg}
      </Section>

      <Section icon={Download} title="Download my data" description="A file with everything Skill Nova stores about you: profile, roadmaps, check-ins and journal, interview, resume and quiz results.">
        <button
          onClick={downloadData}
          disabled={exportState.loading}
          className="text-sm font-semibold text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/40 rounded-xl px-4 py-2 disabled:opacity-60"
        >
          Download my data (.json)
        </button>
        {exportMsg}
      </Section>

      <Section icon={Trash2} title="Delete my account" description="Deletes your account and all your data for good. This cannot be undone. Download your data first if you want a copy." danger>
        <form onSubmit={deleteAccount} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Your password" type="password" required autoComplete="current-password"
              value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} />
            <Field label='Type "DELETE" to confirm' required autoComplete="off"
              value={del.confirm} onChange={(e) => setDel({ ...del, confirm: e.target.value })} />
          </div>
          {delMsg}
          <SubmitButton tone="red" loading={delState.loading} disabled={delState.loading || del.confirm !== 'DELETE'}>
            Delete my account forever
          </SubmitButton>
        </form>
      </Section>
    </div>
  );
}
