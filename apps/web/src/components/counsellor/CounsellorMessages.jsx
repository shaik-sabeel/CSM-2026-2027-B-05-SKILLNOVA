// Counsellor: conversations with students.
import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import api, { errorMessage } from '../../services/api';
import { shortDateTime } from '../../lib/time';
import { ErrorNotice, Spinner } from '../ui/Status';

const when = shortDateTime;

function Thread({ id }) {
  const qc = useQueryClient();
  const thread = useQuery({ queryKey: ['counsellor', 'thread', id], queryFn: () => api.get(`/counsellor/conversations/${id}`, { silent: true }).then(r => r.data), refetchInterval: 10000 });
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const reply = useMutation({
    mutationFn: () => api.post(`/counsellor/conversations/${id}/messages`, { body: text }, { silent: true }),
    onSuccess: () => { setText(''); setError(''); qc.invalidateQueries({ queryKey: ['counsellor'] }); },
    onError: (e) => setError(errorMessage(e)),
  });
  const count = thread.data?.messages.length || 0;
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [count]);
  // Opening a thread marks it read: refresh the unread counts.
  useEffect(() => { if (thread.data) qc.invalidateQueries({ queryKey: ['counsellor', 'conversations'] }); }, [thread.data, qc]);

  if (thread.isPending) return <Spinner label="Loading conversation…" />;
  if (thread.isError) return <ErrorNotice error={thread.error} onRetry={() => thread.refetch()} />;
  return (
    <div className="flex flex-col h-[28rem]">
      <div className="pb-2 border-b border-slate-700">
        <h3 className="text-sm font-bold text-white">{thread.data.student.name}</h3>
        <a href={`mailto:${thread.data.student.email}`} className="text-[11px] text-sky-300 underline">{thread.data.student.email}</a>
      </div>
      <div className="flex-1 overflow-y-auto space-y-2 py-3 pr-1" aria-live="polite">
        {thread.data.messages.map(m => (
          <div key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-xs ${m.from_student ? 'bg-slate-900 border border-slate-700 text-slate-100' : 'ml-auto bg-sky-500/20 border border-sky-500/30 text-white'}`}>
            {!m.from_student && <span className="block text-[10px] text-sky-300 font-semibold">{m.sender || 'Counsellor'}</span>}
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
            <span className="block text-[10px] text-slate-500 text-right">{when(m.created_at)}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) reply.mutate(); }} className="flex gap-2">
        <label htmlFor="reply-input" className="sr-only">Reply</label>
        <input id="reply-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Write a reply…"
          className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
        <button type="submit" aria-label="Send reply" disabled={!text.trim() || reply.isPending} className="bg-sky-500 hover:bg-sky-400 text-white rounded-xl px-3 disabled:opacity-50"><Send className="h-4 w-4" /></button>
      </form>
      {error && <p role="alert" className="text-xs text-red-300 mt-1">{error}</p>}
    </div>
  );
}

export default function CounsellorMessages() {
  const list = useQuery({ queryKey: ['counsellor', 'conversations'], queryFn: () => api.get('/counsellor/conversations', { silent: true }).then(r => r.data), refetchInterval: 20000 });
  const [selected, setSelected] = useState(null);
  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-4">
      <section aria-label="Conversations" className="bg-slate-800 border border-slate-700 rounded-2xl p-3 space-y-1.5">
        {list.isPending && <Spinner label="Loading…" />}
        {list.isError && <ErrorNotice error={list.error} onRetry={() => list.refetch()} />}
        {list.data?.length === 0 && <p className="text-xs text-slate-400 p-3">No messages from students yet.</p>}
        {(list.data || []).map(c => (
          <button key={c.id} onClick={() => setSelected(c.id)} aria-current={selected === c.id}
            className={`w-full text-left rounded-xl px-3 py-2 text-xs border ${selected === c.id ? 'border-sky-500 bg-slate-700/60' : 'border-transparent hover:bg-slate-700/40'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white truncate">{c.student.name}</span>
              {c.unread > 0 && <span className="text-[10px] bg-sky-500 text-white rounded-full px-2" aria-label={`${c.unread} unread`}>{c.unread}</span>}
            </div>
            <p className="text-slate-400 truncate">{c.preview}</p>
            <p className="text-[10px] text-slate-500">{when(c.last_message_at)}</p>
          </button>
        ))}
      </section>
      <section aria-label="Conversation" className="bg-slate-800 border border-slate-700 rounded-2xl p-4">
        {selected ? <Thread key={selected} id={selected} /> : <p className="text-sm text-slate-400 text-center py-10">Choose a conversation.</p>}
      </section>
    </div>
  );
}
