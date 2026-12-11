---
title: Operating Systems (Processes vs Threads, Deadlocks) & TCP 3-Way Handshake vs UDP
domain: Operating Systems & Computer Networks
source: Operating Systems: Three Easy Pieces & RFC Network Protocols
url: https://pages.cs.wisc.edu/~remzi/OSTEP/
keywords: operating systems process thread deadlock virtual memory tcp udp handshake ip port http https socket
---

# Operating Systems (Processes vs Threads, Deadlocks) & TCP 3-Way Handshake vs UDP

## Explanation

A Process is an executing program instance with its own independent, isolated memory space (Text, Data, Heap, Stack). A Thread is the smallest unit of CPU scheduling residing inside a process, sharing memory and open file descriptors with sibling threads, making thread communication fast but requiring synchronization (Mutexes, Semaphores) to avoid race conditions. A Deadlock occurs when processes are blocked forever waiting for resources held by each other, requiring all Coffman Conditions: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. In networking, TCP guarantees ordered, reliable byte stream delivery via a 3-Way Handshake (SYN -> SYN-ACK -> ACK) and flow control, whereas UDP is connectionless and lightweight, ideal for live video streaming and gaming.

## Complexity

TCP Handshake latency: 1 RTT (Round Trip Time). TLS adds an additional 1-2 RTTs.

## Example

```text
TCP 3-Way Handshake Protocol:

  Client                              Server
    │                                   │
    │─── 1. SYN (seq=X) ───────────────>│  (Server allocates TCB buffer)
    │                                   │
    │<── 2. SYN-ACK (seq=Y, ack=X+1) ───│  (Server responds & confirms)
    │                                   │
    │─── 3. ACK (seq=X+1, ack=Y+1) ────>│  (Connection ESTABLISHED)
    │                                   │
    │====== Secure Data Exchange =======│
```

## Interview tip

To prevent Deadlocks: enforce a global Resource Ordering Rule (processes must acquire locks in a strict numerical sequence) or use Banker's Algorithm for deadlock avoidance.
