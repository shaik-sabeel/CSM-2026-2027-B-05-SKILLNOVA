// Counsellor area: cohort overview (anonymous) and the crisis alert queue.
import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, HeartPulse, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { dayLabel, shortDateTime } from '../lib/time';
import { useCohort } from '../lib/queries';
import { ErrorNotice, Spinner } from './ui/Status';
import CounsellorSessions from './counsellor/CounsellorSessions';
import CounsellorMessages from './counsellor/CounsellorMessages';

const STATUSES = [['NEW', 'New'], ['CONTACTED', 'Contacted'], ['IN_PROGRESS', 'In progress'], ['RESOLVED', 'Resolved']];
const FILTERS = [['open', 'Open'], ['NEW', 'New'], ['CONTACTED', 'Contacted'], ['IN_PROGRESS', 'In progress'], ['RESOLVED', 'Resolved'], ['all', 'All']];
const when = shortDateTime;
const STATUS_STYLE = {
  NEW: 'bg-red-500/15 text-red-200 border-red-500/40',
  CONTACTED: 'bg-sky-500/15 text-sky-200 border-sky-500/40',
  IN_PROGRESS: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
  RESOLVED: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40',
};

function Stat({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className={`bg-slate-800/90 border rounded-2xl p-4 space-y-1 ${tone}`}>
      <div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">{label}</span><Icon className="h-4 w-4 text-slate-400" aria-hidden="true" /></div>
      <span className="text-2xl font-extrabold text-white block">{value}</span>
      {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </div>
  );
}

function AlertDetail({ id, onChanged }) {
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: ['counsellor', 'alert', id], queryFn: () => api.get(`/counsellor/alerts/${id}`, { silent: true }).then(r => r.data) });
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const refresh = () => { qc.invalidateQueries({ queryKey: ['counsellor', 'alert', id] }); onChanged(); };
  const update = useMutation({
    mutationFn: (body) => api.patch(`/counsellor/alerts/${id}`, body, { silent: true }),
    onSuccess: refresh, onError: (e) => setError(errorMessage(e)),
  });
  const addNote = useMutation({
    mutationFn: () => api.post(`/counsellor/alerts/${id}/notes`, { text: note }, { silent: true }),
    onSuccess: () => { setNote(''); refresh(); }, onError: (e) => setError(errorMessage(e)),
  });

  if (detail.isPending) return <Spinner label="Loading alert…" />;
  if (detail.isError) return <ErrorNotice error={detail.error} onRetry={() => detail.refetch()} />;
  const a = detail.data;
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-white">{a.student.name}</h3>
        {a.student.email && <a href={`mailto:${a.student.email}`} className="text-xs text-sky-300 underline">{a.student.email}</a>}
        <p className="text-xs text-slate-400 mt-1">{a.source_label} · {a.signals} signal{a.signals === 1 ? '' : 's'} · first {when(a.created_at)}{a.signals > 1 && `, latest ${when(a.last_signal_at)}`}</p>
      </div>

      <div className="space-y-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Alert status">
          {STATUSES.map(([v, l]) => (
            <button key={v} onClick={() => update.mutate({ status: v })} disabled={update.isPending} aria-pressed={a.status === v}
              className={`text-xs px-3 py-1.5 rounded-lg border ${a.status === v ? STATUS_STYLE[v] : 'border-slate-600 text-slate-300 hover:bg-slate-700'}`}>{l}</button>
          ))}
        </div>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Follow-up date</span>
        <input type="date" value={a.follow_up_at ? a.follow_up_at.slice(0, 10) : ''}
          onChange={(e) => update.mutate({ followUpAt: e.target.value || null })}
          className="block bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
      </label>

      {a.recent_checkins.length > 0 && (
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent check-ins (bands only)</span>
          <div className="flex flex-wrap gap-1">
            {a.recent_checkins.map((c, i) => (
              <span key={i} title={when(c.date)} className={`text-[10px] px-2 py-0.5 rounded-full border ${c.band === 'Red' ? 'border-red-500/50 text-red-200' : c.band === 'Amber' ? 'border-amber-500/50 text-amber-200' : 'border-emerald-500/50 text-emerald-200'}`}>
                {dayLabel(c.date)} {c.band}
              </span>
            ))}
          </div>
          <p className="text-[10px] text-slate-500">Journal text is private and is never shown here.</p>
        </div>
      )}

      <div className="space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Notes & history</span>
        <ol className="space-y-1.5 max-h-60 overflow-y-auto">
          {a.notes.map(n => (
            <li key={n.id} className={`text-xs rounded-lg px-3 py-2 ${n.kind === 'note' ? 'bg-slate-900 border border-slate-700 text-slate-100' : 'text-slate-400'}`}>
              <span className="text-[10px] text-slate-500 block">{when(n.created_at)} · {n.author}</span>{n.text}
            </li>
          ))}
        </ol>
        <form onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate(); }} className="flex gap-2">
          <label htmlFor="alert-note" className="sr-only">Add a note</label>
          <input id="alert-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="e.g. Called the student, safe, meeting tomorrow"
            className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
          <button type="submit" disabled={!note.trim() || addNote.isPending} className="bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold px-3 rounded-lg disabled:opacity-50">Add</button>
        </form>
      </div>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
    </div>
  );
}

