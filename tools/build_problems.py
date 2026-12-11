"""
Builds apps/api/data/problems.json for Coding Practice.

Every expected output is computed by running the reference solution below, so
the tests are always right. Reference solutions are NOT shipped to students.
Run:  python3 tools/build_problems.py
"""
import json
import os
from collections import Counter, deque

P = []


def problem(pid, title, difficulty, tags, statement, py_name, js_name, params, tests, hidden, ref, hints=()):
    cases = [{"args": a, "expected": ref(*json.loads(json.dumps(a)))} for a in tests]
    hidden_cases = [{"args": a, "expected": ref(*json.loads(json.dumps(a)))} for a in hidden]
    P.append({
        "id": pid, "title": title, "difficulty": difficulty, "tags": tags, "statement": statement.strip(),
        "functions": {"python": py_name, "javascript": js_name}, "params": params,
        "starter": {
            "python": f"def {py_name}({', '.join(params)}):\n    # Write your code here\n    pass\n",
            "javascript": f"function {js_name}({', '.join(params)}) {{\n  // Write your code here\n}}\n",
        },
        "tests": cases, "hidden_tests": hidden_cases, "hints": list(hints),
    })


# ---------------- Easy ----------------
def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
problem("two-sum", "Two Sum", "Easy", ["array", "hash map"],
        "Return the indices `[i, j]` (i < j) of the two numbers in `nums` that add up to `target`. Exactly one answer exists.",
        "two_sum", "twoSum", ["nums", "target"],
        [[[2, 7, 11, 15], 9], [[3, 2, 4], 6]], [[[3, 3], 6], [[1, 5, 8, -2, 10], 8], [[0, 4, 3, 0], 0]], two_sum,
        ["Store each number's index in a hash map.", "For each number, look for target - number in the map."])

problem("reverse-string", "Reverse a String", "Easy", ["string"],
        "Return the string `s` reversed.", "reverse_string", "reverseString", ["s"],
        [["hello"], ["Skill Nova"]], [[""], ["a"], ["racecar!"]], lambda s: s[::-1])

def is_pal(s):
    t = [c.lower() for c in s if c.isalnum()]
    return t == t[::-1]
problem("valid-palindrome", "Valid Palindrome", "Easy", ["string", "two pointers"],
        "Return `true` if `s` reads the same forwards and backwards, ignoring case and anything that is not a letter or digit.",
        "is_palindrome", "isPalindrome", ["s"],
        [["A man, a plan, a canal: Panama"], ["race a car"]], [[" "], ["0P"], ["No lemon, no melon"]], is_pal)

problem("fizzbuzz", "FizzBuzz", "Easy", ["math"],
        "Return a list of strings for 1..n: \"Fizz\" for multiples of 3, \"Buzz\" for 5, \"FizzBuzz\" for both, else the number as text.",
        "fizz_buzz", "fizzBuzz", ["n"], [[5], [15]], [[1], [3], [30]],
        lambda n: ["FizzBuzz" if i % 15 == 0 else "Fizz" if i % 3 == 0 else "Buzz" if i % 5 == 0 else str(i) for i in range(1, n + 1)])

def valid_paren(s):
    pairs, st = {")": "(", "]": "[", "}": "{"}, []
    for c in s:
        if c in "([{":
            st.append(c)
        elif not st or st.pop() != pairs[c]:
            return False
    return not st
problem("valid-parentheses", "Valid Parentheses", "Easy", ["stack", "string"],
        "`s` contains only `()[]{}`. Return `true` if every bracket is closed by the same type in the right order.",
        "is_valid", "isValid", ["s"], [["()[]{}"], ["(]"]], [["([)]"], ["{[]}"], [""], ["(("]], valid_paren,
        ["Push opening brackets on a stack.", "A closing bracket must match the top of the stack."])

