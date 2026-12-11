"""
Tutor knowledge base: Markdown notes in apps/ai/knowledge/*.md.

Each note starts with a small header (title, domain, source, url, keywords)
and is split into sections at "## " headings. Search is hybrid:

  1. meaning (dense embeddings, BAAI/bge-small-en-v1.5 via fastembed, 384 numbers per text)
  2. words (TF-IDF, so exact terms like "GIL" or "CAP" still match)

and the two rankings are combined with Reciprocal Rank Fusion. Embeddings are
saved in apps/ai/.cache/ and rebuilt only when a note changes.

If fastembed is not installed (or EMBEDDINGS_DISABLED=1), only TF-IDF is used.

To add knowledge: drop a new .md file in apps/ai/knowledge/ and restart.
"""
from __future__ import annotations

import hashlib
import logging
import os
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

log = logging.getLogger("skillnova.kb")

AI_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KNOWLEDGE_DIR = os.getenv("KNOWLEDGE_DIR", os.path.join(AI_DIR, "knowledge"))
CACHE_DIR = os.getenv("KB_CACHE_DIR", os.path.join(AI_DIR, ".cache"))
EMBED_MODEL = os.getenv("EMBED_MODEL", "BAAI/bge-small-en-v1.5")

# A section counts as relevant only above these scores (tuned on tests/tutor_eval.json).
DENSE_MIN = float(os.getenv("KB_DENSE_MIN", "0.62"))
TFIDF_MIN = float(os.getenv("KB_TFIDF_MIN", "0.12"))


@dataclass
class Chunk:
    id: str
    title: str  # note title
    section: str  # "## " heading, e.g. "Complexity"
    domain: str
    source: str
    url: str
    keywords: str
    text: str
    file: str

    @property
    def label(self) -> str:
        return f"{self.title} — {self.section}" if self.section else self.title

    def search_text(self) -> str:
        return f"{self.title}. {self.section}. {self.keywords}\n{self.text}"


@dataclass
class Hit:
    chunk: Chunk
    dense: float = 0.0  # cosine similarity 0..1 (0 if embeddings are off)
    tfidf: float = 0.0  # cosine similarity 0..1
    score: float = 0.0  # fused rank score
    relevant: bool = False
    extra: Dict[str, float] = field(default_factory=dict)


def _parse_note(path: str) -> List[Chunk]:
    raw = open(path, encoding="utf-8").read()
    meta: Dict[str, str] = {}
    body = raw
    m = re.match(r"^---\n(.*?)\n---\n", raw, re.S)
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
        body = raw[m.end():]
    title = meta.get("title") or os.path.basename(path)[:-3]
    body = re.sub(r"^# .*\n", "", body.strip() + "\n", count=1)

    chunks: List[Chunk] = []
    parts = re.split(r"^## +(.+)$", body, flags=re.M)
    # parts = [intro, heading1, text1, heading2, text2, ...]
    sections = [("", parts[0])] + [(parts[i].strip(), parts[i + 1]) for i in range(1, len(parts) - 1, 2)]
    base = os.path.basename(path)[:-3]
    for idx, (heading, text) in enumerate(sections):
        text = text.strip()
        if len(text) < 30:
            continue
        chunks.append(Chunk(
            id=f"{base}#{idx}", title=title, section=heading, domain=meta.get("domain", "General"),
            source=meta.get("source", "Skill Nova notes"), url=meta.get("url", ""),
            keywords=meta.get("keywords", ""), text=text, file=base,
        ))
    return chunks


def _load_embedder():
    if os.getenv("EMBEDDINGS_DISABLED", "").lower() in ("1", "true", "yes"):
        return None
    try:
        from fastembed import TextEmbedding  # optional dependency
        cache = os.getenv("FASTEMBED_CACHE_PATH", os.path.join(CACHE_DIR, "models"))
        return TextEmbedding(EMBED_MODEL, cache_dir=cache)
    except Exception as err:  # not installed, no internet for the first download, ...
        log.warning("embeddings off (%s); using keyword search only", err)
        return None


class KnowledgeBase:
    def __init__(self, folder: str = KNOWLEDGE_DIR):
        files = sorted(f for f in os.listdir(folder) if f.endswith(".md")) if os.path.isdir(folder) else []
        self.chunks: List[Chunk] = [c for f in files for c in _parse_note(os.path.join(folder, f))]
        texts = [c.search_text() for c in self.chunks] or ["empty"]

        self.tfidf = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", sublinear_tf=True)
        self.tfidf_matrix = self.tfidf.fit_transform(texts)

        self.embedder = _load_embedder()
        self.vectors: Optional[np.ndarray] = self._embed_all(texts) if self.embedder and self.chunks else None
        log.info("knowledge base: %d notes, %d sections, embeddings %s",
                 len(files), len(self.chunks), "on" if self.vectors is not None else "off")

    @property
    def uses_embeddings(self) -> bool:
        return self.vectors is not None

    def _embed_all(self, texts: List[str]) -> Optional[np.ndarray]:
        digest = hashlib.sha256(("\x00".join(texts) + EMBED_MODEL).encode()).hexdigest()[:16]
        path = os.path.join(CACHE_DIR, f"kb-{digest}.npy")
        if os.path.exists(path):
            return np.load(path)
        try:
            vecs = np.array(list(self.embedder.embed(texts)), dtype=np.float32)
            vecs /= np.linalg.norm(vecs, axis=1, keepdims=True) + 1e-9
            os.makedirs(CACHE_DIR, exist_ok=True)
            np.save(path, vecs)
            return vecs
        except Exception as err:
            log.warning("could not embed notes (%s); keyword search only", err)
            return None

    def search(self, query: str, k: int = 4) -> List[Hit]:
        query = (query or "").strip()
        if not query or not self.chunks:
            return []
        n = len(self.chunks)
        tf = (self.tfidf_matrix @ self.tfidf.transform([query]).T).toarray().ravel()

        dense = np.zeros(n)
        if self.vectors is not None:
            q = np.array(list(self.embedder.query_embed(query))[0], dtype=np.float32)
            q /= np.linalg.norm(q) + 1e-9
            dense = self.vectors @ q

        # Reciprocal Rank Fusion: 1/(60 + rank) from each ranking.
        fused = np.zeros(n)
        rankings = [np.argsort(-tf)] + ([np.argsort(-dense)] if self.vectors is not None else [])
        for order in rankings:
            for rank, idx in enumerate(order[:50]):
                fused[idx] += 1.0 / (60 + rank)

        hits = []
        for idx in np.argsort(-fused)[:k]:
            if self.vectors is not None:
                # Meaning must agree: shared common words ("explain", "best") are not enough.
                relevant = bool(dense[idx] >= DENSE_MIN or (dense[idx] >= DENSE_MIN - 0.07 and tf[idx] >= 2 * TFIDF_MIN))
            else:
                relevant = bool(tf[idx] >= TFIDF_MIN)
            hits.append(Hit(self.chunks[idx], dense=float(dense[idx]), tfidf=float(tf[idx]),
                            score=float(fused[idx]), relevant=relevant))
        return hits

    def domains(self) -> List[str]:
        return sorted({c.domain for c in self.chunks})


_KB: Optional[KnowledgeBase] = None


def get_kb() -> KnowledgeBase:
    global _KB
    if _KB is None:
        _KB = KnowledgeBase()
    return _KB
