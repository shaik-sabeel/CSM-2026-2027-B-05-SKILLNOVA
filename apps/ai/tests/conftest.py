import os
import sys

# Make `import main` and `import models.x` work when pytest runs from apps/ai.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

# Tests must not need the internet, an API key or downloaded models:
# the LLM, embeddings and the emotion model are off unless RUN_MODEL_TESTS=1
# (then tests/test_models_local.py also runs the real models).
if os.getenv("RUN_MODEL_TESTS") != "1":
    os.environ["LLM_DISABLED"] = "1"
    os.environ["EMBEDDINGS_DISABLED"] = "1"
    os.environ["EMOTION_MODEL_DISABLED"] = "1"
os.environ.setdefault("SAFETY_LLM_JUDGE", "off")