problem("binary-search", "Binary Search", "Easy", ["array", "binary search"],
        "`nums` is sorted ascending. Return the index of `target`, or -1 if it is not there. Aim for O(log n).",
        "search", "search", ["nums", "target"], [[[-1, 0, 3, 5, 9, 12], 9], [[-1, 0, 3, 5, 9, 12], 2]],
        [[[5], 5], [[1, 3], 3], [list(range(0, 2000, 2)), 1998], [list(range(0, 2000, 2)), 7]],
        lambda nums, t: nums.index(t) if t in nums else -1)

problem("missing-number", "Missing Number", "Easy", ["array", "math"],
        "`nums` has n different numbers from 0..n with one missing. Return the missing number.",
        "missing_number", "missingNumber", ["nums"], [[[3, 0, 1]], [[0, 1]]], [[[9, 6, 4, 2, 3, 5, 7, 0, 1]], [[1]], [[0]]],
        lambda nums: len(nums) * (len(nums) + 1) // 2 - sum(nums))

def single(nums):
    x = 0
    for n in nums:
        x ^= n
    return x
problem("single-number", "Single Number", "Easy", ["bit manipulation"],
        "Every number in `nums` appears twice except one. Return that one, using O(1) extra space if you can.",
        "single_number", "singleNumber", ["nums"], [[[2, 2, 1]], [[4, 1, 2, 1, 2]]], [[[1]], [[-3, 7, 7]]], single,
        ["x ^ x = 0 and x ^ 0 = x."])

problem("valid-anagram", "Valid Anagram", "Easy", ["string", "hash map"],
        "Return `true` if `t` is an anagram of `s` (same letters, same counts).", "is_anagram", "isAnagram", ["s", "t"],
        [["anagram", "nagaram"], ["rat", "car"]], [["a", "ab"], ["listen", "silent"], ["", ""]],
        lambda s, t: Counter(s) == Counter(t))

def first_uniq(s):
    c = Counter(s)
    for i, ch in enumerate(s):
        if c[ch] == 1:
            return i
    return -1
problem("first-unique-character", "First Unique Character", "Easy", ["string", "hash map"],
        "Return the index of the first character in `s` that appears only once, or -1.", "first_uniq_char", "firstUniqChar", ["s"],
        [["leetcode"], ["loveleetcode"]], [["aabb"], ["z"], ["abcabd"]], first_uniq)

def move_zeroes(nums):
    nz = [n for n in nums if n != 0]
    return nz + [0] * (len(nums) - len(nz))
problem("move-zeroes", "Move Zeroes", "Easy", ["array", "two pointers"],
        "Return `nums` with all 0s moved to the end, keeping the order of the other numbers.", "move_zeroes", "moveZeroes", ["nums"],
        [[[0, 1, 0, 3, 12]], [[0]]], [[[1, 2, 3]], [[0, 0, 1]], [[4, 0, 5, 0, 0, 6]]], move_zeroes)

def best_time(prices):
    lo, best = float("inf"), 0
    for p in prices:
        lo = min(lo, p)
        best = max(best, p - lo)
    return best
problem("best-time-to-buy-and-sell-stock", "Best Time to Buy and Sell Stock", "Easy", ["array", "greedy"],
        "`prices[i]` is the price on day i. Buy once and sell once later. Return the biggest profit (0 if none).",
        "max_profit", "maxProfit", ["prices"], [[[7, 1, 5, 3, 6, 4]], [[7, 6, 4, 3, 1]]], [[[1, 2]], [[2, 4, 1]], [[3, 3, 5, 0, 0, 3, 1, 4]]],
        best_time, ["Track the lowest price seen so far."])

def climb(n):
    a, b = 1, 1
    for _ in range(n):
        a, b = b, a + b
    return a
problem("climbing-stairs", "Climbing Stairs", "Easy", ["dynamic programming"],
        "You can climb 1 or 2 steps at a time. In how many different ways can you reach step `n` (n >= 1)?",
        "climb_stairs", "climbStairs", ["n"], [[2], [3]], [[1], [5], [10], [30]], climb,
        ["ways(n) = ways(n-1) + ways(n-2)."])

problem("count-vowels", "Count Vowels", "Easy", ["string"],
        "Return how many vowels (a, e, i, o, u, upper or lower case) are in `s`.", "count_vowels", "countVowels", ["s"],
        [["Skill Nova"], ["rhythm"]], [["AEIOUaeiou"], [""], ["Programming is fun"]],
        lambda s: sum(c in "aeiouAEIOU" for c in s))

def max_sub(nums):
    best = cur = nums[0]
    for n in nums[1:]:
        cur = max(n, cur + n)
        best = max(best, cur)
    return best
problem("maximum-subarray", "Maximum Subarray (Kadane)", "Easy", ["array", "dynamic programming"],
        "Return the largest sum of a non-empty contiguous part of `nums`.", "max_sub_array", "maxSubArray", ["nums"],
        [[[-2, 1, -3, 4, -1, 2, 1, -5, 4]], [[1]]], [[[5, 4, -1, 7, 8]], [[-3, -1, -2]]], max_sub,
        ["At each step: either extend the current part or start again here."])

def merge_sorted(a, b):
    return sorted(a + b)
problem("merge-two-sorted-lists", "Merge Two Sorted Lists", "Easy", ["array", "two pointers"],
        "`a` and `b` are sorted. Return one sorted list with all their numbers, without calling a sort function.",
        "merge_sorted", "mergeSorted", ["a", "b"], [[[1, 2, 4], [1, 3, 4]], [[], [0]]], [[[], []], [[5, 6], [1, 2, 3]]], merge_sorted)

def lcp(strs):
    if not strs:
        return ""
    p = strs[0]
    for s in strs[1:]:
        while not s.startswith(p):
            p = p[:-1]
    return p
problem("longest-common-prefix", "Longest Common Prefix", "Easy", ["string"],
        "Return the longest prefix shared by all strings in `strs` (\"\" if none).", "longest_common_prefix", "longestCommonPrefix", ["strs"],
        [[["flower", "flow", "flight"]], [["dog", "racecar", "car"]]], [[["a"]], [["interview", "internet", "interval"]], [["", "b"]]], lcp)

# ---------------- Medium ----------------
def longest_sub(s):
    last, start, best = {}, 0, 0
    for i, c in enumerate(s):
        if c in last and last[c] >= start:
            start = last[c] + 1
        last[c] = i
        best = max(best, i - start + 1)
    return best
problem("longest-substring-without-repeating", "Longest Substring Without Repeating Characters", "Medium", ["string", "sliding window"],
        "Return the length of the longest part of `s` with no repeated character.", "length_of_longest_substring", "lengthOfLongestSubstring", ["s"],
        [["abcabcbb"], ["bbbbb"]], [["pwwkew"], [""], ["dvdf"], ["abba"]], longest_sub,
        ["Keep a window [start, i] and the last index of each character."])

def group_anagrams(words):
    g = {}
    for w in words:
        g.setdefault("".join(sorted(w)), []).append(w)
    return sorted(sorted(v) for v in g.values())
problem("group-anagrams", "Group Anagrams", "Medium", ["string", "hash map"],
        "Group the words that are anagrams of each other. Sort the words inside each group, then sort the groups (so the answer is unique).",
        "group_anagrams", "groupAnagrams", ["words"], [[["eat", "tea", "tan", "ate", "nat", "bat"]], [[""]]], [[["a"]], [["abc", "bca", "xyz", "zyx", "q"]]],
        group_anagrams)

def product_except(nums):
    n = len(nums)
    out, left = [1] * n, 1
    for i in range(n):
        out[i] = left
        left *= nums[i]
    right = 1
    for i in range(n - 1, -1, -1):
        out[i] *= right
        right *= nums[i]
    return out
problem("product-except-self", "Product of Array Except Self", "Medium", ["array", "prefix sums"],
        "Return `out` where `out[i]` is the product of all numbers except `nums[i]`. Do not use division.",
        "product_except_self", "productExceptSelf", ["nums"], [[[1, 2, 3, 4]], [[-1, 1, 0, -3, 3]]], [[[2, 3]], [[0, 0]], [[5, 1, 2]]],
        product_except, ["Multiply the product of everything on the left by everything on the right."])

def three_sum(nums):
    nums, res = sorted(nums), []
    for i in range(len(nums)):
        if i and nums[i] == nums[i - 1]:
            continue
        l, r = i + 1, len(nums) - 1
        while l < r:
            s = nums[i] + nums[l] + nums[r]
            if s < 0:
                l += 1
            elif s > 0:
                r -= 1
            else:
                res.append([nums[i], nums[l], nums[r]])
                l += 1
                while l < r and nums[l] == nums[l - 1]:
                    l += 1
    return res
problem("three-sum", "3Sum", "Medium", ["array", "two pointers", "sorting"],
        "Return all different triplets `[a, b, c]` from `nums` with a + b + c = 0. Sort each triplet, and return the list of triplets sorted.",
        "three_sum", "threeSum", ["nums"], [[[-1, 0, 1, 2, -1, -4]], [[0, 1, 1]]], [[[0, 0, 0]], [[-2, 0, 1, 1, 2]], [[]]], three_sum,
        ["Sort first, then for each number use two pointers on the rest."])

def merge_intervals(iv):
    out = []
    for s, e in sorted(iv):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])
    return out
