---
title: DBMS: Normalization, ACID Properties & Transactions
domain: Database Engineering & SQL
source: PostgreSQL Documentation
url: https://www.postgresql.org/docs/current/transaction-iso.html
keywords: normalization 1nf 2nf 3nf bcnf acid atomicity consistency isolation durability transaction isolation level dirty read phantom
---

# DBMS: Normalization, ACID Properties & Transactions

## Normalization

Normalization organises tables to remove repeated data and update problems.

- **1NF**: every column holds one atomic value; no repeating groups (no "phone1, phone2" columns).
- **2NF**: 1NF, and every non-key column depends on the *whole* primary key (matters for composite keys).
- **3NF**: 2NF, and no non-key column depends on another non-key column (no transitive dependency). Example: store `city` in a `zip_codes` table instead of repeating it with every student.
- **BCNF**: for every functional dependency X → Y, X is a super key. A stricter 3NF.

Denormalization (adding some repetition on purpose) is used for faster reads in reporting systems.

## ACID

A **transaction** is a group of operations that succeed or fail together.

- **Atomicity**: all or nothing (money leaves account A *and* arrives in B, or neither).
- **Consistency**: rules and constraints still hold after the transaction.
- **Isolation**: running transactions do not see each other's half-done work.
- **Durability**: once committed, data survives a crash (write-ahead log).

## Isolation levels and problems

| Level | Dirty read | Non-repeatable read | Phantom read |
|---|---|---|---|
| Read uncommitted | possible | possible | possible |
| Read committed (PostgreSQL default) | no | possible | possible |
| Repeatable read | no | no | possible (not in PostgreSQL) |
| Serializable | no | no | no |

## Interview tip

Explain normalization with one small, concrete table and show the anomaly it removes (update, insert or delete anomaly).
