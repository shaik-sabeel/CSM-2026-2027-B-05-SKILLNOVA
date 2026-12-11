# Python AI service. Build from the repo root:  docker build -f apps/ai/Dockerfile .
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/apps/ai
COPY apps/ai/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY apps/ai/ ./
# The models read ../../../data (helplines, seed resources), so keep the repo layout.
COPY data/ /app/data/
# .cache holds downloaded models; it must belong to the app user before the volume is mounted
RUN useradd --create-home app && mkdir -p /app/apps/ai/.cache && chown -R app /app
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/')"
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
