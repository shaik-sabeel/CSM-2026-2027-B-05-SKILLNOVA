// Coding Practice: 30 DSA problems, Python or JavaScript, run in the browser.
import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Editor from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import { CheckCircle2, Circle, Code2, Lightbulb, Loader2, Play, Send, XCircle } from 'lucide-react';
import api from '../services/api';
import { run, warmUp, isReady } from '../lib/codeRunner';
import { ErrorNotice, Spinner, notify } from './ui/Status';

const DIFF_STYLE = { Easy: 'text-emerald-300', Medium: 'text-amber-300', Hard: 'text-red-300' };
const draftKey = (id, lang) => `skillnova_code_${id}_${lang}`;
const loadDraft = (id, lang) => { try { return localStorage.getItem(draftKey(id, lang)); } catch { return null; } };
const saveDraft = (id, lang, code) => { try { localStorage.setItem(draftKey(id, lang), code); } catch { /* ignore */ } };

function show(v) {
  const s = JSON.stringify(v);
  return s && s.length > 200 ? `${s.slice(0, 200)}…` : s;
}

export default function CodingPractice() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ['coding', 'problems'], queryFn: () => api.get('/coding/problems', { silent: true }).then(r => r.data) });
  const [filter, setFilter] = useState('All');
  const [selectedId, setSelectedId] = useState('two-sum');
  const problem = useQuery({
    queryKey: ['coding', 'problem', selectedId],
    queryFn: () => api.get(`/coding/problems/${selectedId}`, { silent: true }).then(r => r.data),
    enabled: !!selectedId,
  });
  const p = problem.data;

  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(null); // 'run' | 'submit' | null
  const [outcome, setOutcome] = useState(null); // { mode, results, compile_error, stdout, tests }
  const [showHints, setShowHints] = useState(false);

  // Load Python in the background as soon as the page opens.
  useEffect(() => { if (language === 'python') warmUp('python'); }, [language]);

  // When the problem or language changes: draft > last submission > starter code.
  useEffect(() => {
    if (!p) return;
    const last = p.last_submission?.language === language ? p.last_submission.code : null;
    setCode(loadDraft(p.id, language) || last || p.starter[language]);
    setOutcome(null);
    setShowHints(false);
  }, [p, language]);

  const onEdit = (value) => {
    setCode(value ?? '');
    if (p) saveDraft(p.id, language, value ?? '');
  };

  const execute = async (mode) => {
    if (!p) return;
    const tests = mode === 'run' ? p.tests : [...p.tests, ...p.hidden_tests];
    setRunning(mode);
    setOutcome(null);
    let res = await run(language, code, p.functions[language], tests);
    if (!res.compile_error && !Array.isArray(res.results)) res = { compile_error: 'The code runner gave no result. Please try again.' };
    setOutcome({ mode, tests, ...res });
    setRunning(null);
    if (mode === 'submit' && res.results) {
      const passed = res.results.filter(r => r.passed).length;
      try {
        const saved = await api.post('/coding/submissions', { problemId: p.id, language, passed, total: tests.length, code });
        queryClient.invalidateQueries({ queryKey: ['coding'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        if (saved.data.solved) notify(`Solved: ${p.title}!`);
      } catch { /* shown by the app */ }
    }
  };

  const problems = useMemo(
    () => (list.data || []).filter(x => filter === 'All' || (filter === 'Unsolved' ? !x.solved : x.difficulty === filter)),
    [list.data, filter],
  );
  const solvedCount = (list.data || []).filter(x => x.solved).length;
  const passed = outcome?.results?.filter(r => r.passed).length ?? 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2"><Code2 className="h-6 w-6 text-sky-400" /> Coding Practice</h2>
          <p className="text-xs text-slate-400">
            Python or JavaScript. Your code runs safely inside your own browser. <strong>Run</strong> checks the examples; <strong>Submit</strong> checks all tests and saves your progress.
          </p>
        </div>
        {list.data && <span className="text-xs text-slate-300">Solved <strong className="text-emerald-300">{solvedCount}</strong> / {list.data.length}</span>}
      </header>

      {list.isError && <ErrorNotice error={list.error} onRetry={() => list.refetch()} title="Could not load the problems" />}

      <div className="grid lg:grid-cols-[260px_1fr] gap-4">
        {/* Problem list */}
        <nav aria-label="Problem list" className="bg-slate-800 border border-slate-700 rounded-2xl p-3 space-y-2 lg:max-h-[78vh] lg:overflow-y-auto">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter problems">
            {['All', 'Easy', 'Medium', 'Unsolved'].map(f => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                className={`text-[11px] px-2.5 py-1 rounded-full border ${filter === f ? 'bg-sky-700/20 border-sky-500 text-white' : 'border-slate-600 text-slate-300'}`}>{f}</button>
            ))}
          </div>
          {list.isPending ? <Spinner label="Loading problems…" /> : (
            <ul className="space-y-1 max-h-60 lg:max-h-none overflow-y-auto">
              {problems.map(x => (
                <li key={x.id}>
                  <button onClick={() => setSelectedId(x.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center gap-2 ${selectedId === x.id ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-700/60'}`}>
                    {x.solved ? <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-label="solved" /> : <Circle className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />}
                    <span className="flex-1 truncate">{x.title}</span>
                    <span className={`text-[10px] ${DIFF_STYLE[x.difficulty]}`}>{x.difficulty}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>

        {/* Problem + editor */}
        <section className="space-y-3 min-w-0">
          {problem.isPending && <Spinner label="Loading problem…" />}
          {p && (
            <>
              <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-white">{p.title}</h2>
                  <span className={`text-[11px] font-semibold ${DIFF_STYLE[p.difficulty]}`}>{p.difficulty}</span>
                  {p.tags.map(t => <span key={t} className="text-[10px] bg-slate-900 border border-slate-700 text-slate-300 rounded-full px-2 py-0.5">{t}</span>)}
                </div>
                <div className="text-xs text-slate-200 leading-relaxed [&_code]:bg-slate-950 [&_code]:px-1 [&_code]:rounded">
                  <ReactMarkdown>{p.statement}</ReactMarkdown>
                </div>
                <div className="text-[11px] text-slate-400 space-y-0.5">
                  {p.tests.map((t, i) => (
                    <div key={i} className="font-mono break-all">Example {i + 1}: {p.functions[language]}({t.args.map(show).join(', ')}) → {show(t.expected)}</div>
                  ))}
                </div>
                {p.hints.length > 0 && (
                  <div>
                    <button onClick={() => setShowHints(!showHints)} className="text-[11px] text-amber-300 flex items-center gap-1">
                      <Lightbulb className="h-3.5 w-3.5" /> {showHints ? 'Hide hints' : 'Show a hint'}
                    </button>
                    {showHints && <ul className="list-disc pl-5 text-[11px] text-amber-100 mt-1">{p.hints.map((h, i) => <li key={i}>{h}</li>)}</ul>}
                  </div>
                )}
              </div>

              <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-700">
                  <label className="text-xs text-slate-300 flex items-center gap-2">
                    Language
                    <select value={language} onChange={(e) => setLanguage(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                      <option value="python">Python 3</option>
                      <option value="javascript">JavaScript</option>
                    </select>
                  </label>
                  <div className="flex gap-2">
                    <button onClick={() => { onEdit(p.starter[language]); }} className="text-[11px] text-slate-400 hover:text-white px-2">Reset code</button>
                    <button onClick={() => execute('run')} disabled={!!running}
                      className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 disabled:opacity-50">
                      {running === 'run' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} Run
                    </button>
                    <button onClick={() => execute('submit')} disabled={!!running}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 disabled:opacity-50">
                      {running === 'submit' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Submit
                    </button>
                  </div>
                </div>
                <Editor
                  height="340px"
                  theme="vs-dark"
                  language={language}
                  value={code}
                  onChange={onEdit}
                  options={{ fontSize: 13, minimap: { enabled: false }, scrollBeyondLastLine: false, tabSize: language === 'python' ? 4 : 2, automaticLayout: true }}
                  loading={<Spinner label="Loading editor…" />}
                />
              </div>

              {running && language === 'python' && !isReady('python') && (
                <p className="text-[11px] text-slate-400">Starting Python in your browser (first time only, about 10 MB)…</p>
              )}

              {outcome && (
                <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 space-y-2" aria-live="polite">
                  {outcome.compile_error ? (
                    <pre className="text-xs text-red-300 whitespace-pre-wrap font-mono">{outcome.compile_error}</pre>
                  ) : (
                    <>
                      <p className={`text-sm font-bold ${passed === outcome.results.length ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {passed} / {outcome.results.length} tests passed{outcome.mode === 'submit' ? ' (examples + hidden tests)' : ' (examples)'}
                      </p>
                      <ul className="space-y-1 text-[11px] font-mono">
                        {outcome.results.map((r, i) => {
                          const hidden = i >= p.tests.length;
                          return (
                            <li key={i} className="flex gap-2 items-start">
                              {r.passed ? <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" /> : <XCircle className="h-4 w-4 text-red-400 shrink-0" />}
                              <span className="break-all text-slate-300">
                                {hidden ? `Hidden test ${i - p.tests.length + 1}` : `Example ${i + 1}`}
                                {!r.passed && !hidden && <> · expected {show(outcome.tests[i].expected)}, got {r.error ? r.error : show(r.got)}</>}
                                {!r.passed && hidden && r.error && <> · {r.error}</>}
                                {r.passed && r.ms !== undefined && <span className="text-slate-400"> · {r.ms} ms</span>}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                  {outcome.stdout && (
                    <details className="text-[11px]"><summary className="text-slate-400 cursor-pointer">Printed output</summary>
                      <pre className="whitespace-pre-wrap text-slate-300 font-mono mt-1">{outcome.stdout}</pre></details>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
