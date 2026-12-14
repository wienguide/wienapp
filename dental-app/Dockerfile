# Dental App – Backend und Web-App in einem Container (ohne npm-Pakete)
FROM node:22-alpine

WORKDIR /app
COPY backend ./backend
COPY www ./www

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    DB_FILE=/data/db.json \
    DEMO_LOGIN=true \
    NOINDEX=true

# Datenverzeichnis für die JSON-Datenbank (auf einen persistenten Datenträger mounten)
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1

CMD ["node", "backend/server.js"]
