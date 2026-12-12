// Shared loading / error / empty pieces so every page looks the same while waiting or failing.
import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';
import { errorMessage } from '../../services/api';

export function Spinner({ label = 'Loading…', className = '' }) {
  return (
    <div role="status" aria-live="polite" className={`flex items-center justify-center gap-2 text-slate-400 text-sm py-10 ${className}`}>
      <Loader2 className="h-5 w-5 animate-spin text-sky-400" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorNotice({ error, onRetry, title = 'Could not load this section' }) {
  return (
    <div role="alert" className="bg-red-500/10 border border-red-500/40 rounded-xl p-4 flex items-start gap-3">
      <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-red-300">{title}</p>
        <p className="text-xs text-red-200/80 mt-0.5 break-words">{errorMessage(error)}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="text-xs font-semibold text-red-200 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg px-3 py-1.5 flex items-center gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}

/** Show a green message in the corner, e.g. notify('Saved'). */
export const notify = (text) => window.dispatchEvent(new CustomEvent('app:notice', { detail: text }));

/** Bottom-corner messages: red for failed actions ('api:error' from services/api.js), green for notify(). */
export function Toaster() {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    const add = (text, tone) => {
      const id = Date.now() + Math.random();
      setToasts((t) => (t.some((x) => x.text === text) ? t : [...t.slice(-2), { id, text, tone }]));
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
    };
    const onError = (e) => add(e.detail, 'error');
    const onNotice = (e) => add(e.detail, 'ok');
    window.addEventListener('api:error', onError);
    window.addEventListener('app:notice', onNotice);
    return () => {
      window.removeEventListener('api:error', onError);
      window.removeEventListener('app:notice', onNotice);
    };
  }, []);
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 sm:w-96" aria-live="assertive">
      {toasts.map((t) => (
        <div key={t.id} role={t.tone === 'ok' ? 'status' : 'alert'}
          className={`bg-slate-900 border shadow-xl rounded-xl px-4 py-3 flex items-start gap-3 ${t.tone === 'ok' ? 'border-emerald-500/50' : 'border-red-500/50'}`}>
          {t.tone === 'ok'
            ? <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            : <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />}
          <p className="text-xs text-slate-200 flex-1 break-words">{t.text}</p>
          <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
