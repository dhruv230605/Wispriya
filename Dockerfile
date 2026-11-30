# Wispriya web: builds the React client, then runs the Node server that serves it.
FROM node:22-alpine AS client
WORKDIR /app/web/client
COPY web/client/package*.json ./
RUN npm ci
COPY web/client/ ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app/web/server
COPY web/server/package*.json ./
RUN npm ci --omit=dev
COPY web/server/ ./
COPY --from=client /app/web/client/dist /app/web/client/dist
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1
CMD ["node", "src/index.js"]
