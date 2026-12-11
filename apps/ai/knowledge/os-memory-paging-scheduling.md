---
title: Operating Systems: Memory (Paging, Virtual Memory) & CPU Scheduling
domain: Operating Systems & Computer Networks
source: Operating Systems: Three Easy Pieces (OSTEP)
url: https://pages.cs.wisc.edu/~remzi/OSTEP/
keywords: paging virtual memory page fault tlb page replacement lru fifo thrashing cpu scheduling fcfs sjf round robin priority starvation
---

# Operating Systems: Memory (Paging, Virtual Memory) & CPU Scheduling

## Virtual memory and paging

Each process sees its own **virtual address space**. Memory is split into fixed-size **pages** (virtual) and **frames** (physical); a **page table** maps pages to frames. The **TLB** caches recent translations.

A **page fault** happens when a page is not in RAM; the OS loads it from disk. If processes keep faulting because RAM is too small, the system **thrashes**.

## Page replacement

- **FIFO**: remove the oldest page (can suffer Belady's anomaly: more frames, more faults).
- **LRU**: remove the least recently used page (good in practice).
- **Optimal**: remove the page used farthest in the future (theoretical best, used to compare).

## CPU scheduling

| Algorithm | Idea | Note |
|---|---|---|
| FCFS | first come, first served | long jobs make short ones wait (convoy effect) |
| SJF / SRTF | shortest job (remaining time) first | lowest average waiting time; can starve long jobs |
| Round Robin | each process gets a time slice (quantum) | fair, good response time; quantum size matters |
| Priority | highest priority first | starvation fixed with **aging** |

Waiting time = turnaround time − burst time. Turnaround time = completion − arrival.

## Interview tip

Practise one small Gantt chart for Round Robin with quantum 2; it is asked often in campus tests.
