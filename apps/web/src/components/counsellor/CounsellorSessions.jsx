// Counsellor: offer free times and see bookings.
import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../services/api';
import { APP_TIMEZONE, dateTimeLabel } from '../../lib/time';
import { ErrorNotice, Spinner, notify } from '../ui/Status';

const field = 'bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white';
const when = dateTimeLabel;

export default function CounsellorSessions() {
  const qc = useQueryClient();
  const slots = useQuery({ queryKey: ['counsellor', 'slots'], queryFn: () => api.get('/counsellor/slots', { silent: true }).then(r => r.data) });
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [f, setF] = useState({ date: tomorrow, start: '10:00', count: 4, durationMin: 30, mode: 'in_person', location: '' });
  const [error, setError] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['counsellor', 'slots'] });
  const add = useMutation({
    mutationFn: () => api.post('/counsellor/slots', { ...f, count: Number(f.count), durationMin: Number(f.durationMin), location: f.location || undefined }, { silent: true }),
    onSuccess: (r) => { setError(''); refresh(); notify(`${r.data.created} time(s) added${r.data.skipped ? `, ${r.data.skipped} already existed` : ''}.`); },
    onError: (e) => setError(errorMessage(e)),
  });
  const remove = useMutation({ mutationFn: (id) => api.delete(`/counsellor/slots/${id}`), onSuccess: refresh });
  const mark = useMutation({ mutationFn: ({ id, status }) => api.patch(`/counsellor/appointments/${id}`, { status }), onSuccess: refresh });
  const cancel = useMutation({ mutationFn: (id) => api.delete(`/counsellor/appointments/${id}`), onSuccess: () => { refresh(); notify('Cancelled; the student was told by email.'); } });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-4">
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="bg-slate-800 border border-slate-700 rounded-2xl p-4 space-y-2 text-xs h-fit">
        <h2 className="text-sm font-bold text-white">Offer free times</h2>
        <p className="text-[11px] text-slate-400">Times are in college time ({APP_TIMEZONE}).</p>
        <label className="block space-y-0.5"><span className="text-slate-300">Date</span><input type="date" required min={new Date().toISOString().slice(0, 10)} className={`${field} w-full`} value={f.date} onChange={set('date')} /></label>
        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-0.5"><span className="text-slate-300">From</span><input type="time" required className={`${field} w-full`} value={f.start} onChange={set('start')} /></label>
          <label className="space-y-0.5"><span className="text-slate-300">Number of sessions</span><input type="number" min={1} max={12} className={`${field} w-full`} value={f.count} onChange={set('count')} /></label>
          <label className="space-y-0.5"><span className="text-slate-300">Minutes</span>
            <select className={`${field} w-full`} value={f.durationMin} onChange={set('durationMin')}>{[20, 30, 45, 60].map(m => <option key={m} value={m}>{m}</option>)}</select></label>
        </div>
        <label className="block space-y-0.5"><span className="text-slate-300">Where</span>
          <select className={`${field} w-full`} value={f.mode} onChange={set('mode')}><option value="in_person">In person</option><option value="online">Online</option></select></label>
        <label className="block space-y-0.5"><span className="text-slate-300">{f.mode === 'online' ? 'Meeting link' : 'Room'} (shown to the student who books)</span>
          <input maxLength={300} className={`${field} w-full`} value={f.location} onChange={set('location')} placeholder={f.mode === 'online' ? 'https://meet…' : 'e.g. Counselling room, Block A'} /></label>
        {error && <p role="alert" className="text-red-300">{error}</p>}
        <button type="submit" disabled={add.isPending} className="w-full bg-sky-700 hover:bg-sky-600 text-white font-bold py-2 rounded-xl disabled:opacity-50">Add times</button>
      </form>

      <section aria-label="Your sessions" className="bg-slate-800 border border-slate-700 rounded-2xl p-4 space-y-2">
        <h2 className="text-sm font-bold text-white">Your times</h2>
        {slots.isPending && <Spinner label="Loading…" />}
        {slots.isError && <ErrorNotice error={slots.error} onRetry={() => slots.refetch()} />}
        {slots.data?.length === 0 && <p className="text-xs text-slate-400">No times yet. Add some on the left.</p>}
        <ul className="space-y-1.5">
          {(slots.data || []).map(s => {
            const a = s.appointment;
            const past = new Date(s.starts_at) < new Date();
            return (
              <li key={s.id} className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${a ? 'border-teal-500/40 bg-teal-500/5' : 'border-slate-700 bg-slate-900'}`}>
                <div className="min-w-0">
                  <p className="text-white font-semibold">{when(s.starts_at)} <span className="text-slate-400 font-normal">· {s.mode === 'online' ? 'online' : 'in person'}</span></p>
                  {a ? (
                    <p className="text-slate-200">Booked by <strong>{a.student.name}</strong> (<a className="underline" href={`mailto:${a.student.email}`}>{a.student.email}</a>){a.reason && <span className="block text-slate-400">“{a.reason}”</span>}{a.status !== 'BOOKED' && <span className="text-slate-400"> · {a.status === 'COMPLETED' ? 'done' : 'did not come'}</span>}</p>
                  ) : <p className="text-slate-400">Free</p>}
                </div>
                <div className="flex gap-2">
                  {!a && <button onClick={() => remove.mutate(s.id)} className="text-slate-400 hover:text-red-300 underline">Remove</button>}
                  {a && a.status === 'BOOKED' && past && <>
                    <button onClick={() => mark.mutate({ id: a.id, status: 'COMPLETED' })} className="text-emerald-300 underline">Done</button>
                    <button onClick={() => mark.mutate({ id: a.id, status: 'NO_SHOW' })} className="text-amber-300 underline">Did not come</button>
                  </>}
                  {a && a.status === 'BOOKED' && !past && <button onClick={() => { if (window.confirm(`Cancel ${a.student.name}'s session? They will get an email.`)) cancel.mutate(a.id); }} className="text-red-300 underline">Cancel</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