export default function CounsellorDashboard() {
  const [view, setView] = useState('alerts');
  const convs = useQuery({ queryKey: ['counsellor', 'conversations'], queryFn: () => api.get('/counsellor/conversations', { silent: true }).then(r => r.data), refetchInterval: 30000 });
  const unread = (convs.data || []).reduce((n, c) => n + c.unread, 0);
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Counsellor sections" className="flex flex-wrap gap-2">
        {[['alerts', 'Alerts & overview'], ['sessions', 'Sessions'], ['messages', `Messages${unread ? ` (${unread})` : ''}`]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}
            className={`text-xs font-semibold px-4 py-2 rounded-xl border ${view === k ? 'bg-sky-500/20 border-sky-500 text-white' : 'border-slate-600 text-slate-300'}`}>{l}</button>
        ))}
      </div>
      {view === 'alerts' && <AlertsView />}
      {view === 'sessions' && <CounsellorSessions />}
      {view === 'messages' && <CounsellorMessages />}
    </div>
  );
}

function AlertsView() {
  const qc = useQueryClient();
  const cohort = useCohort();
  const [filter, setFilter] = useState('open');
  const [selected, setSelected] = useState(null);
  const alerts = useQuery({
    queryKey: ['counsellor', 'alerts', filter],
    queryFn: () => api.get(`/counsellor/alerts?status=${filter}`, { silent: true }).then(r => r.data),
    refetchInterval: 60000, // new crisis alerts appear within a minute
  });
  const refreshAll = () => { qc.invalidateQueries({ queryKey: ['counsellor'] }); };
  const c = cohort.data;
  const bands = c?.wellbeing_bands;

  return (
    <div className="space-y-6">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2"><Users className="h-6 w-6 text-sky-400" /> Counsellor dashboard</h2>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Groups of 5+ only</span>
            <button onClick={refreshAll} aria-label="Refresh" className="text-slate-400 hover:text-white p-1"><RefreshCw className={`h-4 w-4 ${alerts.isFetching ? 'animate-spin' : ''}`} /></button>
          </div>
        </div>
        <p className="text-xs text-slate-300">Crisis alerts show a student's name only if they agreed to share it. Journal text is never shown. Please contact students with a "New" alert within 24 hours.</p>
      </div>

      {cohort.isError && <ErrorNotice error={cohort.error} onRetry={() => cohort.refetch()} title="Could not load cohort data" />}
      {c && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={AlertTriangle} label="Open alerts" value={c.open_alerts} hint={c.overdue_alerts ? `${c.overdue_alerts} overdue` : 'none overdue'} tone={c.overdue_alerts ? 'border-red-500/50' : 'border-slate-700'} />
          <Stat icon={HeartPulse} label="Red / Amber / Green" value={bands ? `${bands.Red} / ${bands.Amber} / ${bands.Green}` : '—'} hint={bands ? `${c.assessed_students} students checked in` : `shown from ${c.k_anonymity_threshold} students (now ${c.assessed_students})`} tone="border-slate-700" />
          <Stat icon={Users} label="Students" value={c.cohort_total} hint="registered" tone="border-slate-700" />
          <Stat icon={ShieldCheck} label="Unnamed signals" value={c.anonymous_signals_30d} hint="last 30 days, students who did not share" tone="border-slate-700" />
        </div>
      )}

      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-4">
        <section aria-label="Alert queue" className="bg-slate-800 border border-slate-700 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter alerts">
            {FILTERS.map(([v, l]) => (
              <button key={v} onClick={() => setFilter(v)} aria-pressed={filter === v}
                className={`text-[11px] px-2.5 py-1 rounded-full border ${filter === v ? 'bg-sky-500/20 border-sky-500 text-white' : 'border-slate-600 text-slate-300'}`}>{l}</button>
            ))}
          </div>
          {alerts.isPending && <Spinner label="Loading alerts…" />}
          {alerts.isError && <ErrorNotice error={alerts.error} onRetry={() => alerts.refetch()} />}
          {alerts.data?.length === 0 && <p className="text-sm text-slate-400 text-center py-6 flex items-center justify-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> No alerts here.</p>}
          <ul className="space-y-2">
            {(alerts.data || []).map(a => (
              <li key={a.id}>
                <button onClick={() => setSelected(a.id)} aria-current={selected === a.id}
                  className={`w-full text-left rounded-xl border p-3 text-xs space-y-1 ${selected === a.id ? 'border-sky-500 bg-slate-700/60' : a.overdue ? 'border-red-500/60 bg-red-500/5' : 'border-slate-700 bg-slate-900 hover:bg-slate-700/40'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white truncate">{a.student.name}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${STATUS_STYLE[a.status]}`}>{a.status_label}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-slate-400">
                    <span>{a.source_label}</span><span>· {when(a.last_signal_at)}</span>
                    {a.signals > 1 && <span>· {a.signals} signals</span>}
                    {a.overdue && <span className="text-red-300 font-semibold flex items-center gap-1"><Clock className="h-3 w-3" /> Overdue</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Alert details" className="bg-slate-800 border border-slate-700 rounded-2xl p-4">
          {selected ? <AlertDetail key={selected} id={selected} onChanged={refreshAll} /> : <p className="text-sm text-slate-400 text-center py-10">Choose an alert to see details, change its status and add notes.</p>}
        </section>
      </div>
    </div>
  );
}
