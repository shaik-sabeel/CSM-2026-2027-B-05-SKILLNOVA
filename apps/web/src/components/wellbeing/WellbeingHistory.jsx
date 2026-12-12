// My wellbeing history: Wellbeing Index, mood and PHQ-9 / GAD-7 over time (only real check-ins).
import React, { useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LineChart as LineIcon } from 'lucide-react';
import { useCheckins } from '../../lib/queries';
import { ErrorNotice, Spinner } from '../ui/Status';

const RANGES = [[7, '7 days'], [30, '30 days'], [90, '90 days']];
const fmt = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

export default function WellbeingHistory({ saving = true }) {
  const checkins = useCheckins();
  const [days, setDays] = useState(30);

  const rows = useMemo(() => {
    const since = Date.now() - days * 86400000;
    return (checkins.data || [])
      .filter(c => new Date(c.date).getTime() >= since)
      .map(c => {
        const b = c.wellbeing_analysis?.breakdown || {};
        return {
          date: fmt(c.date),
          wbi: c.wellbeing_analysis?.wbi_score ?? null,
          mood: c.mood_rating ? c.mood_rating * 20 : null, // 1-5 -> 20-100
          phq9: b.phq9?.answered ? b.phq9.raw_score : null,
          gad7: b.gad7?.answered ? b.gad7.raw_score : null,
          band: c.wellbeing_analysis?.band,
        };
      });
  }, [checkins.data, days]);

  if (checkins.isPending) return <Spinner label="Loading your history…" />;
  if (checkins.isError) return <ErrorNotice error={checkins.error} onRetry={() => checkins.refetch()} />;

  const counts = rows.reduce((a, r) => ({ ...a, [r.band]: (a[r.band] || 0) + 1 }), {});
  const hasClinical = rows.some(r => r.phq9 !== null || r.gad7 !== null);
  const first = rows.find(r => r.wbi !== null);
  const last = [...rows].reverse().find(r => r.wbi !== null);

  return (
    <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <LineIcon className="h-6 w-6 text-teal-300 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-lg font-bold text-white">My wellbeing history</h3>
            <p className="text-xs text-slate-300">Only your real check-ins are shown. Lower Wellbeing Index = less stress.</p>
          </div>
        </div>
        <div role="group" aria-label="Time range" className="flex gap-1">
          {RANGES.map(([d, l]) => (
            <button key={d} onClick={() => setDays(d)} aria-pressed={days === d}
              className={`text-[11px] px-3 py-1 rounded-full border ${days === d ? 'bg-teal-700/20 border-teal-400 text-white' : 'border-slate-600 text-slate-300'}`}>{l}</button>
          ))}
        </div>
      </div>

      {!saving && (
        <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
          "Save my wellbeing check-ins" is off in Settings, so new check-ins are not stored and will not appear here.
        </p>
      )}

      {rows.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-8">No check-ins in the last {days} days. Do a stress check, PHQ-9/GAD-7 or a journal entry to start your history.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-3"><span className="block text-slate-400">Check-ins</span><span className="text-lg font-bold text-white">{rows.length}</span></div>
            {['Green', 'Amber', 'Red'].map(b => (
              <div key={b} className="bg-slate-900 border border-slate-700 rounded-xl p-3"><span className="block text-slate-400">{b}</span><span className="text-lg font-bold text-white">{counts[b] || 0}</span></div>
            ))}
          </div>
          {first && last && first !== last && (
            <p className="text-xs text-slate-300">
              Your Wellbeing Index went from <strong>{first.wbi}</strong> to <strong>{last.wbi}</strong> in this period
              {last.wbi < first.wbi ? ' — that is less stress. Well done.' : last.wbi > first.wbi ? ' — stress has gone up. Be kind to yourself and consider talking to someone.' : '.'}
            </p>
          )}
          <div className="h-64" aria-label="Wellbeing Index and mood over time">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows} margin={{ top: 5, right: 10, bottom: 5, left: -15 }}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="wbi" name="Wellbeing Index (stress)" stroke="#f59e0b" strokeWidth={2} connectNulls dot />
                <Line type="monotone" dataKey="mood" name="Mood (x20)" stroke="#14b8a6" strokeWidth={2} connectNulls dot />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {hasClinical && (
            <div className="h-56" aria-label="PHQ-9 and GAD-7 scores over time">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows.filter(r => r.phq9 !== null || r.gad7 !== null)} margin={{ top: 5, right: 10, bottom: 5, left: -15 }}>
                  <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis domain={[0, 27]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="phq9" name="PHQ-9 (0-27)" stroke="#a78bfa" strokeWidth={2} connectNulls dot />
                  <Line type="monotone" dataKey="gad7" name="GAD-7 (0-21)" stroke="#38bdf8" strokeWidth={2} connectNulls dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </div>
  );
}
