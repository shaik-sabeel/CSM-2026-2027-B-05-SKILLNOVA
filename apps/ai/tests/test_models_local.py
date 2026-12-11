"""Real local models (embeddings + emotion). Run with RUN_MODEL_TESTS=1; skipped otherwise."""
import os

import pytest

pytestmark = pytest.mark.skipif(os.getenv("RUN_MODEL_TESTS") != "1", reason="set RUN_MODEL_TESTS=1 to run real models")


def test_embeddings_are_used_and_rank_by_meaning():
    from models.knowledge_base import KnowledgeBase
    kb = KnowledgeBase()
    assert kb.uses_embeddings
    hit = kb.search("how can I look up a value quickly in a sorted list", 1)[0]
    assert hit.chunk.file.startswith("sorting-searching")
    assert hit.dense > 0.6
    assert not kb.search("recommend a biryani recipe", 1)[0].relevant


def test_emotion_model_scores_distress_higher_than_calm():
    from models.wellbeing_analyzer import analyze_journal_text
    sad = analyze_journal_text("I feel numb and keep crying at night")
    calm = analyze_journal_text("Had a relaxing evening walk with friends")
    assert sad["engine"].startswith("RoBERTa")
    assert sad["stress_probability"] > 0.6 > calm["stress_probability"]
