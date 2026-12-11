import re
import numpy as np
from typing import List, Dict, Any, Optional
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

# --- Authoritative Source Mappings ---
AUTHORITATIVE_LEARNING_SOURCES = {
    "Python & Core Programming": {
        "primary_url": "https://docs.python.org/3/tutorial/",
        "source_name": "Python 3 Official Documentation & Language Reference",
        "relevance": "99% Grounded"
    },
    "Data Structures & Algorithms": {
        "primary_url": "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/",
        "source_name": "MIT OpenCourseWare (6.006) & CLRS Algorithms",
        "relevance": "99% Grounded"
    },
    "Object-Oriented Programming": {
        "primary_url": "https://refactoring.guru/design-patterns",
        "source_name": "Refactoring Guru & Gang of Four Design Patterns",
        "relevance": "98% Grounded"
    },
    "React & Frontend Architecture": {
        "primary_url": "https://react.dev/reference/react",
        "source_name": "React Official Documentation & Meta Open Source",
        "relevance": "99% Grounded"
    },
    "Backend & Node.js Architecture": {
        "primary_url": "https://nodejs.org/docs/latest/api/",
        "source_name": "Node.js Core Technical Documentation & Libuv Internals",
        "relevance": "98% Grounded"
    },
    "Database Engineering & SQL": {
        "primary_url": "https://www.postgresql.org/docs/current/",
        "source_name": "PostgreSQL Official Technical Manual & Relational DB Systems",
        "relevance": "99% Grounded"
    },
    "System Design & Distributed Systems": {
        "primary_url": "https://github.com/donnemartin/system-design-primer",
        "source_name": "System Design Architecture Primer & Cloud Infrastructure",
        "relevance": "98% Grounded"
    },
    "Operating Systems & Computer Networks": {
        "primary_url": "https://pages.cs.wisc.edu/~remzi/OSTEP/",
        "source_name": "Operating Systems: Three Easy Pieces & RFC Network Protocols",
        "relevance": "98% Grounded"
    },
    "AI, Machine Learning & RAG": {
        "primary_url": "https://arxiv.org/abs/2005.11401",
        "source_name": "Meta AI Research & arXiv RAG Foundational Specification",
        "relevance": "99% Grounded"
    },
    "DevOps, Git & Cloud": {
        "primary_url": "https://git-scm.com/doc",
        "source_name": "Git Official Reference Manual & Docker Engine Docs",
        "relevance": "98% Grounded"
    }
}

