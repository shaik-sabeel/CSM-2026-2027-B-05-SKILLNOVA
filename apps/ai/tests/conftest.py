import os
import sys

# Make `import main` and `import models.x` work when pytest runs from apps/ai.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