problem("merge-intervals", "Merge Intervals", "Medium", ["array", "sorting"],
        "Merge all overlapping intervals `[start, end]` and return them sorted by start.", "merge", "merge", ["intervals"],
        [[[[1, 3], [2, 6], [8, 10], [15, 18]]], [[[1, 4], [4, 5]]]], [[[[1, 4], [0, 4]]], [[[5, 6]]], [[[1, 10], [2, 3], [4, 5]]]],
        merge_intervals)

def top_k(nums, k):
    c = Counter(nums)
    return sorted(sorted(c, key=lambda x: (-c[x], x))[:k])
problem("top-k-frequent", "Top K Frequent Elements", "Medium", ["hash map", "heap"],
        "Return the `k` numbers that appear most often (ties: smaller number first), sorted ascending.", "top_k_frequent", "topKFrequent", ["nums", "k"],
        [[[1, 1, 1, 2, 2, 3], 2], [[1], 1]], [[[4, 4, 5, 5, 6], 2], [[7, 7, 8, 9, 9, 9], 1]], top_k)

def coin_change(coins, amount):
    dp = [0] + [float("inf")] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return -1 if dp[amount] == float("inf") else dp[amount]
problem("coin-change", "Coin Change", "Medium", ["dynamic programming"],
        "Return the fewest coins needed to make `amount` (each coin can be used many times), or -1 if impossible.",
        "coin_change", "coinChange", ["coins", "amount"], [[[1, 2, 5], 11], [[2], 3]], [[[1], 0], [[186, 419, 83, 408], 6249], [[2, 5, 10, 1], 27]],
        coin_change, ["dp[a] = min over coins of dp[a - coin] + 1."])