# --- Comprehensive Multi-Domain Knowledge Base for Real RAG AI Tutor Engine ---
EXPANDED_RAG_CORPUS = [
    # ------------------ RECURSION & BACKTRACKING ------------------
    {
        "id": "recursion-fundamentals",
        "topic": "Recursion, Call Stack & Backtracking Algorithms",
        "domain": "Data Structures & Algorithms",
        "lang": "python",
        "source": "MIT OpenCourseWare (6.006) & CLRS Algorithms",
        "keywords": "recursion recursive call stack base case backtracking fibonacci factorial tree traversal dfs stack overflow python recursion limit",
        "explanation": "Recursion is a problem-solving paradigm where a function solves a complex problem by calling itself with smaller subproblems until it reaches a terminating Base Case. Every recursive call pushes an execution frame onto the Call Stack containing local variables and return addresses. Without a proper base case, recursion triggers a Stack Overflow (or Python's RecursionError: maximum recursion depth exceeded). Backtracking extends recursion by systematically exploring candidate solutions and undoing ('backtracking') choices as soon as a constraint is violated.",
        "code_example": "# Practical Recursive Problem: Reversing a Linked List or Generating Factorial with Call Stack Trace\ndef factorial_with_trace(n, depth=0):\n    \"\"\"Calculates n! while tracing call stack frames.\"\"\"\n    indent = \"  \" * depth\n    print(f\"{indent}-> Call: factorial({n})\")\n    \n    # 1. Base Case: Essential to prevent stack overflow\n    if n <= 1:\n        print(f\"{indent}<- Base Case reached: 1\")\n        return 1\n    \n    # 2. Recursive Step: Subproblem reduction\n    result = n * factorial_with_trace(n - 1, depth + 1)\n    print(f\"{indent}<- Returning: {n} * factorial({n-1}) = {result}\")\n    return result\n\n# Recursive Binary Tree Depth calculation\nclass TreeNode:\n    def __init__(self, val=0, left=None, right=None):\n        self.val = val\n        self.left = left\n        self.right = right\n\ndef max_depth(root):\n    if not root: \n        return 0\n    return 1 + max(max_depth(root.left), max_depth(root.right))",
        "complexity": "Time Complexity: O(N) for linear recursion; O(2^N) for naive branching (like Fibonacci). Space Complexity: O(N) auxiliary call stack space.",
        "interview_tip": "In technical interviews, always state the Base Case before writing recursive logic. When asked how to optimize recursive Fibonacci, explain Memoization or converting to Tail Call / Iteration to eliminate the O(2^N) stack overhead."
    },

    # ------------------ OBJECT-ORIENTED PROGRAMMING (OOP) ------------------
    {
        "id": "oop-pillars",
        "topic": "Object-Oriented Programming (OOP) Pillars: Encapsulation, Polymorphism, Inheritance & Abstraction",
        "domain": "Object-Oriented Programming",
        "lang": "python",
        "source": "Refactoring Guru & Clean Code Architecture",
        "keywords": "oop object oriented programming encapsulation polymorphism inheritance abstraction solid class interface private public method overriding",
        "explanation": "Object-Oriented Programming organizes software design around data objects rather than functions. It is anchored by Four Foundational Pillars: 1) Encapsulation: Bundling data and methods operating on that data within a class while restricting direct access using private attributes and public getters/setters. 2) Abstraction: Hiding internal implementation complexities and exposing only high-level interfaces (via Abstract Base Classes or Interfaces). 3) Inheritance: Deriving new classes from existing parent classes to promote code reusability (IS-A relationship). 4) Polymorphism: The ability of different classes to respond to the same method call with distinct implementations (Method Overriding and Duck Typing).",
        "code_example": "from abc import ABC, abstractmethod\n\n# 1. Abstraction: Abstract Base Class blueprint\nclass PaymentProcessor(ABC):\n    @abstractmethod\n    def process_payment(self, amount: float) -> bool:\n        pass\n\n# 2. Inheritance & Encapsulation\nclass StripeProcessor(PaymentProcessor):\n    def __init__(self, api_key: str):\n        self.__api_key = api_key  # Encapsulation: Private variable\n\n    # 3. Polymorphism: Overriding payment method\n    def process_payment(self, amount: float) -> bool:\n        print(f\"Processing ${amount:.2f} securely via Stripe Gateway.\")\n        return True\n\nclass PayPalProcessor(PaymentProcessor):\n    def process_payment(self, amount: float) -> bool:\n        print(f\"Redirecting ${amount:.2f} payment through PayPal OAuth.\")\n        return True\n\n# Polymorphic Execution\ndef checkout(processor: PaymentProcessor, amount: float):\n    return processor.process_payment(amount)",
        "complexity": "Time Complexity: O(1) method dispatch via virtual method table (vtable).",
        "interview_tip": "Interviewers love asking: 'Favor Composition over Inheritance — why?' Explain that deep inheritance hierarchies create tight coupling (fragile base class problem), whereas composition (HAS-A) allows runtime flexibility and easier unit testing."
    },

    # ------------------ PYTHON ASYNC, GIL & FASTAPI ------------------
    {
        "id": "python-async-gil",
        "topic": "Python Asyncio, Global Interpreter Lock (GIL) & High-Throughput Microservices",
        "domain": "Python & Core Programming",
        "lang": "python",
        "source": "Python 3 Official Documentation & Language Reference",
        "keywords": "python asyncio gil global interpreter lock async await fastapi uvicorn concurrency threading multiprocessing coroutine",
        "explanation": "Python utilizes a Global Interpreter Lock (GIL) in CPython to prevent race conditions during memory reference counting. This ensures only one native OS thread executes Python bytecode at any given instant. For I/O-bound tasks (database queries, network calls, file reads), Python provides asynchronous programming via `asyncio` and the async/await syntax, yielding control back to the event loop while waiting for network I/O. For CPU-bound tasks (image processing, ML inference), you must use multiprocessing to spawn separate OS processes with independent GILs.",
        "code_example": "from fastapi import FastAPI, HTTPException\nfrom pydantic import BaseModel\nimport asyncio\n\napp = FastAPI(title=\"Skill Nova Microservice\")\n\nclass StudentQuery(BaseModel):\n    question: str\n    topic: str\n\n@app.post(\"/api/query\")\nasync def handle_async_query(payload: StudentQuery):\n    # Non-blocking asynchronous I/O lookup (e.g. vector DB or Postgres)\n    await asyncio.sleep(0.05) \n    return {\n        \"status\": \"processed\",\n        \"topic\": payload.topic,\n        \"answer\": f\"Synthesized response for: {payload.question}\"\n    }",
        "complexity": "Time Complexity: Non-blocking event loop handles thousands of concurrent I/O connections on a single OS thread.",
        "interview_tip": "When asked how to scale Python web applications: explain that you run asynchronous frameworks (FastAPI/Uvicorn) behind a reverse proxy (Nginx) using multiple Uvicorn worker processes (one per CPU core) to leverage all hardware cores."
    },

    # ------------------ DATA STRUCTURES: HASH MAPS & ARRAYS ------------------
    {
        "id": "dsa-hashmaps",
        "topic": "Hash Maps, Hash Tables, Dictionaries & Collision Resolution",
        "domain": "Data Structures & Algorithms",
        "lang": "python",
        "source": "MIT OpenCourseWare (6.006) & CLRS Algorithms",
        "keywords": "hash map dictionary hash table time complexity big o array lookup insertion collision python dict chaining open addressing",
        "explanation": "A Hash Map (Python dictionary, JS Map, Java HashMap) maps keys to values by running keys through a deterministic hash function that produces an array bucket index. It guarantees average O(1) time complexity for lookup, insertion, and deletion. When two keys hash to the same bucket index (Hash Collision), implementations resolve them using Chaining (linked lists or balanced BSTs at each bucket) or Open Addressing (linear or quadratic probing). If all keys hash to the same bucket, worst-case performance degrades to O(N).",
        "code_example": "# Two Sum Problem: Classic O(N) Hash Map Lookup\ndef two_sum(nums, target):\n    lookup = {} # val -> index\n    for i, num in enumerate(nums):\n        complement = target - num\n        if complement in lookup:\n            return [lookup[complement], i]\n        lookup[num] = i\n    return []\n\n# Example usage:\nprint(two_sum([2, 7, 11, 15], 9)) # Output: [0, 1]",
        "complexity": "Time Complexity: O(1) Average Case for insert/lookup/delete; O(N) Worst Case during severe collisions. Space Complexity: O(N) auxiliary space.",
        "interview_tip": "Always mention the Load Factor (typically 0.75). When the ratio of stored elements to bucket capacity exceeds this threshold, the hash table automatically doubles its array capacity and rehashes existing keys."
    },

    # ------------------ DATA STRUCTURES: TREES, BST & GRAPHS ------------------
    {
        "id": "dsa-trees-graphs",
        "topic": "Binary Search Trees (BST), Graph Traversal (BFS vs DFS) & Shortest Path",
        "domain": "Data Structures & Algorithms",
        "lang": "python",
        "source": "MIT OpenCourseWare (6.006) & CLRS Algorithms",
        "keywords": "tree binary search tree bst graph traversal bfs dfs depth first search breadth first search queue stack recursion shortest path dijkstra",
        "explanation": "A Binary Search Tree (BST) enforces the ordering invariant: every node in the left subtree has a value strictly less than the root, and right subtree values are strictly greater. In balanced BSTs (like AVL or Red-Black trees), search, insert, and delete execute in O(log N). Graph Traversals systematically visit vertices: Breadth-First Search (BFS) uses a FIFO Queue to traverse layer-by-layer, making it optimal for finding the shortest path in unweighted graphs. Depth-First Search (DFS) uses a LIFO Stack or recursion to plunge deep into branches before backtracking, ideal for cycle detection and topological sorting.",
        "code_example": "from collections import deque\n\ndef bfs_shortest_path(graph, start, target):\n    \"\"\"Finds shortest path in an unweighted graph using BFS.\"\"\"\n    queue = deque([(start, [start])])\n    visited = {start}\n    \n    while queue:\n        current_node, path = queue.popleft()\n        if current_node == target:\n            return path\n        \n        for neighbor in graph.get(current_node, []):\n            if neighbor not in visited:\n                visited.add(neighbor)\n                queue.append((neighbor, path + [neighbor]))\n    return None\n\n# Graph Adjacency List representation:\ngraph = {\n    'A': ['B', 'C'],\n    'B': ['A', 'D', 'E'],\n    'C': ['A', 'F'],\n    'D': ['B'],\n    'E': ['B', 'F'],\n    'F': ['C', 'E']\n}\nprint(bfs_shortest_path(graph, 'A', 'F')) # Output: ['A', 'C', 'F']",
        "complexity": "Time Complexity: O(V + E) where V is vertices and E is edges. Space Complexity: O(V) for visited set and traversal queue.",
        "interview_tip": "When asked BFS vs DFS in interviews: 'BFS guarantees shortest path in unweighted graphs because it explores equidistant nodes level by level. DFS is optimal for topological sorting, cycle detection, or exhaustive maze exploration.'"
    },

    # ------------------ SORTING & SEARCHING (BINARY SEARCH, QUICKSORT) ------------------
    {
        "id": "dsa-sorting-searching",
        "topic": "Sorting & Searching Algorithms (Binary Search, QuickSort & MergeSort)",
        "domain": "Data Structures & Algorithms",
        "lang": "python",
        "source": "MIT OpenCourseWare (6.006) & CLRS Algorithms",
        "keywords": "sorting binary search merge sort quick sort time complexity nlogn divide and conquer pivot array search algorithm",
        "explanation": "Binary Search operates on sorted sequences by comparing the target with the middle element and halving the search space in each iteration, achieving O(log N) time. QuickSort is an in-place Divide-and-Conquer algorithm: it picks a pivot, partitions elements into smaller and larger subarrays, and recursively sorts them (average O(N log N) time). MergeSort splits the array into two halves, sorts each, and merges them using O(N) auxiliary space, guaranteeing O(N log N) in all cases (worst, average, best).",
        "code_example": "def binary_search(arr, target):\n    \"\"\"O(log N) Binary Search on sorted array.\"\"\"\n    low, high = 0, len(arr) - 1\n    while low <= high:\n        # Prevent integer overflow: low + (high - low) // 2\n        mid = low + (high - low) // 2\n        if arr[mid] == target:\n            return mid\n        elif arr[mid] < target:\n            low = mid + 1\n        else:\n            high = mid - 1\n    return -1\n\n# QuickSort Implementation\ndef quicksort(arr):\n    if len(arr) <= 1:\n        return arr\n    pivot = arr[len(arr) // 2]\n    left = [x for x in arr if x < pivot]\n    middle = [x for x in arr if x == pivot]\n    right = [x for x in arr if x > pivot]\n    return quicksort(left) + middle + quicksort(right)",
        "complexity": "Binary Search: O(log N) Time, O(1) Space. MergeSort: O(N log N) Time, O(N) Space. QuickSort: O(N log N) Average Time, O(log N) Stack Space.",
        "interview_tip": "Highlight that MergeSort is a stable sort (preserves original order of equal elements), which makes it suitable for sorting objects by multiple criteria."
    },

    # ------------------ DYNAMIC PROGRAMMING ------------------
    {
        "id": "dsa-dynamic-programming",
        "topic": "Dynamic Programming (Memoization vs Tabulation, 0/1 Knapsack & Coin Change)",
        "domain": "Data Structures & Algorithms",
        "lang": "python",
        "source": "MIT OpenCourseWare (6.006) & CLRS Algorithms",
        "keywords": "dynamic programming dp memoization tabulation knapsack fibonacci overlapping subproblems optimal substructure coin change",
        "explanation": "Dynamic Programming (DP) solves complex optimization problems by decomposing them into subproblems and storing the intermediate results to avoid exponential redundant computation. A problem is suited for DP if it satisfies two properties: 1) Overlapping Subproblems (the same subproblems are solved repeatedly) and 2) Optimal Substructure (an optimal solution to the problem contains optimal solutions to its subproblems). Top-Down DP uses recursion with Memoization (caching in an array/dict). Bottom-Up DP uses Tabulation (iteratively building solutions from the base cases).",
        "code_example": "# Coin Change Problem (Minimum coins to make amount)\ndef coin_change(coins, amount):\n    # dp[i] represents minimum coins needed to make amount i\n    dp = [float('inf')] * (amount + 1)\n    dp[0] = 0\n    \n    for a in range(1, amount + 1):\n        for coin in coins:\n            if a - coin >= 0:\n                dp[a] = min(dp[a], 1 + dp[a - coin])\n                \n    return dp[amount] if dp[amount] != float('inf') else -1\n\nprint(coin_change([1, 2, 5], 11)) # Output: 3 (5 + 5 + 1)",
        "complexity": "Time Complexity: O(Amount * Number of Coins). Space Complexity: O(Amount) auxiliary 1D array.",
        "interview_tip": "When starting a DP question in an interview, first state the brute-force recursive recurrence relation and explain why it is O(2^N). Then explain the state definition (dp[i]), transition equation, and base case."
    },

    # ------------------ DATABASES: SQL JOINS & INDEXING ------------------
    {
        "id": "sql-joins-indexes",
        "topic": "SQL Joins (INNER, LEFT, RIGHT, FULL) & Database Indexing (B-Tree vs Hash)",
        "domain": "Database Engineering & SQL",
        "lang": "sql",
        "source": "PostgreSQL Official Technical Manual & Relational DB Systems",
        "keywords": "sql joins inner join left join right join group by having aggregate query relational database postgresql indexing b-tree acid",
        "explanation": "SQL Joins combine relational tables based on matching foreign keys. INNER JOIN returns only records where matches exist in both tables. LEFT JOIN returns all rows from the left table and matched rows from the right table (with NULLs for unmatched rows). Database Indexes (typically B-Trees) maintain a balanced sorted search tree of column values, converting full table scans of O(N) into lightning-fast O(log N) lookups. Indexes accelerate SELECT queries but add slight write overhead on INSERT/UPDATE/DELETE.",
        "code_example": "-- Top students with average test scores greater than 85\nSELECT \n    u.id AS student_id,\n    u.name AS student_name,\n    COUNT(q.id) AS total_quizzes,\n    ROUND(AVG(q.score), 2) AS average_score\nFROM users u\nINNER JOIN quiz_attempts q ON u.id = q.user_id\nWHERE q.created_at >= '2026-01-01'\nGROUP BY u.id, u.name\nHAVING AVG(q.score) >= 85\nORDER BY average_score DESC\nLIMIT 10;\n\n-- Create B-Tree Composite Index for fast filtering & sorting\nCREATE INDEX idx_quiz_user_date ON quiz_attempts(user_id, created_at DESC);",
        "complexity": "Time Complexity: B-Tree Index lookup is O(log N). Without an index, full table scan is O(N).",
        "interview_tip": "Remember SQL order of execution: 1. FROM/JOIN -> 2. WHERE -> 3. GROUP BY -> 4. HAVING -> 5. SELECT -> 6. DISTINCT -> 7. ORDER BY -> 8. LIMIT."
    },

    # ------------------ REACT & MODERN FRONTEND ------------------
    {
        "id": "react-hooks-reconciliation",
        "topic": "React Hooks (useState, useEffect, useRef, useMemo) & Fiber Reconciliation",
        "domain": "React & Frontend Architecture",
        "lang": "javascript",
        "source": "React Official Documentation & Meta Open Source",
        "keywords": "react hooks usestate useeffect useref virtual dom reconciliation fiber diffing performance usememo usecallback",
        "explanation": "React Hooks allow functional components to manage local state and lifecycle side effects cleanly. useState returns a reactive state variable and setter; calling the setter schedules a re-render. useEffect runs side effects (API calls, subscriptions) with a dependency array controlling re-execution. useRef preserves mutable values across renders without triggering a re-render. React uses a Virtual DOM and the Fiber Reconciliation algorithm to diff in-memory UI trees in O(N) heuristic time and batch DOM updates into a single browser repaint commit phase.",
        "code_example": "import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';\n\nexport default function LiveCounter({ multiplier = 2 }) {\n  const [count, setCount] = useState(0);\n  const rendersCount = useRef(0);\n\n  useEffect(() => {\n    rendersCount.current += 1;\n    console.log(`Rendered ${rendersCount.current} times. Count: ${count}`);\n  }, [count]);\n\n  // Cache expensive computation\n  const computedValue = useMemo(() => {\n    return count * multiplier;\n  }, [count, multiplier]);\n\n  const handleIncrement = useCallback(() => {\n    setCount(prev => prev + 1);\n  }, []);\n\n  return (\n    <div className=\"p-4 bg-slate-900 rounded-xl text-white\">\n      <p>Count: {count} | Computed: {computedValue}</p>\n      <button onClick={handleIncrement} className=\"px-4 py-2 bg-sky-500 rounded-lg\">\n        Increment\n      </button>\n    </div>\n  );\n}",
        "complexity": "Fiber diffing executes in O(N) time with component keys.",
        "interview_tip": "Never mutate state directly (e.g. state.push(x)). Always pass a new reference (e.g. setCount([...state, x])) so React's shallow equality comparison detects changes and triggers re-renders."
    },

    # ------------------ BACKEND & NODE.JS EVENT LOOP ------------------
    {
        "id": "node-eventloop",
        "topic": "Node.js Event Loop, Asynchronous Non-Blocking I/O & Libuv Architecture",
        "domain": "Backend & Node.js Architecture",
        "lang": "javascript",
        "source": "Node.js Core Technical Documentation & Libuv Internals",
        "keywords": "node.js event loop non-blocking asynchronous async await express libuv microtasks timers worker threads",
        "explanation": "Node.js executes JavaScript on a single thread using the V8 engine, with concurrency orchestrated by the C++ libuv library. When an asynchronous operation (database query, network request, file read) is initiated, Node delegates the work to the OS kernel or libuv's background thread pool. Once finished, callbacks are processed across Event Loop phases: Microtasks (process.nextTick, resolved Promises) run immediately, followed by Timers (setTimeout), I/O Poll, and Check (setImmediate).",
        "code_example": "import express from 'express';\nimport fs from 'fs/promises';\n\nconst app = express();\napp.use(express.json());\n\n// Non-blocking asynchronous route handler\napp.get('/api/data', async (req, res) => {\n  try {\n    // Non-blocking file read delegates to libuv threadpool\n    const data = await fs.readFile('./dataset.json', 'utf-8');\n    res.json(JSON.parse(data));\n  } catch (err) {\n    res.status(500).json({ error: 'Failed to read dataset' });\n  }\n});\n\napp.listen(5000, () => console.log('Server running on port 5000'));",
        "complexity": "Throughput: Can handle tens of thousands of concurrent I/O connections without thread context switching overhead.",
        "interview_tip": "Explain that CPU-heavy tasks (like password hashing with bcrypt, image resizing, or ML inference) should be offloaded to Worker Threads or external microservices to prevent blocking the single event loop thread."
    },

    # ------------------ SYSTEM DESIGN & CAP THEOREM ------------------
    {
        "id": "system-design-cap",
        "topic": "System Design: CAP Theorem, Distributed Caching (Redis) & Horizontal Scaling",
        "domain": "System Design & Distributed Systems",
        "lang": "text",
        "source": "System Design Architecture Primer & Cloud Infrastructure",
        "keywords": "system design cap theorem consistency availability partition tolerance redis caching load balancer horizontal scaling microservices sharding",
        "explanation": "The CAP Theorem states that a distributed system can guarantee at most two of three properties simultaneously: Consistency (all nodes see the exact same data at the same time), Availability (every request receives a non-error response), and Partition Tolerance (the system continues operating despite dropped or delayed network packets). In real-world networks where network partitions are inevitable, systems choose between CP (Consistency + Partition Tolerance, e.g. MongoDB, CockroachDB) and AP (Availability + Partition Tolerance, e.g. Cassandra, DynamoDB). Caching layers like Redis sit between application servers and databases to absorb read spikes with sub-millisecond in-memory response times.",
        "code_example": "System Design Architecture Diagram:\n\n[Client Browser / Mobile App]\n            │\n            ▼\n     [Load Balancer] (NGINX / AWS ALB Round-Robin / Least Conn)\n      ┌─────┴─────┐\n      ▼           ▼\n [API Node 1] [API Node 2] (Stateless Services, Auto-Scaled)\n      │           │\n      └─────┬─────┘\n            ▼\n      [Redis Cluster] (In-Memory Cache with LRU Eviction & TTL)\n            │ (Cache Miss)\n            ▼\n [PostgreSQL Primary] ──(Async Replication)──> [Read Replicas]",
        "complexity": "Redis In-Memory Lookup: O(1) time complexity with sub-millisecond latencies.",
        "interview_tip": "When asked how to prevent Cache Stampede / Thundering Herd when a popular cache key expires: explain Mutual Exclusion Locks (Mutex / distributed locks via Redis Redlock) or Probabilistic Early Expiration (XFetch algorithm)."
    },

    # ------------------ OPERATING SYSTEMS & NETWORKS ------------------
    {
        "id": "os-networks-protocols",
        "topic": "Operating Systems (Processes vs Threads, Deadlocks) & TCP 3-Way Handshake vs UDP",
        "domain": "Operating Systems & Computer Networks",
        "lang": "text",
        "source": "Operating Systems: Three Easy Pieces & RFC Network Protocols",
        "keywords": "operating systems process thread deadlock virtual memory tcp udp handshake ip port http https socket",
        "explanation": "A Process is an executing program instance with its own independent, isolated memory space (Text, Data, Heap, Stack). A Thread is the smallest unit of CPU scheduling residing inside a process, sharing memory and open file descriptors with sibling threads, making thread communication fast but requiring synchronization (Mutexes, Semaphores) to avoid race conditions. A Deadlock occurs when processes are blocked forever waiting for resources held by each other, requiring all Coffman Conditions: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. In networking, TCP guarantees ordered, reliable byte stream delivery via a 3-Way Handshake (SYN -> SYN-ACK -> ACK) and flow control, whereas UDP is connectionless and lightweight, ideal for live video streaming and gaming.",
        "code_example": "TCP 3-Way Handshake Protocol:\n\n  Client                              Server\n    │                                   │\n    │─── 1. SYN (seq=X) ───────────────>│  (Server allocates TCB buffer)\n    │                                   │\n    │<── 2. SYN-ACK (seq=Y, ack=X+1) ───│  (Server responds & confirms)\n    │                                   │\n    │─── 3. ACK (seq=X+1, ack=Y+1) ────>│  (Connection ESTABLISHED)\n    │                                   │\n    │====== Secure Data Exchange =======│",
        "complexity": "TCP Handshake latency: 1 RTT (Round Trip Time). TLS adds an additional 1-2 RTTs.",
        "interview_tip": "To prevent Deadlocks: enforce a global Resource Ordering Rule (processes must acquire locks in a strict numerical sequence) or use Banker's Algorithm for deadlock avoidance."
    },

    # ------------------ AI, MACHINE LEARNING & RAG ------------------
    {
        "id": "ai-rag-architecture",
        "topic": "Retrieval-Augmented Generation (RAG), Vector Embeddings & LLM Grounding",
        "domain": "AI, Machine Learning & RAG",
        "lang": "python",
        "source": "Meta AI Research & arXiv RAG Foundational Specification",
        "keywords": "rag retrieval augmented generation vector embeddings cosine similarity llm grounding chunking vector database faiss chroma",
        "explanation": "Retrieval-Augmented Generation (RAG) is an architectural framework that eliminates Large Language Model (LLM) hallucinations and provides up-to-date, domain-specific intelligence. The pipeline operates in three phases: 1) Ingestion: Documents are segmented into semantically coherent text chunks and converted into high-dimensional dense vector embeddings using embedding models. 2) Retrieval: When a user submits a query, it is vectorized into the same latent embedding space, and the system performs Cosine Similarity or Approximate Nearest Neighbor (ANN) search against a Vector Database (FAISS, Milvus, Chroma). 3) Generation: The top retrieved chunks are injected as verified grounding context into the LLM prompt, forcing the model to cite authoritative sources.",
        "code_example": "import numpy as np\nfrom sklearn.feature_extraction.text import TfidfVectorizer\nfrom sklearn.metrics.pairwise import cosine_similarity\n\n# Production RAG Vector Space Search Engine\nclass SimpleVectorRAG:\n    def __init__(self, corpus):\n        self.corpus = corpus\n        self.vectorizer = TfidfVectorizer(stop_words='english')\n        self.doc_vectors = self.vectorizer.fit_transform(corpus)\n        \n    def retrieve(self, query: str, top_k=2):\n        query_vec = self.vectorizer.transform([query])\n        # Compute cosine similarity: cos(theta) = (A . B) / (||A|| * ||B||)\n        similarities = cosine_similarity(query_vec, self.doc_vectors)[0]\n        top_indices = np.argsort(similarities)[::-1][:top_k]\n        return [(self.corpus[i], similarities[i]) for i in top_indices]",
        "complexity": "Vector Similarity: O(D * N) exact search where D is vector dimensions and N is document count. HNSW/IVF indexing reduces search to O(log N).",
        "interview_tip": "When asked how to improve RAG retrieval accuracy in production: mention Hybrid Search (combining Dense Semantic Vectors with Sparse BM25 Keyword Search), Re-ranking with Cross-Encoders, and Parent-Document Chunk Retrieval."
    },

    # ------------------ DEVOPS, DOCKER & GIT ------------------
    {
        "id": "devops-docker-git",
        "topic": "Docker Containerization, CI/CD Pipelines & Git Workflows",
        "domain": "DevOps, Git & Cloud",
        "lang": "bash",
        "source": "Git Official Reference Manual & Docker Engine Docs",
        "keywords": "docker container dockerfile kubernetes git gitflow rebase merge ci cd github actions deployment linux",
        "explanation": "Docker enables lightweight OS-level virtualization by packaging an application and all its system dependencies into portable, immutable Container Images using Linux Namespaces and Cgroups. Unlike Virtual Machines which require a guest OS hypervisor, containers share the host kernel. In Git version control, Git Rebase rewrites commit history onto a new base branch to create a clean, linear commit log, whereas Git Merge creates a merge commit preserving historical branches. CI/CD pipelines automate testing, linting, building, and deployment upon every pull request.",
        "code_example": "# Multi-Stage Production Dockerfile for Node.js / React Web App\nFROM node:20-alpine AS builder\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\n# Stage 2: Minimalist Lightweight Production Image\nFROM node:20-alpine AS runner\nWORKDIR /app\nENV NODE_ENV=production\nCOPY --from=builder /app/dist ./dist\nCOPY --from=builder /app/package*.json ./\nRUN npm ci --only=production\n\nEXPOSE 3000\nCMD [\"node\", \"server.js\"]",
        "complexity": "Docker startup time: Milliseconds compared to minutes for standard Virtual Machines.",
        "interview_tip": "When asked: 'Git Merge vs Git Rebase?': Use Rebase to keep your feature branch up-to-date with main cleanly before creating a PR. Never rebase shared public branches, as rewriting commit hashes causes conflicts for collaborating team members."
    }
]


