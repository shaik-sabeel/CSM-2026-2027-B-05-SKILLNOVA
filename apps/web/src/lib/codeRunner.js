// Runs code in a Web Worker and stops it after a time limit (so an endless loop cannot freeze the page).
// Every request has an id and every reply carries it back, so a late reply (e.g. from the
// background Python warm-up) can never be mistaken for the result of another run.
const WORKERS = { python: '/workers/python-runner.js', javascript: '/workers/js-runner.js' };
const pool = {};
const pending = {}; // language -> Map(id -> resolve)
const ready = { javascript: true, python: false };
let nextId = 1;

function worker(language) {
  if (!pool[language]) {
    const w = new Worker(WORKERS[language]);
    pending[language] = new Map();
    w.onmessage = ({ data }) => {
      const done = pending[language]?.get(data.id);
      if (!done) return;
      pending[language].delete(data.id);
      if (!data.load_error) ready[language] = true;
      done(data);
    };
    w.onerror = (e) => {
      // Worker could not start: fail every waiting request.
      for (const done of pending[language]?.values() || []) done({ compile_error: e.message || 'The code runner failed to start.' });
      pending[language]?.clear();
    };
    pool[language] = w;
  }
  return pool[language];
}

function reset(language) {
  pool[language]?.terminate();
  delete pool[language];
  for (const done of pending[language]?.values() || []) done({ compile_error: 'The runner was restarted.' });
  delete pending[language];
  if (language === 'python') ready.python = false;
}

export const isReady = (language) => ready[language];

/** Start loading Python early (first load downloads ~10 MB, later loads come from the browser cache). */
export function warmUp(language) {
  if (language !== 'python' || ready.python) return Promise.resolve();
  return run(language, '', '', [], { warmup: true }).catch(() => {});
}

/**
 * @returns {Promise<{results?: {passed:boolean, got?:any, error?:string, ms?:number}[], compile_error?: string, stdout?: string, timeout?: boolean}>}
 */
export function run(language, code, fn, tests, { timeoutMs = 8000, warmup = false } = {}) {
  // The first Python run also loads Python itself, so it gets more time.
  if (!ready[language]) timeoutMs = Math.max(timeoutMs, 90000);
  return new Promise((resolve) => {
    const w = worker(language);
    const id = nextId++;
    const timer = setTimeout(() => {
      pending[language]?.delete(id);
      // Endless loop or very slow code: throw the worker away and start a fresh one next time.
      reset(language);
      resolve({ timeout: true, compile_error: `Stopped after ${Math.round(timeoutMs / 1000)} seconds. Check for an endless loop or a very slow solution.` });
    }, timeoutMs);
    pending[language].set(id, (data) => { clearTimeout(timer); resolve(data); });
    w.postMessage({ id, code, fn, tests, warmup });
  });
}
