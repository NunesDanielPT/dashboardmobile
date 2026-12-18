FROM node:22-alpine

# tzdata: para as horas da agenda saírem certas
RUN apk add --no-cache tzdata

ENV NODE_ENV=production \
    TZ=Europe/Lisbon \
    DADOS_DIR=/dados \
    PORTA=3000

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY servidor ./servidor
COPY publico ./publico

VOLUME ["/dados"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/api/estado > /dev/null || exit 1

CMD ["node", "servidor/index.js"]