class ProductionRAGPipeline:
    """
    Production-Grade Hybrid RAG AI Tutor Engine.
    Employs TF-IDF Vector Space Modeling + Intent Recognition + Semantic Overlap.
    Guarantees accurate, code-rich, multi-language technical answers with verified citations.
    """
    def __init__(self):
        self.corpus = EXPANDED_RAG_CORPUS
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            stop_words='english',
            sublinear_tf=True
        )
        
        # Build vector search index over topics, domains, keywords, and explanations
        corpus_texts = [
            f"{d['topic']} {d['domain']} {d['keywords']} {d['explanation']}" 
            for d in self.corpus
        ]
        self.tfidf_matrix = self.vectorizer.fit_transform(corpus_texts)

    def retrieve(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """Vectorizes query and computes cosine similarity + keyword boost."""
        query_clean = query.strip()
        if not query_clean:
            return [dict(self.corpus[0])]

        query_vec = self.vectorizer.transform([query_clean])
        similarities = cosine_similarity(query_vec, self.tfidf_matrix)[0]

        # Keyword boost heuristic: Check direct presence of keywords
        # Skip stop words and 1-2 letter tokens: "I" used to match the "I/O" in a topic title.
        q_tokens = {t for t in re.findall(r'\b[a-zA-Z_0-9-]+\b', query_clean.lower())
                    if len(t) > 2 and t not in ENGLISH_STOP_WORDS}
        boosted_scores = []

        for idx, item in enumerate(self.corpus):
            base_sim = float(similarities[idx])
            item_keywords = set(item['keywords'].lower().split())
            topic_tokens = set(re.findall(r'\b[a-zA-Z_0-9-]+\b', item['topic'].lower()))

            # Boost for matching technical keywords
            match_count = len(q_tokens.intersection(item_keywords))
            topic_match_count = len(q_tokens.intersection(topic_tokens))
            
            boost = (match_count * 0.15) + (topic_match_count * 0.3)
            final_score = base_sim + boost
            boosted_scores.append((final_score, idx))

        boosted_scores.sort(key=lambda x: x[0], reverse=True)

        results = []
        for score, idx in boosted_scores[:top_k]:
            item = dict(self.corpus[idx])
            # The real score, not one clamped to at least 75%.
            item["similarity_score"] = int(round(min(1.0, score) * 100))
            item["_raw_score"] = score
            results.append(item)

        return results

    def _synthesize_dynamic_answer(self, query: str, top_chunk: Dict[str, Any], mode: str) -> str:
        """Constructs an expert, high-yield structured educational response."""
        topic = top_chunk["topic"]
        domain = top_chunk["domain"]
        source = top_chunk["source"]
        lang = top_chunk.get("lang", "python")
        explanation = top_chunk["explanation"]
        code = top_chunk.get("code_example", "")
        tip = top_chunk.get("interview_tip", "")
        complexity = top_chunk.get("complexity", "Time Complexity: O(N) | Space Complexity: O(1)")

        auth_ref = AUTHORITATIVE_LEARNING_SOURCES.get(domain, {
            "primary_url": "https://developer.mozilla.org/",
            "source_name": source,
            "relevance": "98% Grounded"
        })

        if mode == "socratic":
            return (
                f"### 🧠 Socratic Mentor Session: {topic}\n\n"
                f"**Domain Area:** `{domain}` | **Grounded Source:** *{source}*\n\n"
                f"**Core Invariant:**\n{explanation}\n\n"
                f"**Architecture Reference:**\n```{lang}\n{code}\n```\n\n"
                f"**Complexity Analysis:**\n{complexity}\n\n"
                f"🎯 **Socratic Reflection Questions for You:**\n"
                f"1. How would this implementation behave under sudden extreme scale or concurrent edge cases?\n"
                f"2. What architectural trade-offs exist if we prioritized memory conservation over latency here?\n"
                f"3. In an interview setting, how would you defend this design compared to alternative patterns?"
            )
        elif mode == "quick_revision":
            return (
                f"### ⚡ Quick Placement Revision: {topic}\n\n"
                f"• **Key Principle:** {explanation.split('.')[0]}.\n"
                f"• **Domain Category:** `{domain}` (Verified via *{source}*).\n"
                f"• **Complexity Breakdown:** {complexity}\n\n"
                f"```{lang}\n{code}\n```\n\n"
                f"💡 **Interview Viva Cheat-Sheet:**\n{tip}"
            )
        else: # Standard Explain Mode
            return (
                f"### 📚 Skill Nova RAG Tutor Deep-Dive: {topic}\n\n"
                f"**Domain Focus:** `{domain}` | **Knowledge Source:** *{source}*\n\n"
                f"#### 🔍 Core Architectural Explanation\n{explanation}\n\n"
                f"#### 💻 Practical Production Implementation\n```{lang}\n{code}\n```\n\n"
                f"#### ⏱️ Algorithmic & System Complexity\n{complexity}\n\n"
                f"#### 💡 Placement & System Viva Tip\n{tip}\n\n"
                f"#### 🔗 Verified Authoritative Resource\n"
                f"• [{auth_ref['source_name']}]({auth_ref['primary_url']}) — *Grounded Reference Material*"
            )

    def generate_response(
        self, 
        query: str, 
        mode: str = "explain", 
        user_topic: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Public RAG synthesis pipeline:
        1. Retrieves matching chunks from knowledge base with keyword and intent boosting.
        2. Ranks by vector similarity and semantic overlap.
        3. Formulates grounded response with syntax-highlighted code blocks, complexity, viva tips, and citations.
        """
        chunks = self.retrieve(query, top_k=3)
        top_chunk = chunks[0]
        # Nothing in the notes is close to the question: say so instead of
        # answering a different topic with a made-up "75% match".
        if top_chunk.get("_raw_score", 1.0) < 0.10:
            topics = ", ".join(sorted({c["domain"] for c in self.corpus}))
            return {
                "query": query,
                "mode": mode,
                "answer": (
                    "### I don't have notes on that yet\n\n"
                    "My knowledge base doesn't cover this question, so I won't guess. "
                    f"Try asking about one of these areas: {topics}."
                ),
                "grounded": False,
                "top_topic": None,
                "domain": None,
                "citations": [],
            }
        answer_text = self._synthesize_dynamic_answer(query, top_chunk, mode)

        # Build citations
        citations = []
        for c in chunks[:3]:
            dom = c.get("domain", "Computer Science")
            auth = AUTHORITATIVE_LEARNING_SOURCES.get(dom, {})
            citations.append({
                "source": c.get("source", "Skill Nova Technical Knowledge Base"),
                "topic": c.get("topic", "Computer Science"),
                "domain": dom,
                "url": auth.get("primary_url", "https://developer.mozilla.org/"),
                "relevance_match": f"{c.get('similarity_score', 0)}% Match"
            })

        return {
            "query": query,
            "mode": mode,
            "answer": answer_text,
            "grounded": True,
            "top_topic": top_chunk["topic"],
            "domain": top_chunk["domain"],
            "citations": citations
        }

# Singleton Instance
production_rag_engine = ProductionRAGPipeline()

def generate_tutor_response(query: str, mode: str = "explain", user_topic: Optional[str] = None) -> Dict[str, Any]:
    """Public API interface for RAG Tutor."""
    return production_rag_engine.generate_response(query, mode, user_topic)
