---
title: Time & Space Complexity (Big-O Notation)
domain: Data Structures & Algorithms
source: MIT OpenCourseWare 6.006
url: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
keywords: big o notation time complexity space complexity o(1) o(log n) o(n) o(n log n) o(n^2) amortized best worst average
---

# Time & Space Complexity (Big-O Notation)

## What Big-O means

Big-O describes how running time (or memory) **grows** as input size n grows, ignoring constants. It is usually the **worst case**.

| Big-O | Name | Example |
|---|---|---|
| O(1) | constant | array index, hash map lookup (average) |
| O(log n) | logarithmic | binary search |
| O(n) | linear | one loop over the list |
| O(n log n) | linearithmic | merge sort, heap sort |
| O(n²) | quadratic | two nested loops, bubble sort |
| O(2ⁿ) | exponential | all subsets, naive Fibonacci |

## Rules of thumb

- Drop constants and smaller terms: O(3n + 10) = O(n).
- Loops one after another add; nested loops multiply.
- Halving the problem each step gives log n.
- Recursion: count calls × work per call (or use the Master theorem).

## Space complexity

Extra memory used: a new array of size n is O(n); recursion depth d uses O(d) stack.

## Amortized cost

Appending to a dynamic array is O(1) amortized: occasional O(n) resizes are spread over many cheap appends.

## Interview tip

Always state time *and* space complexity of your solution, and say if it is average or worst case.
