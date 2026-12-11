---
title: Retrieval-Augmented Generation (RAG), Vector Embeddings & LLM Grounding
domain: AI, Machine Learning & RAG
source: Meta AI Research & arXiv RAG Foundational Specification
url: https://arxiv.org/abs/2005.11401
keywords: rag retrieval augmented generation vector embeddings cosine similarity llm grounding chunking vector database faiss chroma
---

# Retrieval-Augmented Generation (RAG), Vector Embeddings & LLM Grounding

## Explanation

Retrieval-Augmented Generation (RAG) is an architectural framework that eliminates Large Language Model (LLM) hallucinations and provides up-to-date, domain-specific intelligence. The pipeline operates in three phases: 1) Ingestion: Documents are segmented into semantically coherent text chunks and converted into high-dimensional dense vector embeddings using embedding models. 2) Retrieval: When a user submits a query, it is vectorized into the same latent embedding space, and the system performs Cosine Similarity or Approximate Nearest Neighbor (ANN) search against a Vector Database (FAISS, Milvus, Chroma). 3) Generation: The top retrieved chunks are injected as verified grounding context into the LLM prompt, forcing the model to cite authoritative sources.

## Complexity

Vector Similarity: O(D * N) exact search where D is vector dimensions and N is document count. HNSW/IVF indexing reduces search to O(log N).

## Example

```python
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Production RAG Vector Space Search Engine
class SimpleVectorRAG:
    def __init__(self, corpus):
        self.corpus = corpus
        self.vectorizer = TfidfVectorizer(stop_words='english')
        self.doc_vectors = self.vectorizer.fit_transform(corpus)
        
    def retrieve(self, query: str, top_k=2):
        query_vec = self.vectorizer.transform([query])
        # Compute cosine similarity: cos(theta) = (A . B) / (||A|| * ||B||)
        similarities = cosine_similarity(query_vec, self.doc_vectors)[0]
        top_indices = np.argsort(similarities)[::-1][:top_k]
        return [(self.corpus[i], similarities[i]) for i in top_indices]
```

## Interview tip

When asked how to improve RAG retrieval accuracy in production: mention Hybrid Search (combining Dense Semantic Vectors with Sparse BM25 Keyword Search), Re-ranking with Cross-Encoders, and Parent-Document Chunk Retrieval.
