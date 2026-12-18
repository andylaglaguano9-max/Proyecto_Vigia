# 1. Compila la interfaz React
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npx vite build

# 2. API, monitor SNMP y simulador
FROM python:3.12-slim
WORKDIR /vigia/backend
ENV PYTHONUNBUFFERED=1 VIGIA_DATOS=/datos VIGIA_WEB=/web
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=web /web/dist /web
RUN useradd --system vigia && mkdir -p /datos && chown vigia /datos
USER vigia
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
