FROM node:22-bookworm-slim

WORKDIR /app
ENV TZ=America/Sao_Paulo EXPO_NO_TELEMETRY=1 CI=1
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund && npx playwright install --with-deps --only-shell chromium

# Mudar só um teste não refaz o aplicativo.
COPY app.json tsconfig.json ./
COPY assets ./assets
COPY src ./src
COPY app ./app
ENV EXPO_PUBLIC_API_URL=http://api:8080/api/v1
RUN npx expo export --platform web

COPY testes ./testes
ENTRYPOINT ["npx", "playwright", "test", "-c", "testes/playwright.config.ts"]
