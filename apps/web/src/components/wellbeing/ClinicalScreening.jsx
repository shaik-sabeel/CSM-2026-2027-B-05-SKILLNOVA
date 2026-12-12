// PHQ-9 (depression) and GAD-7 (anxiety) screening questionnaires.
// Official wording (Pfizer, free to use); do not change the questions or answer options.
import React, { useState } from 'react';
import { ClipboardCheck, RefreshCw } from 'lucide-react';
import api from '../../services/api';

const OPTIONS = ['Not at all', 'Several days', 'More than half the days', 'Nearly every day'];

export const PHQ9 = [
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling or staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
  'Trouble concentrating on things, such as reading the newspaper or watching television',
  'Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual',
  'Thoughts that you would be better off dead or of hurting yourself in some way',
];

export const GAD7 = [
  'Feeling nervous, anxious or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid as if something awful might happen',
];

function Questionnaire({ title, items, answers, setAnswers, idPrefix }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-bold text-white mb-1">{title}</legend>
      <p className="text-xs text-slate-400">Over the <strong>last 2 weeks</strong>, how often have you been bothered by the following problems?</p>
      {items.map((q, i) => (
        <div key={i} role="radiogroup" aria-labelledby={`${idPrefix}-${i}`} className="bg-slate-900/60 border border-slate-700 rounded-xl p-3 space-y-2">
          <p id={`${idPrefix}-${i}`} className="text-xs text-slate-100">{i + 1}. {q}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {OPTIONS.map((o, v) => (
              <button key={v} type="button" role="radio" aria-checked={answers[i] === v}
                onClick={() => setAnswers(answers.map((a, j) => (j === i ? v : a)))}
                className={`text-[11px] rounded-lg px-2 py-1.5 border ${answers[i] === v ? 'bg-teal-700/20 border-teal-400 text-white' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}>
                {o}
              </button>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

function ResultCard({ name, r, max }) {
  if (!r?.answered) return null;
  const tone = r.follow_up_advised ? 'border-amber-500/50 bg-amber-500/5' : 'border-emerald-500/40 bg-emerald-500/5';
  return (
    <div className={`border rounded-xl p-4 space-y-1 ${tone}`}>
      <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">{name}</p>
      <p className="text-2xl font-extrabold text-white">{r.raw_score} <span className="text-sm text-slate-400">/ {max}</span></p>
      <p className="text-sm text-slate-100">{r.severity}</p>
      {r.follow_up_advised && (
        <p className="text-xs text-amber-200">A score of 10 or more is a good reason to talk to a counsellor or doctor. You can book a session in the Counsellor tab.</p>
      )}
    </div>
  );
}

export default function ClinicalScreening({ mood, onResult, onCrisis }) {
  const [phq, setPhq] = useState(Array(9).fill(null));
  const [gad, setGad] = useState(Array(7).fill(null));
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const phqDone = phq.every(a => a !== null);
  const gadDone = gad.every(a => a !== null);

  const submit = async () => {
    setLoading(true);
    try {
      const body = { mood_rating: mood };
      if (phqDone) body.phq9_scores = phq;
      if (gadDone) body.gad7_scores = gad;
      const res = await api.post('/wellbeing/analyze', body);
      setResult(res.data);
      onResult?.(res.data);
      if (res.data.is_crisis && res.data.safety_eval) onCrisis?.(res.data.safety_eval);
    } catch { /* shown by the app */ } finally { setLoading(false); }
  };

  return (
    <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl space-y-5">
      <div className="flex items-start gap-3">
        <ClipboardCheck className="h-6 w-6 text-teal-300 shrink-0" aria-hidden="true" />
        <div>
          <h3 className="text-lg font-bold text-white">PHQ-9 & GAD-7 screening</h3>
          <p className="text-xs text-slate-300">
            Two short, widely used questionnaires about mood (PHQ-9) and anxiety (GAD-7). They <strong>screen</strong>, they do
            not diagnose: only a doctor or counsellor can do that. Fill in one or both.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Questionnaire title="PHQ-9 (mood)" items={PHQ9} answers={phq} setAnswers={setPhq} idPrefix="phq" />
        <Questionnaire title="GAD-7 (anxiety)" items={GAD7} answers={gad} setAnswers={setGad} idPrefix="gad" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button onClick={submit} disabled={loading || (!phqDone && !gadDone)}
          className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs px-6 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-50">
          {loading && <RefreshCw className="h-4 w-4 animate-spin" />} See my results
        </button>
        <span className="text-[11px] text-slate-400">
          {phqDone ? 'PHQ-9 complete' : `PHQ-9: ${phq.filter(a => a !== null).length}/9`} · {gadDone ? 'GAD-7 complete' : `GAD-7: ${gad.filter(a => a !== null).length}/7`}
        </span>
      </div>

      {result && (
        <div className="grid sm:grid-cols-2 gap-3" aria-live="polite">
          <ResultCard name="PHQ-9 · mood" r={result.breakdown?.phq9} max={27} />
          <ResultCard name="GAD-7 · anxiety" r={result.breakdown?.gad7} max={21} />
        </div>
      )}
      <p className="text-[11px] text-slate-400">PHQ-9 and GAD-7 were developed by Drs. Spitzer, Williams, Kroenke and colleagues, with a grant from Pfizer Inc. No permission is required to use them.</p>
    </div>
  );
}
