---
title: Recursion, Call Stack & Backtracking Algorithms
domain: Data Structures & Algorithms
source: MIT OpenCourseWare (6.006) & CLRS Algorithms
url: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
keywords: recursion recursive call stack base case backtracking fibonacci factorial tree traversal dfs stack overflow python recursion limit
---

# Recursion, Call Stack & Backtracking Algorithms

## Explanation

Recursion is a problem-solving paradigm where a function solves a complex problem by calling itself with smaller subproblems until it reaches a terminating Base Case. Every recursive call pushes an execution frame onto the Call Stack containing local variables and return addresses. Without a proper base case, recursion triggers a Stack Overflow (or Python's RecursionError: maximum recursion depth exceeded). Backtracking extends recursion by systematically exploring candidate solutions and undoing ('backtracking') choices as soon as a constraint is violated.

## Complexity

Time Complexity: O(N) for linear recursion; O(2^N) for naive branching (like Fibonacci). Space Complexity: O(N) auxiliary call stack space.

## Example

```python
# Practical Recursive Problem: Reversing a Linked List or Generating Factorial with Call Stack Trace
def factorial_with_trace(n, depth=0):
    """Calculates n! while tracing call stack frames."""
    indent = "  " * depth
    print(f"{indent}-> Call: factorial({n})")
    
    # 1. Base Case: Essential to prevent stack overflow
    if n <= 1:
        print(f"{indent}<- Base Case reached: 1")
        return 1
    
    # 2. Recursive Step: Subproblem reduction
    result = n * factorial_with_trace(n - 1, depth + 1)
    print(f"{indent}<- Returning: {n} * factorial({n-1}) = {result}")
    return result

# Recursive Binary Tree Depth calculation
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def max_depth(root):
    if not root: 
        return 0
    return 1 + max(max_depth(root.left), max_depth(root.right))
```

## Interview tip

In technical interviews, always state the Base Case before writing recursive logic. When asked how to optimize recursive Fibonacci, explain Memoization or converting to Tail Call / Iteration to eliminate the O(2^N) stack overhead.