def spiral(m):
    out = []
    while m:
        out += m.pop(0)
        m = [list(r) for r in zip(*m)][::-1]
    return out
problem("spiral-matrix", "Spiral Matrix", "Medium", ["matrix", "simulation"],
        "Return all numbers of the matrix in clockwise spiral order, starting top-left.", "spiral_order", "spiralOrder", ["matrix"],
        [[[[1, 2, 3], [4, 5, 6], [7, 8, 9]]], [[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]]], [[[[1]]], [[[1, 2], [3, 4]]], [[[1], [2], [3]]]],
        spiral)

def islands(grid):
    g = [list(r) for r in grid]
    R, C, n = len(g), len(g[0]) if g else 0, 0
    for r in range(R):
        for c in range(C):
            if g[r][c] == "1":
                n += 1
                q = deque([(r, c)])
                g[r][c] = "0"
                while q:
                    a, b = q.popleft()
                    for x, y in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= x < R and 0 <= y < C and g[x][y] == "1":
                            g[x][y] = "0"
                            q.append((x, y))
    return n
problem("number-of-islands", "Number of Islands", "Medium", ["graph", "BFS", "DFS"],
        "`grid` is a list of strings of \"1\" (land) and \"0\" (water). Count the islands (land connected up/down/left/right).",
        "num_islands", "numIslands", ["grid"], [[["11110", "11010", "11000", "00000"]], [["11000", "11000", "00100", "00011"]]],
        [[["0"]], [["1"]], [["10101", "01010", "10101"]]], islands, ["Each time you find land, flood-fill the whole island and count 1."])

