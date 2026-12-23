FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
COPY server ./server
COPY scripts ./scripts
COPY public ./public
COPY map-src/web ./map-src/web
COPY map-src/campus-layout.json map-src/building-reference.json map-src/three-packed.js ./map-src/
RUN npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5191 CAMPUS_DATA_DIR=/data
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server ./server
# The server imports the survey and report modules at startup, even without an AI provider.
COPY --from=build /app/src ./src
COPY --from=build /app/scripts/backup-accounts.mjs ./scripts/backup-accounts.mjs
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 5191
CMD ["node", "server/index.mjs"]
