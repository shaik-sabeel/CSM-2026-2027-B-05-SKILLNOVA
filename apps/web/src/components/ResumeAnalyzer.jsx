import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, Download, FileText, Plus, RefreshCw, Save, Sparkles, Trash2, Upload, XCircle } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { notify } from './ui/Status';

const SAMPLE_JD = `Software Engineer (Fresher)
Required: Python, React, Node.js, REST APIs, SQL, Docker, Git, unit testing.`;

const EMPTY = {
  name: '', headline: '', email: '', phone: '', location: '', links: [], summary: '',
  education: [{ school: '', degree: '', dates: '', score: '' }],
  skills: [{ group: 'Languages', items: '' }, { group: 'Frameworks & Tools', items: '' }],
  projects: [{ name: '', tech: '', link: '', bullets: [''] }],
  experience: [],
  achievements: [],
};

const input = 'w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-500';

function Check({ ok, children }) {
  return (
    <li className="flex items-start gap-2 text-xs">
      {ok ? <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-label="ok" /> : <XCircle className="h-4 w-4 text-red-400 shrink-0" aria-label="missing" />}
      <span className={ok ? 'text-slate-300' : 'text-slate-100'}>{children}</span>
    </li>
  );
}

/* ---------------------------- Check my resume ---------------------------- */
function ResumeCheck({ onUseForBuilder }) {
  const [resumeText, setResumeText] = useState('');
  const [targetJd, setTargetJd] = useState(SAMPLE_JD);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const upload = async (file) => {
    if (!file) return;
    setError('');
    if (file.type !== 'application/pdf') return setError('Please choose a PDF file (or paste the text).');
    if (file.size > 5 * 1024 * 1024) return setError('The PDF is larger than 5 MB.');
    setUploading(true);
    try {
      const res = await api.post('/resume/parse-pdf', file, { headers: { 'Content-Type': 'application/pdf' }, silent: true, timeout: 60000 });
      setResumeText(res.data.text);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const analyze = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/resume/analyze', { resume_text: resumeText, target_jd: targetJd }, { silent: true, timeout: 70000 });
      setResult(res.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); notify('Copied.'); } catch { /* clipboard blocked */ }
  };

  const c = result?.ats_checks;
  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="resume-text" className="text-xs font-semibold text-slate-300">Your resume</label>
            <button onClick={() => fileRef.current?.click()} disabled={uploading}
              className="text-[11px] text-purple-200 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/40 rounded-lg px-2.5 py-1 flex items-center gap-1 disabled:opacity-50">
              {uploading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload PDF
            </button>
            <input ref={fileRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => upload(e.target.files?.[0])} aria-label="Upload resume PDF" />
          </div>
          <textarea id="resume-text" value={resumeText} onChange={(e) => setResumeText(e.target.value)} rows={12}
            placeholder="Upload your PDF resume or paste its text here"
            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500 font-mono" />
        </div>
        <div className="space-y-2">
          <label htmlFor="jd-text" className="text-xs font-semibold text-slate-300">Job description (optional, for JD match)</label>
          <textarea id="jd-text" value={targetJd} onChange={(e) => setTargetJd(e.target.value)} rows={12}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500 font-mono" />
        </div>
      </div>
      {error && <p role="alert" className="text-xs text-red-300 bg-red-500/10 border border-red-500/40 rounded-lg px-3 py-2">{error}</p>}
      <button onClick={analyze} disabled={loading || resumeText.trim().length < 30}
        className="bg-purple-700 hover:bg-purple-500 text-white font-bold text-xs px-6 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-50">
        {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {loading ? 'Checking your resume…' : 'Check my resume'}
      </button>

      {result && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 space-y-3">
            <div className="flex gap-6">
              <div><span className="text-3xl font-extrabold text-purple-300">{result.ats_score}</span><span className="text-xs text-slate-400"> / 100 ATS score</span></div>
              {result.jd_match_percent !== null && (
                <div><span className="text-3xl font-extrabold text-sky-300">{result.jd_match_percent}%</span><span className="text-xs text-slate-400"> JD skills shown</span></div>
              )}
            </div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Why this score</h3>
            <ul className="space-y-1.5">
              <Check ok={c.has_email}>Email address</Check>
              <Check ok={c.has_phone}>Phone number</Check>
              <Check ok={c.has_links}>GitHub / LinkedIn link</Check>
              {Object.entries(c.sections).map(([k, ok]) => <Check key={k} ok={ok}><span className="capitalize">{k}</span> section</Check>)}
              <Check ok={c.length_ok}>Length: {c.word_count} words (aim for 250–900, one page)</Check>
              <Check ok={c.bullets > 0 && c.action_verb_bullets >= c.bullets / 2}>{c.action_verb_bullets} of {c.bullets} bullets start with an action verb</Check>
              <Check ok={c.bullets > 0 && c.quantified_bullets >= c.bullets / 2}>{c.quantified_bullets} of {c.bullets} bullets have a number</Check>
            </ul>
            {result.missing_skills.length > 0 && (
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">JD skills not on your resume</h3>
                <div className="flex flex-wrap gap-1.5">
                  {result.missing_skills.map(s => <span key={s} className="text-[11px] bg-red-500/10 border border-red-500/30 text-red-200 rounded-full px-2 py-0.5">{s}</span>)}
                </div>
                <p className="text-[11px] text-slate-400">Only add a skill if you really have it; interviewers will ask about it.</p>
              </div>
            )}
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 space-y-3">
            {result.suggestions.length > 0 && (
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">What to improve</h3>
                <ul className="list-disc pl-5 text-xs text-slate-200 space-y-1">{result.suggestions.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            )}
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Your bullets, rewritten</h3>
            {result.bullet_rewrites.length === 0 ? (
              <p className="text-xs text-slate-400">{result.graded_by === 'ai' ? 'No bullet points found to rewrite. Start project/experience lines with "-".' : 'AI rewrites are not available right now.'}</p>
            ) : (
              <ul className="space-y-2">
                {result.bullet_rewrites.map((w, i) => (
                  <li key={i} className="text-xs bg-slate-900 border border-slate-700 rounded-xl p-3 space-y-1">
                    <p className="text-slate-400 line-through">{w.original}</p>
                    <div className="flex items-start gap-2">
                      <p className="text-emerald-200 flex-1">{w.improved}</p>
                      <button onClick={() => copy(w.improved)} aria-label="Copy rewrite" className="text-slate-400 hover:text-white"><Copy className="h-3.5 w-3.5" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[11px] text-amber-200/80">Replace every [X] with your real number, or remove it. Never add numbers you cannot explain in an interview.</p>
            <button onClick={() => onUseForBuilder(resumeText)} className="text-[11px] text-purple-200 underline">Start the resume builder from this text</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- Build my resume ----------------------------- */
function ResumePreview({ d }) {
  const contact = [d.email, d.phone, d.location, ...d.links].filter(Boolean).join('  |  ');
  const H = ({ children }) => <h2 style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, borderBottom: '1px solid #333', margin: '10px 0 4px' }}>{children}</h2>;
  return (
    <div id="resume-print" style={{ background: '#fff', color: '#111', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 11, lineHeight: 1.4, padding: 24 }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{d.name || 'Your Name'}</h1>
      {d.headline && <p style={{ margin: '2px 0' }}>{d.headline}</p>}
      {contact && <p style={{ margin: '2px 0' }}>{contact}</p>}
      {d.summary && (<><H>SUMMARY</H><p style={{ margin: 0 }}>{d.summary}</p></>)}
      {d.education.some(e => e.school || e.degree) && (<><H>EDUCATION</H>{d.education.filter(e => e.school || e.degree).map((e, i) => (
        <p key={i} style={{ margin: '2px 0' }}><b>{e.degree}</b>{e.school && `, ${e.school}`}{e.dates && ` (${e.dates})`}{e.score && ` | ${e.score}`}</p>))}</>)}
      {d.skills.some(s => s.items) && (<><H>SKILLS</H>{d.skills.filter(s => s.items).map((s, i) => <p key={i} style={{ margin: '2px 0' }}><b>{s.group}:</b> {s.items}</p>)}</>)}
      {d.projects.some(p => p.name) && (<><H>PROJECTS</H>{d.projects.filter(p => p.name).map((p, i) => (
        <div key={i} style={{ marginBottom: 4 }}>
          <p style={{ margin: 0 }}><b>{p.name}</b>{p.tech && ` | ${p.tech}`}{p.link && ` | ${p.link}`}</p>
          <ul style={{ margin: '2px 0 0 16px', padding: 0 }}>{p.bullets.filter(Boolean).map((b, j) => <li key={j}>{b}</li>)}</ul>
        </div>))}</>)}
      {d.experience.some(e => e.role) && (<><H>EXPERIENCE</H>{d.experience.filter(e => e.role).map((e, i) => (
        <div key={i} style={{ marginBottom: 4 }}>
          <p style={{ margin: 0 }}><b>{e.role}</b>{e.org && `, ${e.org}`}{e.dates && ` (${e.dates})`}</p>
          <ul style={{ margin: '2px 0 0 16px', padding: 0 }}>{e.bullets.filter(Boolean).map((b, j) => <li key={j}>{b}</li>)}</ul>
        </div>))}</>)}
      {d.achievements.filter(Boolean).length > 0 && (<><H>ACHIEVEMENTS</H><ul style={{ margin: '2px 0 0 16px', padding: 0 }}>{d.achievements.filter(Boolean).map((a, i) => <li key={i}>{a}</li>)}</ul></>)}
    </div>
  );
}

function ResumeBuilder({ user, seedText }) {
  const [d, setD] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/resume/profile', { silent: true })
      .then(r => setD(r.data ? { ...EMPTY, ...r.data } : { ...EMPTY, name: user?.name || '', email: user?.email || '', headline: user?.targetRole ? `Aspiring ${user.targetRole}` : '' }))
      .catch(() => setD({ ...EMPTY, name: user?.name || '', email: user?.email || '' }));
  }, [user]);

  useEffect(() => {
    if (seedText && d) setD(x => ({ ...x, summary: x.summary || seedText.split('\n').slice(0, 2).join(' ').slice(0, 300) }));
  }, [seedText]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!d) return <p className="text-xs text-slate-400">Loading…</p>;
  const set = (k, v) => setD({ ...d, [k]: v });
  const setItem = (k, i, patch) => set(k, d[k].map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const removeItem = (k, i) => set(k, d[k].filter((_, j) => j !== i));

  const save = async () => {
    setSaving(true);
    try {
      const clean = { ...d };
      delete clean.updatedAt;
      await api.put('/resume/profile', clean);
      notify('Resume saved.');
    } catch { /* shown by the app */ } finally { setSaving(false); }
  };

  // A plain function (not a component defined here), so inputs keep focus while typing.
  const bullets = (k, i, item) => (
    <div className="space-y-1">
      {item.bullets.map((b, j) => (
        <div key={j} className="flex gap-1">
          <input className={input} value={b} maxLength={300} placeholder="Action verb + what you built + technology + result"
            aria-label={`Bullet ${j + 1}`} onChange={(e) => setItem(k, i, { bullets: item.bullets.map((x, n) => (n === j ? e.target.value : x)) })} />
          <button onClick={() => setItem(k, i, { bullets: item.bullets.filter((_, n) => n !== j) })} aria-label="Remove bullet" className="text-slate-400 hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      ))}
      {item.bullets.length < 5 && <button onClick={() => setItem(k, i, { bullets: [...item.bullets, ''] })} className="text-[11px] text-purple-300">+ bullet</button>}
    </div>
  );

  return (
    <div className="grid xl:grid-cols-2 gap-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 space-y-3 text-xs">
        <div className="grid sm:grid-cols-2 gap-2">
          {[['name', 'Full name'], ['headline', 'Headline (e.g. Final-year CSE student)'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'City']].map(([k, l]) => (
            <label key={k} className="space-y-0.5"><span className="text-slate-300">{l}</span><input className={input} value={d[k]} onChange={(e) => set(k, e.target.value)} /></label>
          ))}
          <label className="space-y-0.5"><span className="text-slate-300">Links (comma separated)</span>
            <input className={input} value={d.links.join(', ')} onChange={(e) => set('links', e.target.value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 4))} /></label>
        </div>
        <label className="block space-y-0.5"><span className="text-slate-300">Summary (2 lines)</span>
          <textarea className={input} rows={2} maxLength={600} value={d.summary} onChange={(e) => set('summary', e.target.value)} /></label>

        <fieldset className="space-y-2"><legend className="font-bold text-white">Education</legend>
          {d.education.map((e, i) => (
            <div key={i} className="grid sm:grid-cols-4 gap-1">
              {['degree', 'school', 'dates', 'score'].map(f => <input key={f} className={input} placeholder={f} aria-label={`Education ${f}`} value={e[f]} onChange={(ev) => setItem('education', i, { [f]: ev.target.value })} />)}
            </div>
          ))}
          {d.education.length < 4 && <button onClick={() => set('education', [...d.education, { school: '', degree: '', dates: '', score: '' }])} className="text-[11px] text-purple-300">+ education</button>}
        </fieldset>

        <fieldset className="space-y-1"><legend className="font-bold text-white">Skills</legend>
          {d.skills.map((s, i) => (
            <div key={i} className="grid grid-cols-3 gap-1">
              <input className={input} value={s.group} aria-label="Skill group" onChange={(e) => setItem('skills', i, { group: e.target.value })} />
              <input className={`${input} col-span-2`} value={s.items} placeholder="Python, SQL, React" aria-label={`${s.group} skills`} onChange={(e) => setItem('skills', i, { items: e.target.value })} />
            </div>
          ))}
        </fieldset>

        {[['projects', 'Projects', { name: '', tech: '', link: '', bullets: [''] }, ['name', 'tech', 'link']],
          ['experience', 'Experience / internships', { role: '', org: '', dates: '', bullets: [''] }, ['role', 'org', 'dates']]].map(([k, label, blank, fields]) => (
          <fieldset key={k} className="space-y-2"><legend className="font-bold text-white">{label}</legend>
            {d[k].map((item, i) => (
              <div key={i} className="bg-slate-900/60 border border-slate-700 rounded-xl p-2 space-y-1">
                <div className="grid sm:grid-cols-3 gap-1">
                  {fields.map(f => <input key={f} className={input} placeholder={f} aria-label={`${label} ${f}`} value={item[f]} onChange={(e) => setItem(k, i, { [f]: e.target.value })} />)}
                </div>
                {bullets(k, i, item)}
                <button onClick={() => removeItem(k, i)} className="text-[11px] text-red-300">Remove</button>
              </div>
            ))}
            {d[k].length < 5 && <button onClick={() => set(k, [...d[k], blank])} className="text-[11px] text-purple-300 flex items-center gap-1"><Plus className="h-3 w-3" /> add</button>}
          </fieldset>
        ))}

        <label className="block space-y-0.5"><span className="text-slate-300">Achievements (one per line)</span>
          <textarea className={input} rows={3} value={d.achievements.join('\n')} onChange={(e) => set('achievements', e.target.value.split('\n').slice(0, 6))} /></label>

        <div className="flex flex-wrap gap-2 pt-1">
          <button onClick={save} disabled={saving} className="bg-purple-700 hover:bg-purple-500 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1 disabled:opacity-50"><Save className="h-4 w-4" /> Save</button>
          <button onClick={() => window.print()} className="bg-slate-700 hover:bg-slate-600 text-white font-semibold px-4 py-2 rounded-xl flex items-center gap-1"><Download className="h-4 w-4" /> Download PDF</button>
        </div>
        <p className="text-[11px] text-slate-400">"Download PDF" opens the print window: choose "Save as PDF". The layout is one column with plain text, which ATS systems read well.</p>
      </div>
      <div className="rounded-2xl overflow-hidden border border-slate-700 bg-white" aria-label="Resume preview"><ResumePreview d={d} /></div>
    </div>
  );
}

export default function ResumeAnalyzer({ user }) {
  const [tab, setTab] = useState('check');
  const [seed, setSeed] = useState('');
  return (
    <div className="space-y-5">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2"><FileText className="h-6 w-6 text-purple-400" /><h2 className="text-xl font-bold text-white">Resume</h2></div>
        <p className="text-xs text-slate-300">Check your resume like an ATS would and get honest rewrites of your own bullet points, or build a clean one-page resume.</p>
        <div role="tablist" className="flex gap-2">
          {[['check', 'Check my resume'], ['build', 'Build my resume']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`text-xs font-semibold px-4 py-2 rounded-xl border ${tab === k ? 'bg-purple-700/20 border-purple-500 text-white' : 'border-slate-600 text-slate-300'}`}>{l}</button>
          ))}
        </div>
      </div>
      {tab === 'check' ? <ResumeCheck onUseForBuilder={(t) => { setSeed(t); setTab('build'); }} /> : <ResumeBuilder user={user} seedText={seed} />}
    </div>
  );
}
