FROM node:24-slim

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV CI=true
RUN corepack enable

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/
COPY packages/shared/package.json packages/shared/
COPY web/package.json web/
RUN pnpm install --frozen-lockfile --filter server...

COPY packages/shared packages/shared
COPY server server

ENV NODE_ENV=production
ENV PORT=8080
WORKDIR /app/server
EXPOSE 8080
USER node
CMD ["node", "--import", "tsx", "src/index.ts"]
