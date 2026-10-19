# Feature: RAG AI Tutor

## Overview
The RAG (Retrieval-Augmented Generation) AI Tutor answers technical questions grounded in a curated knowledge corpus with explicit source citations, eliminating hallucinations.

## Technical Architecture

`
User Query
    │
    ▼
TF-IDF Query Vectorization
    │
    ▼
Cosine Similarity Retrieval (Top-3 Chunks)
    │
    ▼
Structured Response Generation
    │
    ▼
Socratic Mode / Interview Tips / Code Examples
`

## Implementation Details

- **Corpus**: 30+ technical domains covering React, DSA, System Design, Python, Node.js, ML/AI, Database Engineering, DevOps, and more
- **Vectorizer**: sklearn.TfidfVectorizer fitted on the full knowledge corpus
- **Retrieval**: cosine_similarity between query vector and document vectors, top-3 chunks extracted
- **Response Modes**:
  - explain — Detailed concept explanation with code examples
  - interview — Interview-focused answer with tips and common pitfalls
  - quiz — Socratic question-back to test understanding
  - code — Direct code demonstration

## API Endpoint

`
POST /api/tutor/chat
{
  "query": "Explain React hooks",
  "mode": "explain",
  "topic": "React"
}
`

## Knowledge Corpus Domains

| Domain | Topics Covered |
|---|---|
| React & Frontend | Hooks, VDOM, Performance, Next.js SSR/SSG |
| Data Structures | Hash Maps, Trees, Graphs, DP, Sorting |
| Backend | Node.js Event Loop, FastAPI, REST, GraphQL |
| Databases | SQL, PostgreSQL, Redis, NoSQL, Indexing |
| System Design | Load Balancers, Microservices, CAP Theorem |
| ML/AI | Transformers, RAG, Fine-tuning, Model Eval |
| DevOps | Docker, Kubernetes, CI/CD, Git |
| Security | JWT, OAuth, SQL Injection, OWASP |
| Algorithms | Big O, Recursion, Backtracking |

## Source Citations
Every RAG response includes:
- source: Document source name (e.g., "React Official Core Specification")
- domain: Technical domain
- 	opic: Specific topic matched
- confidence: Similarity score (0.0 – 1.0)

## Anti-Hallucination Mechanism
The tutor NEVER generates URLs or external links directly. All resource resolution is delegated to the Resource Engine which validates against a seed database with guaranteed deep-link fallbacks.
