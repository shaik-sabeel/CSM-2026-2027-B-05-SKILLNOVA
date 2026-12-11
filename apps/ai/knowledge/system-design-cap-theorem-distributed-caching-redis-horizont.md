---
title: System Design: CAP Theorem, Distributed Caching (Redis) & Horizontal Scaling
domain: System Design & Distributed Systems
source: System Design Architecture Primer & Cloud Infrastructure
url: https://github.com/donnemartin/system-design-primer
keywords: system design cap theorem consistency availability partition tolerance redis caching load balancer horizontal scaling microservices sharding
---

# System Design: CAP Theorem, Distributed Caching (Redis) & Horizontal Scaling

## Explanation

The CAP Theorem states that a distributed system can guarantee at most two of three properties simultaneously: Consistency (all nodes see the exact same data at the same time), Availability (every request receives a non-error response), and Partition Tolerance (the system continues operating despite dropped or delayed network packets). In real-world networks where network partitions are inevitable, systems choose between CP (Consistency + Partition Tolerance, e.g. MongoDB, CockroachDB) and AP (Availability + Partition Tolerance, e.g. Cassandra, DynamoDB). Caching layers like Redis sit between application servers and databases to absorb read spikes with sub-millisecond in-memory response times.

## Complexity

Redis In-Memory Lookup: O(1) time complexity with sub-millisecond latencies.

## Example

```text
System Design Architecture Diagram:

[Client Browser / Mobile App]
            │
            ▼
     [Load Balancer] (NGINX / AWS ALB Round-Robin / Least Conn)
      ┌─────┴─────┐
      ▼           ▼
 [API Node 1] [API Node 2] (Stateless Services, Auto-Scaled)
      │           │
      └─────┬─────┘
            ▼
      [Redis Cluster] (In-Memory Cache with LRU Eviction & TTL)
            │ (Cache Miss)
            ▼
 [PostgreSQL Primary] ──(Async Replication)──> [Read Replicas]
```

## Interview tip

When asked how to prevent Cache Stampede / Thundering Herd when a popular cache key expires: explain Mutual Exclusion Locks (Mutex / distributed locks via Redis Redlock) or Probabilistic Early Expiration (XFetch algorithm).
