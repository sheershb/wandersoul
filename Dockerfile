# Multi-stage build for production-ready Cloud Run deployment
FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --legacy-peer-deps
COPY client/ ./
RUN npm run build

FROM node:22-alpine AS server
WORKDIR /app
COPY server/package*.json ./
RUN npm ci --production
COPY server/ ./
COPY --from=client-build /app/client/dist ./public
EXPOSE 8080
ENV NODE_ENV=production
CMD ["node", "src/index.js"]
