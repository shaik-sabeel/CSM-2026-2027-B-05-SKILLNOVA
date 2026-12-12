// Asked once per person while the pilot runs (PILOT_MODE=on on the server).
import React, { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import api from '../../services/api';
import { PILOT_POINTS } from './pilotText';

export default function PilotConsent({ user, onUserChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user?.pilot?.active || user.pilot.consent !== null) return null;

  const answer = async (yes) => {
    setBusy(true); setError('');
    try {
      const res = await api.patch('/users/profile', { pilotConsent: yes }, { silent: true });
      onUserChange(res.data.user);
    } catch {
      setError('Could not save your answer. Please try again.');
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="pilot-title"
        className="bg-slate-800 border border-slate-700 max-w-lg w-full max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <FlaskConical className="h-6 w-6 text-sky-300" aria-hidden="true" />
          <h2 id="pilot-title" className="text-lg font-bold text-white">Will you help us test Skill Nova?</h2>
        </div>
        <ul className="list-disc pl-5 space-y-2 text-sm text-slate-200">
          {PILOT_POINTS.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <p className="text-xs text-slate-400">Full details: <a href="/privacy" target="_blank" rel="noreferrer" className="text-sky-300 underline">Privacy notice</a>.</p>
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
          <button disabled={busy} onClick={() => answer(false)}
            className="px-4 py-2.5 rounded-xl border border-slate-600 text-slate-200 text-sm font-semibold hover:bg-slate-700 disabled:opacity-50">
            No, thanks
          </button>
          <button disabled={busy} onClick={() => answer(true)}
            className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-sm font-semibold disabled:opacity-50">
            Yes, I agree to take part
          </button>
        </div>
      </div>
    </div>
  );
}
