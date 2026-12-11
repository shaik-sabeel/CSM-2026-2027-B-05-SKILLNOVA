---
title: Linear Data Structures: Arrays, Linked Lists, Stacks & Queues
domain: Data Structures & Algorithms
source: MIT OpenCourseWare 6.006
url: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
keywords: array linked list singly doubly stack queue deque lifo fifo reverse linked list cycle detection
---

# Linear Data Structures: Arrays, Linked Lists, Stacks & Queues

## Array vs linked list

| | Array | Linked list |
|---|---|---|
| Access by index | O(1) | O(n) |
| Insert/delete at front | O(n) | O(1) |
| Memory | contiguous, cache-friendly | extra pointer per node |

## Stack (LIFO) and queue (FIFO)

- **Stack**: push/pop at one end. Uses: function calls, undo, matching brackets, DFS.
- **Queue**: add at back, remove at front. Uses: BFS, task scheduling, printers.
- **Deque**: add/remove at both ends (`collections.deque` in Python).

## Classic problems

```python
def reverse(head):
    prev = None
    while head:
        head.next, prev, head = prev, head, head.next
    return prev

def has_cycle(head):  # Floyd's tortoise and hare
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:
            return True
    return False

def balanced(s):
    pairs, stack = {')': '(', ']': '[', '}': '{'}, []
    for ch in s:
        if ch in '([{':
            stack.append(ch)
        elif ch in pairs and (not stack or stack.pop() != pairs[ch]):
            return False
    return not stack
```

## Interview tip

Draw the pointers on paper before coding linked-list problems; most bugs are lost `next` references.
