---
title: Dynamic Programming (Memoization vs Tabulation, 0/1 Knapsack & Coin Change)
domain: Data Structures & Algorithms
source: MIT OpenCourseWare (6.006) & CLRS Algorithms
url: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
keywords: dynamic programming dp memoization tabulation knapsack fibonacci overlapping subproblems optimal substructure coin change
---

# Dynamic Programming (Memoization vs Tabulation, 0/1 Knapsack & Coin Change)

## Explanation

Dynamic Programming (DP) solves complex optimization problems by decomposing them into subproblems and storing the intermediate results to avoid exponential redundant computation. A problem is suited for DP if it satisfies two properties: 1) Overlapping Subproblems (the same subproblems are solved repeatedly) and 2) Optimal Substructure (an optimal solution to the problem contains optimal solutions to its subproblems). Top-Down DP uses recursion with Memoization (caching in an array/dict). Bottom-Up DP uses Tabulation (iteratively building solutions from the base cases).

## Complexity

Time Complexity: O(Amount * Number of Coins). Space Complexity: O(Amount) auxiliary 1D array.

## Example

```python
# Coin Change Problem (Minimum coins to make amount)
def coin_change(coins, amount):
    # dp[i] represents minimum coins needed to make amount i
    dp = [float('inf')] * (amount + 1)
    dp[0] = 0
    
    for a in range(1, amount + 1):
        for coin in coins:
            if a - coin >= 0:
                dp[a] = min(dp[a], 1 + dp[a - coin])
                
    return dp[amount] if dp[amount] != float('inf') else -1

print(coin_change([1, 2, 5], 11)) # Output: 3 (5 + 5 + 1)
```

## Interview tip

When starting a DP question in an interview, first state the brute-force recursive recurrence relation and explain why it is O(2^N). Then explain the state definition (dp[i]), transition equation, and base case.
