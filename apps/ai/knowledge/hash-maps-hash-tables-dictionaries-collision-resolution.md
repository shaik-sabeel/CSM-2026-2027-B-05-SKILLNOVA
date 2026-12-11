---
title: Hash Maps, Hash Tables, Dictionaries & Collision Resolution
domain: Data Structures & Algorithms
source: MIT OpenCourseWare (6.006) & CLRS Algorithms
url: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
keywords: hash map dictionary hash table time complexity big o array lookup insertion collision python dict chaining open addressing
---

# Hash Maps, Hash Tables, Dictionaries & Collision Resolution

## Explanation

A Hash Map (Python dictionary, JS Map, Java HashMap) maps keys to values by running keys through a deterministic hash function that produces an array bucket index. It guarantees average O(1) time complexity for lookup, insertion, and deletion. When two keys hash to the same bucket index (Hash Collision), implementations resolve them using Chaining (linked lists or balanced BSTs at each bucket) or Open Addressing (linear or quadratic probing). If all keys hash to the same bucket, worst-case performance degrades to O(N).

## Complexity

Time Complexity: O(1) Average Case for insert/lookup/delete; O(N) Worst Case during severe collisions. Space Complexity: O(N) auxiliary space.

## Example

```python
# Two Sum Problem: Classic O(N) Hash Map Lookup
def two_sum(nums, target):
    lookup = {} # val -> index
    for i, num in enumerate(nums):
        complement = target - num
        if complement in lookup:
            return [lookup[complement], i]
        lookup[num] = i
    return []

# Example usage:
print(two_sum([2, 7, 11, 15], 9)) # Output: [0, 1]
```

## Interview tip

Always mention the Load Factor (typically 0.75). When the ratio of stored elements to bucket capacity exceeds this threshold, the hash table automatically doubles its array capacity and rehashes existing keys.
