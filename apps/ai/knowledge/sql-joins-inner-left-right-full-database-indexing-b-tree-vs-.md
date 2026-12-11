---
title: SQL Joins (INNER, LEFT, RIGHT, FULL) & Database Indexing (B-Tree vs Hash)
domain: Database Engineering & SQL
source: PostgreSQL Official Technical Manual & Relational DB Systems
url: https://www.postgresql.org/docs/current/
keywords: sql joins inner join left join right join group by having aggregate query relational database postgresql indexing b-tree acid
---

# SQL Joins (INNER, LEFT, RIGHT, FULL) & Database Indexing (B-Tree vs Hash)

## Explanation

SQL Joins combine relational tables based on matching foreign keys. INNER JOIN returns only records where matches exist in both tables. LEFT JOIN returns all rows from the left table and matched rows from the right table (with NULLs for unmatched rows). Database Indexes (typically B-Trees) maintain a balanced sorted search tree of column values, converting full table scans of O(N) into lightning-fast O(log N) lookups. Indexes accelerate SELECT queries but add slight write overhead on INSERT/UPDATE/DELETE.

## Complexity

Time Complexity: B-Tree Index lookup is O(log N). Without an index, full table scan is O(N).

## Example

```sql
-- Top students with average test scores greater than 85
SELECT 
    u.id AS student_id,
    u.name AS student_name,
    COUNT(q.id) AS total_quizzes,
    ROUND(AVG(q.score), 2) AS average_score
FROM users u
INNER JOIN quiz_attempts q ON u.id = q.user_id
WHERE q.created_at >= '2026-01-01'
GROUP BY u.id, u.name
HAVING AVG(q.score) >= 85
ORDER BY average_score DESC
LIMIT 10;

-- Create B-Tree Composite Index for fast filtering & sorting
CREATE INDEX idx_quiz_user_date ON quiz_attempts(user_id, created_at DESC);
```

## Interview tip

Remember SQL order of execution: 1. FROM/JOIN -> 2. WHERE -> 3. GROUP BY -> 4. HAVING -> 5. SELECT -> 6. DISTINCT -> 7. ORDER BY -> 8. LIMIT.
