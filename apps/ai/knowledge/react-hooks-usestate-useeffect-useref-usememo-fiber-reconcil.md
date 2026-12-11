---
title: React Hooks (useState, useEffect, useRef, useMemo) & Fiber Reconciliation
domain: React & Frontend Architecture
source: React Official Documentation & Meta Open Source
url: https://react.dev/reference/react
keywords: react hooks usestate useeffect useref virtual dom reconciliation fiber diffing performance usememo usecallback
---

# React Hooks (useState, useEffect, useRef, useMemo) & Fiber Reconciliation

## Explanation

React Hooks allow functional components to manage local state and lifecycle side effects cleanly. useState returns a reactive state variable and setter; calling the setter schedules a re-render. useEffect runs side effects (API calls, subscriptions) with a dependency array controlling re-execution. useRef preserves mutable values across renders without triggering a re-render. React uses a Virtual DOM and the Fiber Reconciliation algorithm to diff in-memory UI trees in O(N) heuristic time and batch DOM updates into a single browser repaint commit phase.

## Complexity

Fiber diffing executes in O(N) time with component keys.

## Example

```javascript
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

export default function LiveCounter({ multiplier = 2 }) {
  const [count, setCount] = useState(0);
  const rendersCount = useRef(0);

  useEffect(() => {
    rendersCount.current += 1;
    console.log(`Rendered ${rendersCount.current} times. Count: ${count}`);
  }, [count]);

  // Cache expensive computation
  const computedValue = useMemo(() => {
    return count * multiplier;
  }, [count, multiplier]);

  const handleIncrement = useCallback(() => {
    setCount(prev => prev + 1);
  }, []);

  return (
    <div className="p-4 bg-slate-900 rounded-xl text-white">
      <p>Count: {count} | Computed: {computedValue}</p>
      <button onClick={handleIncrement} className="px-4 py-2 bg-sky-500 rounded-lg">
        Increment
      </button>
    </div>
  );
}
```

## Interview tip

Never mutate state directly (e.g. state.push(x)). Always pass a new reference (e.g. setCount([...state, x])) so React's shallow equality comparison detects changes and triggers re-renders.
