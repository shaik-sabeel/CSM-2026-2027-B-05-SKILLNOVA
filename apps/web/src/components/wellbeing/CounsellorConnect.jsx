// Student: book a session with a counsellor, and the private chat with the counselling team.
import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, MessageCircle, Phone, Send, Video, MapPin } from 'lucide-react';
import api, { errorMessage } from '../../services/api';
import { dayLabel, timeLabel } from '../../lib/time';
import { ErrorNotice, Spinner, notify } from '../ui/Status';

const time = timeLabel;

function Booking() {
  const qc = useQueryClient();
  const slots = useQuery({ queryKey: ['support', 'slots'], queryFn: () => api.get('/support/appointments/slots', { silent: true }).then(r => r.data) });
  const mine = useQuery({ queryKey: ['support', 'appointments'], queryFn: () => api.get('/support/appointments', { silent: true }).then(r => r.data) });
  const [chosen, setChosen] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['support'] });
  const book = useMutation({
    mutationFn: () => api.post('/support/appointments', { slotId: chosen, reason: reason || undefined }, { silent: true }),
    onSuccess: () => { setChosen(null); setReason(''); setError(''); refresh(); notify('Session booked. A confirmation was sent to your email.'); },
    onError: (e) => { setError(errorMessage(e)); refresh(); },
  });
  const cancel = useMutation({ mutationFn: (id) => api.delete(`/support/appointments/${id}`), onSuccess: () => { refresh(); notify('Booking cancelled.'); } });

  const byDay = (slots.data || []).reduce((acc, s) => { (acc[dayLabel(s.starts_at)] ||= []).push(s); return acc; }, {});
  const upcoming = (mine.data || []).filter(a => a.upcoming);

  return (
    <section aria-labelledby="book-h" className="bg-slate-900/60 border border-slate-700 rounded-2xl p-5 space-y-4">
      <h4 id="book-h" className="text-sm font-bold text-white flex items-center gap-2"><CalendarCheck className="h-4 w-4 text-teal-300" /> Book a session</h4>

      {upcoming.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-300">Your upcoming sessions</p>
          {upcoming.map(a => (
            <div key={a.id} className="bg-teal-500/10 border border-teal-500/40 rounded-xl p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-white font-semibold">{dayLabel(a.starts_at)}, {time(a.starts_at)} with {a.counsellor}</p>
                <p className="text-slate-300 flex items-center gap-1">
                  {a.mode === 'online' ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                  {a.location ? (a.mode === 'online' && /^https?:\/\//.test(a.location)
                    ? <a href={a.location} target="_blank" rel="noopener noreferrer" className="underline">Join link</a> : a.location)
                    : (a.mode === 'online' ? 'Online' : 'In person')}
                </p>
              </div>
              <button onClick={() => { if (window.confirm('Cancel this session?')) cancel.mutate(a.id); }} className="text-red-300 hover:text-red-200 underline">Cancel</button>
            </div>
          ))}
        </div>
      )}

      {slots.isPending && <Spinner label="Loading free times…" />}
      {slots.isError && <ErrorNotice error={slots.error} onRetry={() => slots.refetch()} />}
      {slots.data && slots.data.length === 0 && <p className="text-xs text-slate-400">No free times right now. Send a message below and a counsellor will reply.</p>}
      <div className="space-y-2">
        {Object.entries(byDay).map(([day, list]) => (
          <div key={day} className="space-y-1">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{day}</p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Free times on ${day}`}>
              {list.map(s => (
                <button key={s.id} role="radio" aria-checked={chosen === s.id} onClick={() => setChosen(s.id)}
                  className={`text-xs px-3 py-1.5 rounded-lg border ${chosen === s.id ? 'bg-teal-700/20 border-teal-400 text-white' : 'border-slate-600 text-slate-200 hover:bg-slate-800'}`}>
                  {time(s.starts_at)} · {s.counsellor} {s.mode === 'online' ? '(online)' : ''}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {chosen && (
        <form onSubmit={(e) => { e.preventDefault(); book.mutate(); }} className="space-y-2">
          <label className="block text-xs space-y-1">
            <span className="text-slate-300">What would you like to talk about? (optional, only the counsellor sees it)</span>
            <textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
          </label>
          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
          <button type="submit" disabled={book.isPending} className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs px-4 py-2 rounded-xl disabled:opacity-50">Book this time</button>
        </form>
      )}
    </section>
  );
}

function Chat({ onCrisis }) {
  const qc = useQueryClient();
  const chat = useQuery({ queryKey: ['support', 'chat'], queryFn: () => api.get('/support/chat', { silent: true }).then(r => r.data), refetchInterval: 10000 });
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const send = useMutation({
    mutationFn: () => api.post('/support/chat', { body: text }, { silent: true }),
    onSuccess: (res) => {
      setText(''); setError('');
      qc.invalidateQueries({ queryKey: ['support', 'chat'] });
      if (res.data.safety) onCrisis?.(res.data.safety);
    },
    onError: (e) => setError(errorMessage(e)),
  });
  const messages = chat.data?.messages || [];
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [messages.length]);

  return (
    <section aria-labelledby="chat-h" className="bg-slate-900/60 border border-slate-700 rounded-2xl p-5 space-y-3">
      <h4 id="chat-h" className="text-sm font-bold text-white flex items-center gap-2"><MessageCircle className="h-4 w-4 text-teal-300" /> Message the counselling team</h4>
      <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 flex gap-2">
        <Phone className="h-3.5 w-3.5 shrink-0 mt-0.5" /> Counsellors usually reply within a working day. This chat is not for emergencies: if you are in danger, call Tele-MANAS <strong>14416</strong> (24/7, free) or 112.
      </p>
      <div className="h-64 overflow-y-auto space-y-2 pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg" role="log" aria-label="Messages with counsellors" aria-live="polite" tabIndex={0}>
        {chat.isPending && <Spinner label="Loading messages…" />}
        {!chat.isPending && messages.length === 0 && <p className="text-xs text-slate-400 text-center pt-10">No messages yet. Say hello, and tell them what's on your mind.</p>}
        {messages.map(m => (
          <div key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-xs ${m.from_student ? 'ml-auto bg-teal-700/20 border border-teal-500/30 text-white' : 'bg-slate-800 border border-slate-700 text-slate-100'}`}>
            {!m.from_student && <span className="block text-[10px] text-teal-300 font-semibold">{m.sender || 'Counsellor'}</span>}
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
            <span className="block text-[10px] text-slate-400 text-right">{time(m.created_at)}{m.from_student && m.read_at ? ' · read' : ''}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send.mutate(); }} className="flex gap-2">
        <label htmlFor="chat-input" className="sr-only">Message</label>
        <input id="chat-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Write a message…"
          className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
        <button type="submit" disabled={!text.trim() || send.isPending} aria-label="Send"
          className="bg-teal-500 hover:bg-teal-400 text-slate-950 rounded-xl px-3 disabled:opacity-50"><Send className="h-4 w-4" /></button>
      </form>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      <p className="text-[10px] text-slate-400">Messages are encrypted when stored and can be read only by you and the college counsellors.</p>
    </section>
  );
}

export default function CounsellorConnect({ onCrisis }) {
  return (
    <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl space-y-4">
      <div>
        <h3 className="text-lg font-bold text-white">Talk to a counsellor</h3>
        <p className="text-xs text-slate-300">Free and confidential. Book a session or send a message to your college counselling team.</p>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Booking />
        <Chat onCrisis={onCrisis} />
      </div>
    </div>
  );
}
