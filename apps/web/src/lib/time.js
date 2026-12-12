// Session times are set in the college's time zone, so always show them in it
// (a laptop set to another time zone must not move a 10:00 session to 04:30).
export const APP_TIMEZONE = import.meta.env.VITE_APP_TIMEZONE || 'Asia/Kolkata';
const fmt = (opts) => (d) => new Date(d).toLocaleString('en-IN', { timeZone: APP_TIMEZONE, ...opts });
export const dayLabel = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
export const timeLabel = fmt({ hour: '2-digit', minute: '2-digit' });
export const dateTimeLabel = fmt({ weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const shortDateTime = fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
