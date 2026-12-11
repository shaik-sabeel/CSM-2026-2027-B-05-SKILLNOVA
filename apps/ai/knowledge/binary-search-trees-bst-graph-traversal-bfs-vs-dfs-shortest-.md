---
title: Binary Search Trees (BST), Graph Traversal (BFS vs DFS) & Shortest Path
domain: Data Structures & Algorithms
source: MIT OpenCourseWare (6.006) & CLRS Algorithms
url: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
keywords: tree binary search tree bst graph traversal bfs dfs depth first search breadth first search queue stack recursion shortest path dijkstra
---

# Binary Search Trees (BST), Graph Traversal (BFS vs DFS) & Shortest Path

## Explanation

A Binary Search Tree (BST) enforces the ordering invariant: every node in the left subtree has a value strictly less than the root, and right subtree values are strictly greater. In balanced BSTs (like AVL or Red-Black trees), search, insert, and delete execute in O(log N). Graph Traversals systematically visit vertices: Breadth-First Search (BFS) uses a FIFO Queue to traverse layer-by-layer, making it optimal for finding the shortest path in unweighted graphs. Depth-First Search (DFS) uses a LIFO Stack or recursion to plunge deep into branches before backtracking, ideal for cycle detection and topological sorting.

## Complexity

Time Complexity: O(V + E) where V is vertices and E is edges. Space Complexity: O(V) for visited set and traversal queue.

## Example

```python
from collections import deque

def bfs_shortest_path(graph, start, target):
    """Finds shortest path in an unweighted graph using BFS."""
    queue = deque([(start, [start])])
    visited = {start}
    
    while queue:
        current_node, path = queue.popleft()
        if current_node == target:
            return path
        
        for neighbor in graph.get(current_node, []):
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append((neighbor, path + [neighbor]))
    return None

# Graph Adjacency List representation:
graph = {
    'A': ['B', 'C'],
    'B': ['A', 'D', 'E'],
    'C': ['A', 'F'],
    'D': ['B'],
    'E': ['B', 'F'],
    'F': ['C', 'E']
}
print(bfs_shortest_path(graph, 'A', 'F')) # Output: ['A', 'C', 'F']
```

## Interview tip

When asked BFS vs DFS in interviews: 'BFS guarantees shortest path in unweighted graphs because it explores equidistant nodes level by level. DFS is optimal for topological sorting, cycle detection, or exhaustive maze exploration.'
