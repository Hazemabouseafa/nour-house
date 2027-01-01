FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=dev --no-audit --no-fund
COPY . .
RUN npm run build && npm run check && npm test && node test-training.mjs && npm run test:flow
RUN node -e "require('node:fs').rmSync('dist/client/training',{recursive:true,force:true})"
RUN npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
ENV NODE_ENV=production NOUR_CONTAINER=1 PORT=4280
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./
COPY --from=build /app/src/catalog.js /app/src/permissions.js /app/src/egypt.json ./src/
COPY --from=build /app/server/google.mjs /app/server/mobile.mjs /app/server/company.mjs /app/server/acceptance.mjs /app/server/messaging.mjs /app/server/config.mjs /app/server/cms.mjs /app/server/store.mjs /app/server/index.mjs /app/server/domain.mjs /app/server/scan.mjs ./server/
RUN mkdir -p /app/.private/main && chown -R node:node /app/.private && chmod 700 /app/.private/main
USER node
EXPOSE 4280
CMD ["node", "server/index.mjs"]
