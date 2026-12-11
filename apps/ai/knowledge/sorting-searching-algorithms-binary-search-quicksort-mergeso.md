---
title: Sorting & Searching Algorithms (Binary Search, QuickSort & MergeSort)
domain: Data Structures & Algorithms
source: MIT OpenCourseWare (6.006) & CLRS Algorithms
url: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
keywords: sorting binary search merge sort quick sort time complexity nlogn divide and conquer pivot array search algorithm
---

# Sorting & Searching Algorithms (Binary Search, QuickSort & MergeSort)

## Explanation

Binary Search operates on sorted sequences by comparing the target with the middle element and halving the search space in each iteration, achieving O(log N) time. QuickSort is an in-place Divide-and-Conquer algorithm: it picks a pivot, partitions elements into smaller and larger subarrays, and recursively sorts them (average O(N log N) time). MergeSort splits the array into two halves, sorts each, and merges them using O(N) auxiliary space, guaranteeing O(N log N) in all cases (worst, average, best).

## Complexity

Binary Search: O(log N) Time, O(1) Space. MergeSort: O(N log N) Time, O(N) Space. QuickSort: O(N log N) Average Time, O(log N) Stack Space.

## Example

```python
def binary_search(arr, target):
    """O(log N) Binary Search on sorted array."""
    low, high = 0, len(arr) - 1
    while low <= high:
        # Prevent integer overflow: low + (high - low) // 2
        mid = low + (high - low) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

# QuickSort Implementation
def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    middle = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quicksort(left) + middle + quicksort(right)
```

## Interview tip

Highlight that MergeSort is a stable sort (preserves original order of equal elements), which makes it suitable for sorting objects by multiple criteria.
