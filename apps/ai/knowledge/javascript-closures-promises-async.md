---
title: JavaScript: Scope, Closures, Promises & async/await
domain: React & Frontend Architecture
source: MDN Web Docs (JavaScript)
url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures
keywords: javascript var let const hoisting closure promise async await event loop microtask callback this arrow function
---

# JavaScript: Scope, Closures, Promises & async/await

## var, let, const

- `var`: function-scoped, hoisted (value `undefined` before the line).
- `let` / `const`: block-scoped; using them before the line is an error (temporal dead zone). `const` cannot be reassigned, but objects inside can change.

## Closures

A function remembers the variables of the place where it was created.

```javascript
function counter() {
  let count = 0;
  return () => ++count;   // keeps access to count
}
const next = counter();
next(); // 1
next(); // 2
```

Used for private state, callbacks and React hooks.

## Promises and async/await

```javascript
async function loadUser(id) {
  try {
    const res = await fetch(`/api/users/${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error(err);
  }
}
// Run in parallel:
const [a, b] = await Promise.all([loadUser(1), loadUser(2)]);
```

## Event loop order

Synchronous code runs first, then **microtasks** (promise callbacks), then **macrotasks** (`setTimeout`). So `console.log` → `Promise.then` → `setTimeout`.

## Interview tip

Arrow functions do not have their own `this`; they use the `this` of the surrounding code.
