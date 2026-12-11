---
title: Java Core: JVM, OOP, Interfaces vs Abstract Classes & Collections
domain: Object-Oriented Programming
source: Oracle Java Tutorials
url: https://docs.oracle.com/javase/tutorial/
keywords: java jvm jdk jre interface abstract class string immutable equals hashcode arraylist linkedlist hashmap collections exception checked unchecked
---

# Java Core: JVM, OOP, Interfaces vs Abstract Classes & Collections

## JDK, JRE, JVM

- **JVM** runs bytecode (`.class`) on any platform.
- **JRE** = JVM + standard libraries (to run programs).
- **JDK** = JRE + compiler and tools (to build programs).

## Interface vs abstract class

| | Interface | Abstract class |
|---|---|---|
| Multiple inheritance | a class can implement many | a class can extend one |
| State | constants only | fields allowed |
| Methods | abstract, `default`, `static` | abstract and normal |
| Use when | "can do" capability (Comparable) | shared base code (is-a) |

## Strings

`String` is **immutable** (safe to share, cached in the string pool). Use `StringBuilder` to build strings in loops. Compare text with `.equals()`, not `==`.

## equals and hashCode

If two objects are `equals`, they must have the same `hashCode`; otherwise `HashMap`/`HashSet` break.

## Collections

- `ArrayList`: fast index access; slow insert in the middle.
- `LinkedList`: fast insert/remove at ends.
- `HashMap`: average O(1) get/put, no order; `TreeMap`: sorted, O(log n); `LinkedHashMap`: insertion order.

## Exceptions

Checked exceptions (`IOException`) must be caught or declared; unchecked (`NullPointerException`, `IllegalArgumentException`) need not be.

## Interview tip

Be ready to explain why `HashMap` is not thread-safe and when to use `ConcurrentHashMap`.