def kth_largest(nums, k):
    return sorted(nums, reverse=True)[k - 1]
problem("kth-largest", "Kth Largest Element", "Medium", ["heap", "sorting"],
        "Return the k-th largest number in `nums` (k = 1 is the largest).", "find_kth_largest", "findKthLargest", ["nums", "k"],
        [[[3, 2, 1, 5, 6, 4], 2], [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4]], [[[1], 1], [[7, 7, 7], 2]], kth_largest,
        ["A min-heap of size k keeps the k largest numbers."])

def rotate(nums, k):
    k %= len(nums) if nums else 1
    return nums[-k:] + nums[:-k] if k else nums
problem("rotate-array", "Rotate Array", "Medium", ["array"],
        "Return `nums` rotated to the right by `k` steps.", "rotate", "rotate", ["nums", "k"],
        [[[1, 2, 3, 4, 5, 6, 7], 3], [[-1, -100, 3, 99], 2]], [[[1, 2], 3], [[1], 0], [[1, 2, 3], 3]], rotate)

def lis(nums):
    import bisect
    tails = []
    for n in nums:
        i = bisect.bisect_left(tails, n)
        tails[i:i + 1] = [n]
    return len(tails)
problem("longest-increasing-subsequence", "Longest Increasing Subsequence", "Medium", ["dynamic programming", "binary search"],
        "Return the length of the longest strictly increasing subsequence of `nums`.", "length_of_lis", "lengthOfLIS", ["nums"],
        [[[10, 9, 2, 5, 3, 7, 101, 18]], [[0, 1, 0, 3, 2, 3]]], [[[7, 7, 7, 7]], [[1]], [[4, 10, 4, 3, 8, 9]]], lis)

def bfs_order(graph, start):
    seen, q, out = {start}, deque([start]), []
    while q:
        v = q.popleft()
        out.append(v)
        for w in graph.get(str(v), []):
            if w not in seen:
                seen.add(w)
                q.append(w)
    return out
problem("bfs-traversal", "Breadth-First Search Order", "Medium", ["graph", "BFS"],
        "`graph` maps a node (as a string key) to its neighbours (numbers) in order. Return the BFS visiting order starting from `start`.",
        "bfs", "bfs", ["graph", "start"], [[{"0": [1, 2], "1": [3], "2": [3], "3": []}, 0]],
        [[{"1": [2], "2": [1, 3], "3": []}, 1], [{"5": []}, 5], [{"0": [3, 1], "1": [2], "2": [], "3": [2]}, 0]], bfs_order)

out = os.path.join(os.path.dirname(__file__), "..", "apps", "api", "data", "problems.json")
json.dump(P, open(out, "w"), indent=1)
print(f"{len(P)} problems ({sum(p['difficulty'] == 'Easy' for p in P)} easy, {sum(p['difficulty'] == 'Medium' for p in P)} medium), "
      f"{sum(len(p['tests']) + len(p['hidden_tests']) for p in P)} test cases -> {os.path.relpath(out)}")
