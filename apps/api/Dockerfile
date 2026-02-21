FROM node:20-alpine AS build

RUN corepack enable
WORKDIR /app

COPY package.json pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json

RUN pnpm install --filter api... --no-frozen-lockfile

COPY apps/api apps/api
RUN pnpm --filter api build

FROM node:20-alpine

RUN apk add --no-cache docker-cli
WORKDIR /app

COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/package.json apps/api/package.json
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/apps/api/node_modules apps/api/node_modules

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "apps/api/dist/src/index.js"]
