// Public account pages reached from email links: forgot password, reset
// password (/reset-password?token=...) and confirm email (/verify-email?token=...).
import React, { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Loader2, Mail, MailCheck } from 'lucide-react';
import api, { errorMessage } from '../../services/api';

export function AuthCard({ icon: Icon, title, children }) {
  return (
    <div className="max-w-md mx-auto py-10">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
            <Icon className="h-5 w-5 text-sky-400" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-white">{title}</h1>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, ...props }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-semibold text-slate-300">{label}</label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...props}
        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500 disabled:opacity-60"
      />
      {hint && <p id={`${id}-hint`} className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function SubmitButton({ loading, children, tone = 'sky', ...props }) {
  const tones = {
    sky: 'bg-sky-500 hover:bg-sky-400',
    red: 'bg-red-600 hover:bg-red-500',
  };
  return (
    <button
      type="submit"
      disabled={loading}
      {...props}
      className={`${tones[tone]} disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Notice({ tone = 'ok', children }) {
  const cls = tone === 'ok'
    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
    : 'bg-red-500/10 border-red-500/40 text-red-200';
  return <p role={tone === 'ok' ? 'status' : 'alert'} className={`border rounded-xl px-3 py-2 text-xs ${cls}`}>{children}</p>;
}

export function ForgotPassword({ onLogin }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ loading: false, done: '', error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ loading: true, done: '', error: '' });
    try {
      const res = await api.post('/auth/forgot-password', { email }, { silent: true });
      setState({ loading: false, done: res.data.message, error: '' });
    } catch (err) {
      setState({ loading: false, done: '', error: errorMessage(err) });
    }
  };

  return (
    <AuthCard icon={Mail} title="Forgot your password?">
      <p className="text-sm text-slate-400">Enter your account email. We will send you a link to choose a new password.</p>
      {state.done ? (
        <>
          <Notice>{state.done}</Notice>
          <p className="text-xs text-slate-500">The link works once and expires in 1 hour. Check your spam folder too.</p>
          <button onClick={onLogin} className="text-sm text-sky-400 hover:text-sky-300 font-semibold">Back to log in</button>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Field label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {state.error && <Notice tone="error">{state.error}</Notice>}
          <SubmitButton loading={state.loading}>Send reset link</SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPassword({ onLogin }) {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [state, setState] = useState({ loading: false, done: '', error: '' });

  const submit = async (e) => {
    e.preventDefault();
    if (password !== again) return setState({ loading: false, done: '', error: 'The two passwords are not the same.' });
    setState({ loading: true, done: '', error: '' });
    try {
      const res = await api.post('/auth/reset-password', { token, password }, { silent: true });
      setState({ loading: false, done: res.data.message, error: '' });
    } catch (err) {
      setState({ loading: false, done: '', error: errorMessage(err) });
    }
  };

  if (!token) {
    return (
      <AuthCard icon={KeyRound} title="Reset link missing">
        <Notice tone="error">This page needs the link from your email. Please open the link again or ask for a new one.</Notice>
      </AuthCard>
    );
  }

  return (
    <AuthCard icon={KeyRound} title="Choose a new password">
      {state.done ? (
        <>
          <Notice>{state.done}</Notice>
          <SubmitButton type="button" onClick={onLogin}>Log in</SubmitButton>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Field label="New password" type="password" required minLength={8} autoComplete="new-password"
            hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
          <Field label="Type it again" type="password" required minLength={8} autoComplete="new-password"
            value={again} onChange={(e) => setAgain(e.target.value)} />
          {state.error && <Notice tone="error">{state.error}</Notice>}
          <SubmitButton loading={state.loading}>Save new password</SubmitButton>
          <p className="text-[11px] text-slate-500">You will be logged out on all devices and can log in with the new password.</p>
        </form>
      )}
    </AuthCard>
  );
}

export function VerifyEmail({ onDone }) {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState({ loading: !!token, done: '', error: token ? '' : 'This page needs the link from your email.' });
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return; // StrictMode runs effects twice; the link works only once
    sent.current = true;
    api.post('/auth/verify-email', { token }, { silent: true })
      .then((res) => { setState({ loading: false, done: res.data.message, error: '' }); onDone?.(); })
      .catch((err) => setState({ loading: false, done: '', error: errorMessage(err) }));
  }, [token, onDone]);

  return (
    <AuthCard icon={state.done ? CheckCircle2 : MailCheck} title="Confirm your email">
      {state.loading && <p className="text-sm text-slate-400 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Confirming…</p>}
      {state.done && <Notice>{state.done}</Notice>}
      {state.error && <Notice tone="error">{state.error} You can send a new link from Settings.</Notice>}
    </AuthCard>
  );
}
