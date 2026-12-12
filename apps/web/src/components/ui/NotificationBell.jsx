// The bell: unread count, latest notifications, mark as read, go to the page.
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import api from '../../services/api';

const ago = (d) => {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

export default function NotificationBell({ align = 'left' }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const data = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications', { silent: true }).then(r => r.data),
    refetchInterval: 60000,
  });
  const markRead = useMutation({
    mutationFn: (body) => api.post('/notifications/read', body, { silent: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const unread = data.data?.unread || 0;
  const items = data.data?.items || [];

  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="true"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700">
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications"
          className={`absolute z-[70] mt-2 w-80 max-w-[90vw] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden ${align === 'right' ? 'right-0' : 'left-0'} ${align === 'up' ? 'bottom-12 left-0' : ''}`}>
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800">
            <span className="text-xs font-bold text-white">Notifications</span>
            {unread > 0 && <button onClick={() => markRead.mutate({ all: true })} className="text-[11px] text-sky-300 hover:text-sky-200">Mark all read</button>}
          </div>
          <ul className="max-h-96 overflow-y-auto divide-y divide-slate-800">
            {items.length === 0 && <li className="text-xs text-slate-400 p-4 text-center">Nothing new.</li>}
            {items.map(n => (
              <li key={n.id}>
                <button
                  onClick={() => { if (!n.read) markRead.mutate({ ids: [n.id] }); setOpen(false); if (n.link) navigate(n.link); }}
                  className={`w-full text-left px-4 py-3 text-xs hover:bg-slate-800 ${n.read ? 'text-slate-400' : 'text-slate-100'}`}>
                  <span className="flex items-start gap-2">
                    {!n.read && <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${n.kind === 'alert' ? 'bg-red-400' : 'bg-sky-400'}`} aria-label="unread" />}
                    <span className="flex-1">
                      <span className="block font-semibold">{n.title}</span>
                      {n.body && <span className="block text-slate-400">{n.body}</span>}
                      <span className="block text-[10px] text-slate-400 mt-0.5">{ago(n.created_at)}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
