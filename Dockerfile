FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html tsconfig.json ./
COPY public ./public
COPY src ./src
COPY shared ./shared
COPY server ./server
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY --from=build /app/dist ./dist
COPY gallery ./gallery
RUN install -d -o node -g node /app/data && install -o node -g node /dev/null /app/data/.keep
USER node
EXPOSE 4173
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.ts"]
