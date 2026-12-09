# ForestLens API - build from the REPO ROOT:
#   docker build -f backend/Dockerfile -t forestlens-api .
#   docker run -p 7860:7860 forestlens-api
# Works on HuggingFace Spaces (Docker SDK, port 7860) and Render.
FROM python:3.12-slim

WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY ml/forestlens ml/forestlens
COPY ml/download_model.py ml/setup_demo_pairs.py ml/
COPY backend/app backend/app

# Bake the model and the four demo sites into the image (needs internet at build time).
RUN python ml/download_model.py && python ml/setup_demo_pairs.py

ENV PORT=7860
EXPOSE 7860
CMD ["sh", "-c", "python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT}"]
