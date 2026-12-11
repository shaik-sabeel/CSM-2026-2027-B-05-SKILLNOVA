import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, XCircle, Sparkles, RefreshCw, CalendarClock, ArrowLeft, ArrowRight } from 'lucide-react';
import api from '../services/api';

const LEVEL_LABEL = { auto: 'Auto (suggested level)', beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

function dueText(r) {
  if (r.due) return 'due now';
  const days = Math.max(1, Math.round((new Date(r.due_at) - Date.now()) / 86400000));
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

export default function Quizzes() {
  const queryClient = useQueryClient();
  const [topicInput, setTopicInput] = useState('Python');
  const [difficulty, setDifficulty] = useState('auto');
  const [loading, setLoading] = useState(false);
  const [quiz, setQuiz] = useState(null); // { attemptId, topic, difficulty, questions }
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState({}); // questionId -> option index
  const [result, setResult] = useState(null);

  const reviews = useQuery({ queryKey: ['quiz-review'], queryFn: () => api.get('/quizzes/review', { silent: true }).then(r => r.data) });

  const startQuiz = async (topic = topicInput, level = difficulty) => {
    setLoading(true);
    setResult(null);
    try {
      const res = await api.post('/quizzes/start', { topic, difficulty: level }, { timeout: 70000 });
      setQuiz(res.data);
      setTopicInput(topic);
      setIndex(0);
      setChosen({});
    } catch {
      /* the error message is shown by the app */
    } finally {
      setLoading(false);
    }
  };

  const submitQuiz = async () => {
    setLoading(true);
    try {
      const answers = quiz.questions.map(q => ({ questionId: q.id, chosen: chosen[q.id] ?? -1 }));
      const res = await api.post(`/quizzes/${quiz.attemptId}/submit`, { answers });
      setResult(res.data);
      queryClient.invalidateQueries({ queryKey: ['quiz-review'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch {
      /* shown by the app */
    } finally {
      setLoading(false);
    }
  };

  const q = quiz?.questions[index];
  const answeredAll = quiz && quiz.questions.every(x => chosen[x.id] !== undefined);
  const due = (reviews.data || []).filter(r => r.due);

  return (
    <div className="space-y-6">
      {/* Header & topic */}
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-lg space-y-4">
        <div className="flex items-center space-x-2">
          <Award className="h-6 w-6 text-amber-400" />
          <h2 className="text-xl font-bold text-white">Adaptive Quizzes</h2>
        </div>
        <p className="text-xs text-slate-300">
          Type any topic. Questions are written by AI (based on the course notes when they cover the topic), saved in a
          question bank and checked by the server. Choose <strong>Auto</strong> and the level follows your scores; topics
          come back for revision after 1, 2, 4, 8… days.
        </p>

        {due.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <CalendarClock className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span className="text-amber-200 font-semibold">Due for revision:</span>
            {due.map(r => (
              <button key={r.topic} onClick={() => startQuiz(r.topic, 'auto')} disabled={loading}
                className="bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-100 rounded-full px-3 py-1 disabled:opacity-50">
                {r.topic} · last {r.last_score_pct}%
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="sm:col-span-2">
            <label htmlFor="quiz-topic" className="block text-xs font-semibold text-slate-400 mb-1">Quiz topic</label>
            <input
              id="quiz-topic"
              type="text"
              value={topicInput}
              maxLength={80}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="e.g. Python, SQL joins, Operating Systems, React hooks"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label htmlFor="quiz-level" className="block text-xs font-semibold text-slate-400 mb-1">Difficulty</label>
            <select
              id="quiz-level"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
            >
              {Object.entries(LEVEL_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>

        <button
          onClick={() => startQuiz()}
          disabled={loading || !topicInput.trim()}
          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-6 py-2.5 rounded-xl shadow-md transition flex items-center space-x-2 disabled:opacity-50"
        >
          {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{loading && !quiz ? 'Preparing your quiz…' : 'Start quiz'}</span>
        </button>
      </div>

      {/* Questions */}
      {quiz && !result && q && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-400 border-b border-slate-700 pb-3">
            <span>Question {index + 1} of {quiz.questions.length}</span>
            <span className="text-amber-400 font-bold">{quiz.topic} · {LEVEL_LABEL[quiz.difficulty]}</span>
          </div>

          <h3 className="text-base font-bold text-white whitespace-pre-wrap">{q.question}</h3>

          <div className="space-y-2.5 pt-2" role="radiogroup" aria-label="Answer options">
            {q.options.map((opt, i) => {
              const selected = chosen[q.id] === i;
              return (
                <button
                  key={i}
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setChosen({ ...chosen, [q.id]: i })}
                  className={`w-full p-3.5 rounded-xl text-left text-xs font-medium transition border ${selected
                    ? 'bg-amber-500/15 border-amber-500 text-white'
                    : 'bg-slate-900 hover:bg-slate-700 border-slate-700 text-slate-200'}`}
                >
                  <span className="font-bold mr-2">{String.fromCharCode(65 + i)}.</span>{opt}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button onClick={() => setIndex(index - 1)} disabled={index === 0}
              className="text-xs text-slate-300 flex items-center gap-1 disabled:opacity-30"><ArrowLeft className="h-4 w-4" /> Previous</button>
            {index + 1 < quiz.questions.length ? (
              <button onClick={() => setIndex(index + 1)} disabled={chosen[q.id] === undefined}
                className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1 disabled:opacity-40">
                Next <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button onClick={submitQuiz} disabled={!answeredAll || loading}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold px-5 py-2 rounded-xl disabled:opacity-40">
                {loading ? 'Checking…' : 'Submit answers'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Results */}
      {quiz && result && (
        <div className="bg-slate-800 border border-emerald-500/40 rounded-2xl p-6 shadow-2xl space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center space-x-2">
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
            <span>You scored {result.score} / {result.total} on {quiz.topic}</span>
          </h3>
          <p className="text-xs text-slate-300">
            Next revision of this topic: <strong>in {result.next_review_in_days} day{result.next_review_in_days === 1 ? '' : 's'}</strong>.
            Suggested level next time: <strong>{LEVEL_LABEL[result.recommended_difficulty]}</strong>.
          </p>
          <ol className="space-y-3">
            {quiz.questions.map((qq, i) => {
              const r = result.results.find(x => x.questionId === qq.id);
              return (
                <li key={qq.id} className={`rounded-xl border p-3 text-xs space-y-1 ${r?.correct ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-red-500/40 bg-red-500/5'}`}>
                  <p className="font-semibold text-slate-100 flex gap-2">
                    {r?.correct ? <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-label="correct" /> : <XCircle className="h-4 w-4 text-red-400 shrink-0" aria-label="wrong" />}
                    <span>{i + 1}. {qq.question}</span>
                  </p>
                  {!r?.correct && r?.chosen >= 0 && <p className="text-red-300">Your answer: {qq.options[r.chosen]}</p>}
                  {r?.answer !== null && <p className="text-emerald-300">Correct answer: {qq.options[r.answer]}</p>}
                  {r?.explanation && <p className="text-slate-400">{r.explanation}</p>}
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => startQuiz(quiz.topic, 'auto')} disabled={loading}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-4 py-2 rounded-xl disabled:opacity-50">
              New quiz on {quiz.topic}
            </button>
            <button onClick={() => { setQuiz(null); setResult(null); }}
              className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold px-4 py-2 rounded-xl">
              Choose another topic
            </button>
          </div>
        </div>
      )}

      {/* Revision schedule */}
      {(reviews.data || []).length > 0 && !quiz && (
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><CalendarClock className="h-4 w-4 text-sky-400" /> Your revision schedule</h3>
          <ul className="grid sm:grid-cols-2 gap-2 text-xs">
            {reviews.data.map(r => (
              <li key={r.topic} className="flex items-center justify-between bg-slate-900 border border-slate-700 rounded-xl px-3 py-2">
                <span className="text-slate-200">{r.topic}</span>
                <span className={r.due ? 'text-amber-300 font-semibold' : 'text-slate-400'}>{dueText(r)} · last {r.last_score_pct}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
