// Job / internship tracker: a board with one column per stage.
import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, CalendarClock, ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { ErrorNotice, Spinner } from './ui/Status';

const STAGES = [
  ['WISHLIST', 'Wishlist', 'border-slate-500'],
  ['APPLIED', 'Applied', 'border-sky-500'],
  ['TEST', 'Online test', 'border-indigo-500'],
  ['INTERVIEW', 'Interview', 'border-amber-500'],
  ['OFFER', 'Offer', 'border-emerald-500'],
  ['REJECTED', 'Rejected', 'border-red-500'],
];
const BLANK = { company: '', role: '', kind: 'internship', status: 'WISHLIST', link: '', location: '', stipend: '', deadline: '', notes: '' };
const field = 'w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-500';

function deadlineBadge(deadline, status) {
  if (!deadline || !['WISHLIST', 'APPLIED'].includes(status)) return null;
  const days = Math.ceil((new Date(deadline) - Date.now()) / 86400000);
  const text = days < 0 ? 'Deadline passed' : days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`;
  const tone = days < 0 ? 'text-slate-400 border-slate-600' : days <= 3 ? 'text-red-200 border-red-500/50 bg-red-500/10' : 'text-amber-200 border-amber-500/40';
  return <span className={`text-[10px] border rounded-full px-2 py-0.5 ${tone}`}>{text}</span>;
}

function Editor({ initial, onClose, onSaved }) {
  const [f, setF] = useState(initial.id ? { ...BLANK, ...initial, deadline: initial.deadline ? initial.deadline.slice(0, 10) : '' } : BLANK);
  const [error, setError] = useState('');
  const save = useMutation({
    mutationFn: (body) => (initial.id ? api.patch(`/applications/${initial.id}`, body, { silent: true }) : api.post('/applications', body, { silent: true })),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (err) => setError(errorMessage(err)),
  });
  const submit = (e) => {
    e.preventDefault();
    const { id, userId, createdAt, updatedAt, appliedAt, ...body } = f; // eslint-disable-line no-unused-vars
    save.mutate({ ...body, deadline: body.deadline || null });
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={initial.id ? 'Edit application' : 'Add application'}>
      <form onSubmit={submit} className="bg-slate-800 border border-slate-700 rounded-2xl p-5 w-full max-w-lg space-y-3 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">{initial.id ? 'Edit application' : 'Add an application'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid sm:grid-cols-2 gap-2 text-xs">
          <label className="space-y-0.5"><span className="text-slate-300">Company *</span><input required maxLength={120} className={field} value={f.company} onChange={set('company')} /></label>
          <label className="space-y-0.5"><span className="text-slate-300">Role *</span><input required maxLength={120} className={field} value={f.role} onChange={set('role')} /></label>
          <label className="space-y-0.5"><span className="text-slate-300">Type</span>
            <select className={field} value={f.kind} onChange={set('kind')}><option value="internship">Internship</option><option value="job">Job</option></select></label>
          <label className="space-y-0.5"><span className="text-slate-300">Stage</span>
            <select className={field} value={f.status} onChange={set('status')}>{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="space-y-0.5"><span className="text-slate-300">Apply by</span><input type="date" className={field} value={f.deadline} onChange={set('deadline')} /></label>
          <label className="space-y-0.5"><span className="text-slate-300">Stipend / salary</span><input maxLength={80} className={field} value={f.stipend || ''} onChange={set('stipend')} placeholder="e.g. ₹25,000/month" /></label>
          <label className="space-y-0.5"><span className="text-slate-300">Location</span><input maxLength={120} className={field} value={f.location || ''} onChange={set('location')} /></label>
          <label className="space-y-0.5"><span className="text-slate-300">Link</span><input type="url" maxLength={500} className={field} value={f.link || ''} onChange={set('link')} placeholder="https://" /></label>
        </div>
        <label className="block space-y-0.5 text-xs"><span className="text-slate-300">Notes</span>
          <textarea rows={3} maxLength={2000} className={field} value={f.notes || ''} onChange={set('notes')} placeholder="Contacts, rounds, what to prepare" /></label>
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-xs text-slate-300 px-3 py-2">Cancel</button>
          <button type="submit" disabled={save.isPending} className="bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold px-4 py-2 rounded-xl disabled:opacity-50">Save</button>
        </div>
      </form>
    </div>
  );
}

export default function JobTracker() {
  const qc = useQueryClient();
  const apps = useQuery({ queryKey: ['applications'], queryFn: () => api.get('/applications', { silent: true }).then(r => r.data) });
  const [editing, setEditing] = useState(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['applications'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };
  const move = useMutation({ mutationFn: ({ id, status }) => api.patch(`/applications/${id}`, { status }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id) => api.delete(`/applications/${id}`), onSuccess: refresh });

  const rows = apps.data || [];
  const active = rows.filter(r => !['OFFER', 'REJECTED'].includes(r.status)).length;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2"><Briefcase className="h-6 w-6 text-sky-400" /> Job & Internship Tracker</h2>
          <p className="text-xs text-slate-400">Keep every application in one place. {rows.length > 0 && `${active} in progress, ${rows.filter(r => r.status === 'OFFER').length} offer(s).`}</p>
        </div>
        <button onClick={() => setEditing({})} className="bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1"><Plus className="h-4 w-4" /> Add application</button>
      </header>

      {apps.isPending && <Spinner label="Loading your applications…" />}
      {apps.isError && <ErrorNotice error={apps.error} onRetry={() => apps.refetch()} />}
      {apps.data && rows.length === 0 && (
        <p className="text-sm text-slate-400 bg-slate-800 border border-slate-700 rounded-2xl p-6 text-center">No applications yet. Add the first job or internship you want to apply to.</p>
      )}

      {rows.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
          {STAGES.map(([stage, label, border]) => {
            const cards = rows.filter(r => r.status === stage);
            return (
              <section key={stage} aria-label={label} className={`bg-slate-800/70 border-t-4 ${border} border-x border-b border-slate-700 rounded-2xl p-3 space-y-2 min-h-[120px]`}>
                <h2 className="text-xs font-bold text-white flex justify-between"><span>{label}</span><span className="text-slate-400">{cards.length}</span></h2>
                {cards.map(r => (
                  <article key={r.id} className="bg-slate-900 border border-slate-700 rounded-xl p-2.5 space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{r.company}</p>
                        <p className="text-slate-300 truncate">{r.role} <span className="text-slate-400">· {r.kind}</span></p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${r.company} link`} className="text-slate-400 hover:text-white"><ExternalLink className="h-3.5 w-3.5" /></a>}
                        <button onClick={() => setEditing(r)} aria-label={`Edit ${r.company}`} className="text-slate-400 hover:text-white"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => { if (window.confirm(`Delete ${r.company} – ${r.role}?`)) remove.mutate(r.id); }} aria-label={`Delete ${r.company}`} className="text-slate-400 hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1 items-center">
                      {deadlineBadge(r.deadline, r.status)}
                      {r.stipend && <span className="text-[10px] text-slate-400">{r.stipend}</span>}
                    </div>
                    {r.notes && <p className="text-[11px] text-slate-400 line-clamp-2">{r.notes}</p>}
                    <label className="flex items-center gap-1 text-[11px] text-slate-400">Move to
                      <select value={r.status} onChange={(e) => move.mutate({ id: r.id, status: e.target.value })}
                        aria-label={`Move ${r.company} to stage`} className="bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-slate-200">
                        {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </label>
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      )}
      {rows.some(r => r.deadline && ['WISHLIST', 'APPLIED'].includes(r.status)) && (
        <p className="text-[11px] text-slate-400 flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> Deadline badges turn red 3 days before the last date.</p>
      )}
      {editing && <Editor initial={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </div>
  );
}
