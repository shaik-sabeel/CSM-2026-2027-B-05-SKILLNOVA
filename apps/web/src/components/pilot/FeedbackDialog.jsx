// "Send feedback" dialog: kind, optional rating, message, optional contact.
import React, { useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, Star, X } from 'lucide-react';
import api, { errorMessage } from '../../services/api';

const KINDS = [['bug', 'Something is broken'], ['idea', 'An idea'], ['praise', 'Something I like'], ['other', 'Other']];

export default function FeedbackDialog({ open, onClose, page }) {
  const [kind, setKind] = useState('idea');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [contactOk, setContactOk] = useState(false);
  const [state, setState] = useState({ busy: false, error: '', done: '' });
  const textRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setState({ busy: false, error: '', done: '' });
    setTimeout(() => textRef.current?.focus(), 50);
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open, onClose]);

  if (!open) return null;

  const send = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', done: '' });
    try {
      const body = { kind, message, contactOk };
      if (rating) body.rating = rating;
      if (page && /^\/[a-z0-9/_-]*$/i.test(page)) body.page = page.slice(0, 100);
      const res = await api.post('/feedback', body, { silent: true });
      setState({ busy: false, error: '', done: res.data.message });
      setMessage(''); setRating(0); setContactOk(false);
    } catch (err) {
      setState({ busy: false, error: errorMessage(err), done: '' });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[75] flex items-center justify-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="fb-title" className="bg-slate-800 border border-slate-700 max-w-md w-full rounded-2xl p-6 shadow-2xl space-y-4 relative">
        <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg"><X className="h-5 w-5" /></button>
        <h2 id="fb-title" className="text-lg font-bold text-white flex items-center gap-2"><MessageSquarePlus className="h-5 w-5 text-sky-300" aria-hidden="true" /> Send feedback</h2>
        {state.done ? (
          <div className="space-y-4">
            <p role="status" className="text-sm text-emerald-200">{state.done}</p>
            <button onClick={onClose} className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-sm font-semibold">Close</button>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-4">
            <fieldset>
              <legend className="text-xs font-semibold text-slate-300 mb-2">What is it about?</legend>
              <div className="grid grid-cols-2 gap-2">
                {KINDS.map(([k, label]) => (
                  <label key={k} className={`text-xs rounded-lg px-3 py-2 border cursor-pointer ${kind === k ? 'border-sky-400 bg-sky-700/20 text-white' : 'border-slate-700 text-slate-300 hover:bg-slate-700/50'}`}>
                    <input type="radio" name="fb-kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-xs font-semibold text-slate-300 mb-1">How is Skill Nova so far? (optional)</legend>
              <div className="flex gap-1" role="radiogroup" aria-label="Rating from 1 to 5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} of 5`}
                    onClick={() => setRating(rating === n ? 0 : n)} className="p-1 rounded">
                    <Star className={`h-6 w-6 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-500'}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="fb-message" className="block text-xs font-semibold text-slate-300 mb-1">Your message</label>
              <textarea id="fb-message" ref={textRef} value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={2000} required minLength={3}
                placeholder="What happened, or what would make it better?"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500" />
              <p className="text-[11px] text-slate-400 mt-1">Please don't write private health details here. For help, use Talk to a Counsellor.</p>
            </div>
            <label className="flex items-start gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={contactOk} onChange={(e) => setContactOk(e.target.checked)} className="mt-0.5" />
              <span>You may contact me about this (your email is attached). Otherwise it is anonymous.</span>
            </label>
            {state.error && <p role="alert" className="text-xs text-red-300">{state.error}</p>}
            <div className="flex justify-end">
              <button type="submit" disabled={state.busy || message.trim().length < 3}
                className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-sm font-semibold disabled:opacity-50">
                {state.busy ? 'Sending…' : 'Send feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
