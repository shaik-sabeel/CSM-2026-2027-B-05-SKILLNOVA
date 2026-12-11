---
title: SQL: GROUP BY, HAVING, Aggregates & Window Functions
domain: Database Engineering & SQL
source: PostgreSQL Documentation
url: https://www.postgresql.org/docs/current/tutorial-window.html
keywords: group by having where aggregate count sum avg window function rank row_number partition over
---

# SQL: GROUP BY, HAVING, Aggregates & Window Functions

## GROUP BY and aggregates

`GROUP BY` puts rows with the same value together; aggregates (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) give one value per group.

```sql
SELECT department, COUNT(*) AS students, AVG(cgpa) AS avg_cgpa
FROM students
GROUP BY department;
```

## WHERE vs HAVING

- `WHERE` filters **rows before** grouping.
- `HAVING` filters **groups after** aggregation.

```sql
SELECT department, AVG(cgpa) AS avg_cgpa
FROM students
WHERE year = 4            -- rows
GROUP BY department
HAVING AVG(cgpa) > 8.0;   -- groups
```

Logical order: FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT.

## Window functions

They compute over a set of rows **without collapsing them** into one row.

```sql
SELECT name, department, cgpa,
       RANK() OVER (PARTITION BY department ORDER BY cgpa DESC) AS dept_rank
FROM students;
```

`ROW_NUMBER` gives 1,2,3…; `RANK` leaves gaps after ties (1,1,3); `DENSE_RANK` does not (1,1,2).

## Interview tip

"Find the second highest salary" can be solved with `DENSE_RANK() = 2`, or `MAX(salary) WHERE salary < (SELECT MAX(salary) ...)`.
