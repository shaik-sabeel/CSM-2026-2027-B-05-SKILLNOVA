/* Runs a student's Python code against test cases, inside this browser (Pyodide = Python in WebAssembly).
   Nothing is sent to a server. The page stops this worker if a run takes too long. */
/* global importScripts, loadPyodide */
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let pyodideReady = null;

function load() {
  if (!pyodideReady) {
    importScripts(PYODIDE_URL + 'pyodide.js');
    pyodideReady = loadPyodide({ indexURL: PYODIDE_URL }).then((py) => { self.pyodideLoaded = true; return py; });
  }
  return pyodideReady;
}

const HARNESS = `
import json, copy, io, sys, time, traceback
def __run(code, fn_name, tests_json):
    out = io.StringIO()
    old = sys.stdout
    sys.stdout = out
    results = []
    try:
        ns = {}
        try:
            exec(code, ns)
        except Exception:
            return json.dumps({"compile_error": traceback.format_exc(limit=0)[-1500:], "stdout": out.getvalue()[-2000:]})
        fn = ns.get(fn_name)
        if not callable(fn):
            return json.dumps({"compile_error": f"Function '{fn_name}' was not found. Keep the given function name.", "stdout": out.getvalue()[-2000:]})
        for t in json.loads(tests_json):
            start = time.perf_counter()
            try:
                got = fn(*copy.deepcopy(t["args"]))
                got = json.loads(json.dumps(got))  # tuples -> lists, like the expected answers
                results.append({"passed": got == t["expected"], "got": got, "ms": round((time.perf_counter() - start) * 1000, 2)})
            except Exception as e:
                results.append({"passed": False, "error": f"{type(e).__name__}: {e}"[:500]})
    finally:
        sys.stdout = old
    return json.dumps({"results": results, "stdout": out.getvalue()[-2000:]})
`;

self.onmessage = async ({ data }) => {
  try {
    const py = await load();
    if (data.warmup) return self.postMessage({ id: data.id, ready: true });
    py.runPython(HARNESS);
    const run = py.globals.get('__run');
    const json = run(data.code, data.fn, JSON.stringify(data.tests));
    run.destroy();
    self.postMessage({ id: data.id, ...JSON.parse(json) });
  } catch (err) {
    const msg = String(err && err.message ? err.message : err).slice(-1500);
    // If Python itself could not load (e.g. offline), allow a retry next time.
    if (!self.pyodideLoaded) pyodideReady = null;
    self.postMessage({ id: data.id, compile_error: msg, load_error: !self.pyodideLoaded });
  }
};
