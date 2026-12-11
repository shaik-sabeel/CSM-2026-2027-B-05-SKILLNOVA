/* Runs a student's JavaScript code against test cases in this browser (a Web Worker has no access to the page). */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

self.onmessage = ({ data }) => {
  if (data.warmup) return self.postMessage({ id: data.id, ready: true });
  const logs = [];
  const fmt = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
  console.log = (...a) => logs.push(a.map(fmt).join(' '));
  let fn;
  try {
    // eslint-disable-next-line no-new-func
    fn = new Function(`${data.code}\nreturn typeof ${data.fn} === 'function' ? ${data.fn} : undefined;`)();
  } catch (err) {
    return self.postMessage({ id: data.id, compile_error: `${err.name}: ${err.message}`, stdout: logs.join('\n') });
  }
  if (typeof fn !== 'function') {
    return self.postMessage({ id: data.id, compile_error: `Function '${data.fn}' was not found. Keep the given function name.`, stdout: logs.join('\n') });
  }
  const results = data.tests.map((t) => {
    const start = performance.now();
    try {
      let got = fn(...structuredClone(t.args));
      got = got === undefined ? null : JSON.parse(JSON.stringify(got));
      return { passed: same(got, t.expected), got, ms: Math.round((performance.now() - start) * 100) / 100 };
    } catch (err) {
      return { passed: false, error: `${err.name}: ${err.message}`.slice(0, 500) };
    }
  });
  self.postMessage({ id: data.id, results, stdout: logs.join('\n').slice(-2000) });
};
